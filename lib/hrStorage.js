/**
 * CV files live in the private Supabase Storage bucket "hr-cvs". They stay
 * downloadable from the report for CV_RETENTION_DAYS, then purgeExpiredCvs
 * deletes them. CVs imported from Zoho are deleted right after the analysis:
 * the report downloads them from Zoho.
 */
import crypto from "crypto";
import { supabaseAdmin } from "./supabase.js";

const BUCKET = "hr-cvs";
export const CV_RETENTION_DAYS = 90; // also stated in the terms, /conformite and the FAQ

export const ACCEPTED_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

export function detectType(file) {
  if (ACCEPTED_TYPES[file.type]) return file.type;
  const name = String(file.name || "").toLowerCase();
  if (name.endsWith(".pdf"))  return "application/pdf";
  if (name.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

export async function uploadCv(jobId, buffer, mime) {
  const path = `${jobId}/${crypto.randomUUID()}.${ACCEPTED_TYPES[mime]}`;
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(path, buffer, { contentType: mime, upsert: false });
  if (error) throw new Error(`storage upload failed: ${error.message}`);
  return path;
}

export async function downloadCv(path) {
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(path);
  if (error) throw new Error(`storage download failed: ${error.message}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function removeCvs(paths) {
  const list = paths.filter(Boolean);
  if (!list.length) return true;
  const { error } = await supabaseAdmin.storage.from(BUCKET).remove(list);
  if (error) console.error("[hrStorage] remove failed:", error.message);
  return !error;
}

/** Deletes the files of analysed CVs received more than CV_RETENTION_DAYS ago. */
export async function purgeExpiredCvs() {
  const before = new Date(Date.now() - CV_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("hr_cv_analyses").select("id, storage_path")
    .not("storage_path", "is", null).lt("created_at", before)
    .in("status", ["recommended", "consider", "rejected"]).limit(200);
  if (error) throw new Error(error.message);
  if (!data?.length || !(await removeCvs(data.map((r) => r.storage_path)))) return 0;
  await supabaseAdmin.from("hr_cv_analyses").update({ storage_path: null }).in("id", data.map((r) => r.id));
  return data.length;
}

/**
 * Atomic hr_jobs.cv_count += by (RPC hr_increment_cv_count, 2026-12_integrations.sql).
 * Shared by manual uploads and integrations so concurrent imports never
 * overwrite each other's count. Returns false (and logs) if the update failed.
 */
export async function incrementCvCount(jobId, by) {
  if (!by) return true;
  const { error } = await supabaseAdmin.rpc("hr_increment_cv_count", { p_job_id: jobId, p_by: by });
  if (error) {
    console.error("[hrStorage] cv_count increment failed:", jobId, error.message);
    return false;
  }
  return true;
}

export async function audit({ jobId, cvId = null, actor, action, detail = {} }) {
  const { error } = await supabaseAdmin.from("hr_audit_log").insert({ job_id: jobId, cv_id: cvId, actor, action, detail });
  if (error) console.error("[audit]", action, error.message);
}
