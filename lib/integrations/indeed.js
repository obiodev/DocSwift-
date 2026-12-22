/**
 * Indeed Apply: Indeed POSTs each application (JSON, CV in base64) to a URL set
 * per job in the feed (indeed-apply-postUrl). Each DocSwift account has its own
 * URL. The first application of an Indeed job creates the DocSwift job with
 * screening off: CVs wait until the recruiter turns it on.
 *
 * Requires Indeed's approval (Developer Agreement). Indeed gives the API secret
 * to the integrator, not to each employer: env INDEED_APPLY_SECRET.
 * Docs: https://docs.indeed.com/indeed-apply/application-data
 */
import crypto from "crypto";
import { supabaseAdmin } from "../supabase.js";
import { audit, incrementCvCount } from "../hrStorage.js";
import { BASE_URL, ingestCv, kickRun, sniffMime, MAX_CV_BYTES } from "./store.js";
import { sha256 } from "./crypto.js";

export const PROVIDER = "indeed";
const DUPLICATE_DAYS = 120; // Indeed's rule: same job + same email within 120 days

export const isConfigured = () => !!process.env.INDEED_APPLY_SECRET;
export const postUrl = (integrationId) => `${BASE_URL}/api/integrations/indeed/${integrationId}`;

/** X-Indeed-Signature = base64(HMAC-SHA1(raw body, API secret)). */
export function validSignature(rawBody, header) {
  if (!isConfigured() || !header) return false;
  const expected = crypto.createHmac("sha1", process.env.INDEED_APPLY_SECRET).update(rawBody).digest();
  const received = Buffer.from(header, "base64");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

async function findOrCreateJob(email, job) {
  const externalId = String(job.jobId).slice(0, 100);
  const find = async () => {
    const { data, error } = await supabaseAdmin
      .from("hr_jobs").select("id, sync_enabled")
      .eq("user_email", email).eq("source", PROVIDER).eq("external_id", externalId).maybeSingle();
    if (error) throw new Error(`indeed job: ${error.message}`);
    return data;
  };
  const existing = await find();
  if (existing) return existing;

  const title = [job.jobTitle || "Annonce Indeed", job.jobLocation].filter(Boolean).join(" — ").slice(0, 200);
  const { data, error } = await supabaseAdmin.from("hr_jobs").insert({
    user_email: email, title, description: "", criteria: [], source: PROVIDER, external_id: externalId, sync_enabled: false,
  }).select("id, sync_enabled").single();
  if (error?.code === "23505") return find(); // two first applications at once
  if (error) throw new Error(`indeed job: ${error.message}`);
  await audit({ jobId: data.id, actor: "indeed", action: "job_created", detail: { source: PROVIDER, external_id: externalId } });
  return data;
}

async function textToDocx(text) {
  const { Document, Packer, Paragraph } = await import("docx");
  // Control characters are not allowed in XML
  const lines = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").split(/\r?\n/);
  return Packer.toBuffer(new Document({ sections: [{ children: lines.map((l) => new Paragraph(l)) }] }));
}

/** { buffer, ext } readable by the screening, or { problem } to show the recruiter. */
async function readResume(resume) {
  const file = resume?.file;
  const buffer = file?.data ? Buffer.from(String(file.data), "base64") : null;
  if (buffer?.length && buffer.length <= MAX_CV_BYTES) {
    const mime = sniffMime(buffer, file.fileName);
    if (mime) return { buffer, ext: mime === "application/pdf" ? "pdf" : "docx" };
  }
  // Indeed Resume (text version provided) or uploaded .txt
  const text = resume?.text || (buffer && buffer.length <= MAX_CV_BYTES && /\.txt$/i.test(file.fileName || "") ? buffer.toString("utf8") : "");
  if (text.trim()) return { buffer: await textToDocx(text), ext: "docx" };
  if (!buffer?.length) return { problem: "Candidature reçue sans CV. Consultez-la dans Indeed." };
  if (buffer.length > MAX_CV_BYTES) return { problem: "CV de plus de 5 Mo. Consultez-le dans Indeed." };
  return { problem: "Format de CV non pris en charge (PDF ou Word .docx). Consultez-le dans Indeed." };
}

/** Stores one application. Returns the HTTP status Indeed expects: 200, 400 or 409. */
export async function receiveApplication(integration, payload) {
  const { id, job: indeedJob, applicant } = payload ?? {};
  if (!id || !indeedJob?.jobId || !applicant?.email) return 400;

  const job = await findOrCreateJob(integration.user_email, indeedJob);
  const applicationId = String(id).slice(0, 200);
  const candidateId = sha256(String(applicant.email).trim().toLowerCase());

  const since = new Date(Date.now() - DUPLICATE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data: earlier, error } = await supabaseAdmin
    .from("hr_cv_analyses").select("external_application_id")
    .eq("job_id", job.id).eq("external_candidate_id", candidateId).gte("created_at", since);
  if (error) throw new Error(`indeed duplicate check: ${error.message}`);
  // The same application sent again (Indeed did not get our answer) is a success
  if (earlier?.length) return earlier.some((r) => r.external_application_id === applicationId) ? 200 : 409;

  const name = String(applicant.fullName || [applicant.firstName, applicant.lastName].filter(Boolean).join(" ") || "Candidat Indeed").slice(0, 150);
  const resume = await readResume(applicant.resume);
  if (resume.problem) {
    // Never lose a candidate silently: the row is shown with the reason
    const { error: insErr } = await supabaseAdmin.from("hr_cv_analyses").insert({
      job_id: job.id, filename: name, status: "error", error_msg: resume.problem,
      external_provider: PROVIDER, external_candidate_id: candidateId, external_application_id: applicationId,
    });
    if (insErr && insErr.code !== "23505") throw new Error(`indeed insert: ${insErr.message}`);
    if (!insErr) {
      await incrementCvCount(job.id, 1);
      await supabaseAdmin.rpc("hr_increment_analyzed", { p_job_id: job.id });
    }
    return 200;
  }

  await ingestCv(job, {
    buffer: resume.buffer, filename: `${name}.${resume.ext}`, provider: PROVIDER,
    externalCandidateId: candidateId, externalApplicationId: applicationId,
  });
  if (job.sync_enabled) kickRun(job.id, "indeed").catch((err) => console.error("[indeed] run:", err.message));
  return 200;
}
