/**
 * Background screening run for a DocSwift HR job.
 *
 * Ownership: the run that claims the job holds a lease, renewed every minute by
 * a compare-and-set on hr_jobs.heartbeat_at. A run whose heartbeat is older than
 * STALE_MS is considered dead (redeploy, crash) and the job can be claimed
 * again; the old run, if it was only stalled, loses the lease and stops.
 *
 * CVs: each CV is claimed atomically (pending → processing) before analysis, so
 * two runs never analyse (nor charge the quota for) the same CV. When a job is
 * claimed, CVs a dead run left in "processing" go back to "pending". The run
 * keeps fetching pending CVs until none is left, so CVs added during the run
 * (Zoho, public API) are analysed too.
 *
 * AI saturated (quota reached, model overloaded): the CV goes back to the queue
 * and the run stops, the job staying "analyzing" with error_msg = AI_BUSY.
 * resumeStaleRuns (scheduler) or the dashboard resumes it after STALE_MS.
 */
import { supabaseAdmin }  from "./supabase.js";
import { analyzeCV, readCv, aiRestMs } from "./gemini.js";
import { incrementHrCvScreened } from "./hrSubscription.js";
import { normalizeCriteria, normalizeVerdicts, scoreFromVerdicts } from "./hrCriteria.js";
import { downloadCv, removeCvs, audit } from "./hrStorage.js";

const CONCURRENCY = 4;
export const STALE_MS = 5 * 60 * 1000;
const RENEW_MS = 60 * 1000;
export const PROCESSING = "processing";
export const AI_BUSY = "AI_BUSY";
// A per-minute AI limit is waited for within the run; a longer one pauses it
const AI_WAIT_MS = 65_000;

// Process-wide cap on CVs analysed at the same time, across every client's run
// (manual uploads, Zoho, API): many clients at once share the AI quota fairly
// instead of saturating it. Waiting CVs are served in arrival order.
const MAX_PARALLEL = Math.max(1, Number(process.env.HR_MAX_PARALLEL) || 8);
let active = 0;
const waiting = [];
async function withSlot(fn) {
  if (active >= MAX_PARALLEL) await new Promise((resolve) => waiting.push(resolve));
  active++;
  try { return await fn(); }
  finally { active--; waiting.shift()?.(); }
}

/** Lease on a job, renewed by compare-and-set on heartbeat_at. Renewals are serialized. */
class Lease {
  constructor(jobId, beat) {
    this.jobId = jobId;
    this.beat = beat;
    this.lost = false;
    this.chain = Promise.resolve();
  }

  renew() {
    this.chain = this.chain.then(async () => {
      if (this.lost) return;
      const next = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from("hr_jobs").update({ heartbeat_at: next })
        .eq("id", this.jobId).eq("status", "analyzing").eq("heartbeat_at", this.beat)
        .select("id");
      if (error) { console.error("[hr/run] lease renew:", error.message); return; } // transient: retry next time
      if (data?.length) this.beat = next;
      else { this.lost = true; console.warn(`[hr/run] ${this.jobId}: lease lost, stopping`); }
    });
    return this.chain;
  }
}

async function loadFile(cv) {
  if (cv.storage_path) return { buffer: await downloadCv(cv.storage_path), mime: cv.mime_type || "application/pdf" };
  if (cv.pdf_data)     return { buffer: Buffer.from(cv.pdf_data, "base64"), mime: "application/pdf" }; // legacy rows
  throw new Error("Fichier introuvable.");
}

/** pending → processing, atomically. False if another run took it first. */
async function claimCv(cvId) {
  const { data, error } = await supabaseAdmin
    .from("hr_cv_analyses").update({ status: PROCESSING })
    .eq("id", cvId).eq("status", "pending").select("id");
  if (error) { console.error(`[hr/run] claim ${cvId}:`, error.message); return false; }
  return !!data?.length;
}

