import { NextResponse }     from "next/server";
import { getServerSession } from "next-auth";
import { authOptions }      from "@/lib/auth";
import { supabaseAdmin }    from "@/lib/supabase";
import { isHrActive }       from "@/lib/hrSubscription";
import { detectType, uploadCv, removeCvs, incrementCvCount, audit } from "@/lib/hrStorage";
import { readFormDataLimited, BodyTooLargeError } from "@/lib/bodyLimit";

const MAX_CVS_PER_JOB      = 100;
const MAX_FILE_SIZE        = 5 * 1024 * 1024;  // 5 MB per CV
const MAX_FILES_PER_UPLOAD = 20;                // the dashboard sends larger selections in batches
const MAX_UPLOAD_BYTES     = 50 * 1024 * 1024;  // whole request, multipart overhead included

// ── POST /api/hr/[id]/upload-cvs — PDF or DOCX, stored privately until analysed ──
export async function POST(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  }
  if (!(await isHrActive(session.user.email))) {
    return NextResponse.json({ error: "HR_SUBSCRIPTION_REQUIRED" }, { status: 403 });
  }

  const { id } = await params;

  const { data: job, error: jobErr } = await supabaseAdmin
    .from("hr_jobs")
    .select("id, user_email, cv_count, status")
    .eq("id", id)
    .maybeSingle();

  if (jobErr || !job) return NextResponse.json({ error: "JOB_NOT_FOUND" }, { status: 404 });
  if (job.user_email !== session.user.email) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (job.status === "analyzing") return NextResponse.json({ error: "ANALYSIS_IN_PROGRESS" }, { status: 409 });

  // Real bytes are counted while reading; reading stops past the cap
  let formData;
  try {
    formData = await readFormDataLimited(request, MAX_UPLOAD_BYTES);
  } catch (err) {
    if (err instanceof BodyTooLargeError) {
      return NextResponse.json({ error: "PAYLOAD_TOO_LARGE", maxBytes: MAX_UPLOAD_BYTES }, { status: 413 });
    }
    return NextResponse.json({ error: "INVALID_FORM" }, { status: 400 });
  }
  const files = formData.getAll("files").filter((f) => f && typeof f !== "string");

  if (!files.length) return NextResponse.json({ error: "NO_FILES" }, { status: 400 });
  if (files.length > MAX_FILES_PER_UPLOAD) {
    return NextResponse.json({ error: "TOO_MANY_FILES", max: MAX_FILES_PER_UPLOAD }, { status: 400 });
  }
  if (files.length + (job.cv_count ?? 0) > MAX_CVS_PER_JOB) {
    return NextResponse.json({ error: "TOO_MANY_CVS", max: MAX_CVS_PER_JOB }, { status: 400 });
  }

  const rows = [];
  const skipped = [];
  for (const file of files) {
    const mime = detectType(file);
    if (!mime)                     { skipped.push({ name: file.name, reason: "TYPE" }); continue; }
    if (file.size > MAX_FILE_SIZE) { skipped.push({ name: file.name, reason: "SIZE" }); continue; }
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      if (buffer.length > MAX_FILE_SIZE) { skipped.push({ name: file.name, reason: "SIZE" }); continue; }
      const path = await uploadCv(id, buffer, mime);
      rows.push({ job_id: id, filename: String(file.name).slice(0, 200), status: "pending", storage_path: path, mime_type: mime });
    } catch (err) {
      console.error("[upload-cvs]", err.message);
      skipped.push({ name: file.name, reason: "STORAGE" });
    }
  }

  if (!rows.length) return NextResponse.json({ error: "NO_VALID_FILES", skipped }, { status: 400 });

  const { error: insErr } = await supabaseAdmin.from("hr_cv_analyses").insert(rows);
  if (insErr) {
    console.error("hr_cv_analyses insert error:", insErr);
    // No row points to these files: delete them rather than leave orphans in Storage
    await removeCvs(rows.map((r) => r.storage_path));
    return NextResponse.json({ error: "DB_ERROR" }, { status: 500 });
  }

  // Atomic, like the integrations: concurrent uploads never overwrite each other
  await incrementCvCount(id, rows.length);
  await audit({ jobId: id, actor: session.user.email, action: "cvs_uploaded", detail: { count: rows.length, skipped: skipped.length } });

  return NextResponse.json({ inserted: rows.length, skipped });
}