/** Returns false when the AI is saturated: the CV is back in the queue. */
async function processCv(cv, job, criteria, userEmail) {
  let succeeded = false;
  // Zoho keeps the original: no copy here. Other files stay downloadable (CV_RETENTION_DAYS).
  const dropFile = cv.external_provider === "zoho_recruit";
  try {
    const { buffer, mime } = await loadFile(cv);
    const { text, mode }   = await readCv(buffer, mime);
    if (mode === "docx" && !text) throw new Error("Document Word vide ou illisible.");

    const result = await analyzeCV({
      jobTitle: job.title, jobDescription: job.description, criteria,
      cvText: text, pdfBuffer: mode === "vision" ? buffer : null,
      language: job.language || "fr", maxWaitMs: AI_WAIT_MS,
    });

    const verdicts = normalizeVerdicts(criteria, result.criteria);
    const computed = scoreFromVerdicts(criteria, verdicts); // null when no criteria

    const { error } = await supabaseAdmin.from("hr_cv_analyses").update({
      score:            computed?.score  ?? result.score,
      status:           computed?.status ?? result.status,
      strengths:        result.strengths,
      weaknesses:       result.weaknesses,
      summary:          result.summary,
      criteria_results: verdicts,
      read_mode:        mode,
      error_msg:        null,
      pdf_data:         null,
      ...(dropFile ? { storage_path: null } : {}),
    }).eq("id", cv.id);
    if (error) throw new Error(`Enregistrement du résultat impossible : ${error.message}`);
    succeeded = true;
    if (dropFile && cv.storage_path) await removeCvs([cv.storage_path]);
  } catch (err) {
    console.error(`[hr/run] ${cv.id}:`, err.message);
    if (err.saturated) {
      const { error } = await supabaseAdmin.from("hr_cv_analyses").update({ status: "pending" }).eq("id", cv.id);
      if (error) console.error(`[hr/run] ${cv.id}: could not requeue:`, error.message);
      return false;
    }
    const { error } = await supabaseAdmin.from("hr_cv_analyses").update({
      status: "error", error_msg: err.message?.slice(0, 255) ?? "Erreur inconnue",
    }).eq("id", cv.id);
    if (error) console.error(`[hr/run] ${cv.id}: could not record the error:`, error.message);
  }
  const { error: countErr } = await supabaseAdmin.rpc("hr_increment_analyzed", { p_job_id: job.id });
  if (countErr) console.error(`[hr/run] analyzed_count ${job.id}:`, countErr.message);
  if (succeeded) await incrementHrCvScreened(userEmail, 1);

  // CVs from an ATS or the API: send the result back (never blocks the run)
  import("./integrations/index.js")
    .then((m) => m.afterAnalysis(cv.id))
    .catch((err) => console.error(`[hr/run] write-back ${cv.id}:`, err.message));
  return true;
}

async function pendingCount(jobId) {
  const { count } = await supabaseAdmin
    .from("hr_cv_analyses").select("id", { count: "exact", head: true })
    .eq("job_id", jobId).eq("status", "pending");
  return count ?? 0;
}

async function runBatch(job, userEmail, lease) {
  const criteria = normalizeCriteria(job.criteria);
  let processed = 0;
  // Renewed on a timer too: one slow CV (scanned PDF, AI retries) must not make the run look dead
  const timer = setInterval(() => { lease.renew(); }, RENEW_MS);
  const pause = async () => {
    await lease.renew();
    if (lease.lost) return;
    await supabaseAdmin.from("hr_jobs").update({ error_msg: AI_BUSY }).eq("id", job.id).eq("heartbeat_at", lease.beat);
    console.warn(`[hr/run] ${job.id}: AI saturated, paused after ${processed} CV(s)`);
  };
  try {
    for (;;) {
      if (lease.lost) return;
      const { data: cvs, error } = await supabaseAdmin
        .from("hr_cv_analyses")
        .select("id, filename, pdf_data, storage_path, mime_type, external_provider")
        .eq("job_id", job.id).eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(CONCURRENCY);
      if (error) throw new Error(`Lecture des CV en attente impossible : ${error.message}`);
      if (!cvs?.length) break;
      if (aiRestMs() > AI_WAIT_MS) return await pause(); // before downloading any file

      const claimed = [];
      for (const cv of cvs) if (await claimCv(cv.id)) claimed.push(cv);
      if (claimed.length) {
        const results = await Promise.allSettled(claimed.map((cv) => withSlot(() => processCv(cv, job, criteria, userEmail))));
        const requeued = results.filter((r) => r.value === false).length;
        processed += claimed.length - requeued;
        if (requeued) return await pause();
      }
      await lease.renew();
      if (lease.lost) return;
      await new Promise((r) => setTimeout(r, 800));
    }
  } finally {
    clearInterval(timer);
  }

  // Close the job only while still owning it
  await lease.chain;
  const { data: closed, error } = await supabaseAdmin
    .from("hr_jobs").update({ status: "done", heartbeat_at: new Date().toISOString() })
    .eq("id", job.id).eq("status", "analyzing").eq("heartbeat_at", lease.beat)
    .select("id");
  if (error) throw new Error(`Clôture de l'analyse impossible : ${error.message}`);
  if (!closed?.length) return;
  await audit({ jobId: job.id, actor: "system", action: "analysis_done", detail: { processed, criteria: criteria.length } });

  // A CV that arrived between the last fetch and the close: start again for it
  if (await pendingCount(job.id)) {
    await startRun(job, userEmail, { resume: true }).catch((err) => console.error("[hr/run] restart:", err.message));
  }
}

/**
 * Claims the job atomically and starts the run in the background.
 * Returns false when a live run already owns the job.
 */
export async function startRun(job, userEmail, { resume = false } = {}) {
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - STALE_MS).toISOString();
  const update = { status: "analyzing", heartbeat_at: now, error_msg: null };
  if (!resume) update.started_at = now;

  const { data: claimed, error } = await supabaseAdmin
    .from("hr_jobs")
    .update(update)
    .eq("id", job.id)
    .or(`status.neq.analyzing,heartbeat_at.lt.${staleBefore},heartbeat_at.is.null`)
    .select("id");
  if (error) throw error;
  if (!claimed?.length) return false;

  // Any previous run is dead (or has just lost its lease): its in-flight CVs go back to the queue
  const { error: resetErr } = await supabaseAdmin
    .from("hr_cv_analyses").update({ status: "pending" })
    .eq("job_id", job.id).eq("status", PROCESSING);
  if (resetErr) console.error(`[hr/run] reset processing ${job.id}:`, resetErr.message);

  const lease = new Lease(job.id, now);
  runBatch(job, userEmail, lease).catch(async (err) => {
    console.error("[hr/run] fatal:", err);
    if (lease.lost) return;
    await supabaseAdmin.from("hr_cv_analyses").update({ status: "pending" }).eq("job_id", job.id).eq("status", PROCESSING);
    await supabaseAdmin.from("hr_jobs")
      .update({ status: "error", error_msg: err.message?.slice(0, 255) ?? "Erreur inconnue" })
      .eq("id", job.id).eq("heartbeat_at", lease.beat);
  });
  return true;
}

/** Resumes the runs that paused (AI saturated) or died (redeploy). Called by the scheduler. */
export async function resumeStaleRuns() {
  if (aiRestMs() > AI_WAIT_MS) return; // still no AI available: next tick
  const { data, error } = await supabaseAdmin
    .from("hr_jobs").select("id")
    .eq("status", "analyzing").lt("heartbeat_at", new Date(Date.now() - STALE_MS).toISOString())
    .order("heartbeat_at", { ascending: true }).limit(50);
  if (error) throw new Error(error.message);
  const { kickRun } = await import("./integrations/store.js");
  for (const { id } of data ?? []) {
    // Every CV was done when the run died: only the closing is missing
    if (await kickRun(id) === "nothing") await supabaseAdmin.from("hr_jobs").update({ status: "done" }).eq("id", id).eq("status", "analyzing");
  }
}

export function isStale(job) {
  if (job.status !== "analyzing") return false;
  const beat = job.heartbeat_at ? new Date(job.heartbeat_at).getTime() : 0;
  return Date.now() - beat > STALE_MS;
}
