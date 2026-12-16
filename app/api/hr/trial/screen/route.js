import { NextResponse } from "next/server";
import { getUsageToday, incrementUsage } from "@/lib/supabase";
import { analyzeCV, readCv, SCAN_UNAVAILABLE_MSG, AI_BUSY_MSG } from "@/lib/gemini";
import { detectType } from "@/lib/hrStorage";
import { getClientIp } from "@/lib/clientIp";
import { readFormDataLimited, BodyTooLargeError } from "@/lib/bodyLimit";

const MAX_CVS         = 5;
const MAX_FILE_SIZE   = 5 * 1024 * 1024; // 5 MB per CV
const MAX_BODY_SIZE   = MAX_CVS * MAX_FILE_SIZE + 512 * 1024;
const MAX_TITLE       = 200;
const MAX_DESC        = 8000;
const DAILY_TRIAL_CAP = 3;               // 3 free trial runs per IP per day (shared office NAT)

// Namespaced identifier so this never collides with the Academic anonymous
// usage counter, which keys usage_logs by bare IP.
function trialIdentifier(request) {
  return `hr_trial:${getClientIp(request)}`;
}

const bad = (error, message, status = 400, extra = {}) => NextResponse.json({ error, message, ...extra }, { status });

// ── POST /api/hr/trial/screen — Anonymous CV screening (no account, no persistence) ──
// Everything is validated BEFORE a trial is counted: an invalid request never uses one.
export async function POST(request) {
  if (!process.env.GEMINI_API_KEY && !process.env.OPENROUTER_API_KEY) {
    return bad("GEMINI_KEY_MISSING", "Service temporairement indisponible.", 503);
  }

  const identifier = trialIdentifier(request);
  const usedToday  = await getUsageToday(identifier);
  if (usedToday >= DAILY_TRIAL_CAP) {
    return bad("TRIAL_LIMIT_REACHED", "Limite d'essais gratuits atteinte pour aujourd'hui. Créez votre compte pour continuer : 14 jours offerts.", 429);
  }

  // Real bytes are counted while reading (Content-Length may be absent or wrong)
  let formData;
  try {
    formData = await readFormDataLimited(request, MAX_BODY_SIZE);
  } catch (err) {
    if (err instanceof BodyTooLargeError) return bad("PAYLOAD_TOO_LARGE", `Envoi trop volumineux (${MAX_CVS} CV de 5 Mo maximum).`, 413);
    return bad("INVALID_FORM", "Formulaire illisible.");
  }

  const jobTitle = (formData.get("jobTitle") ?? "").toString().trim();
  const jobDesc  = (formData.get("jobDescription") ?? "").toString().trim();
  const files    = formData.getAll("files").filter((f) => f && typeof f !== "string");
  const lang     = (formData.get("language") ?? "fr").toString();
  const language = ["fr", "en", "ar"].includes(lang) ? lang : "fr";

  if (!jobTitle || !jobDesc)    return bad("MISSING_FIELDS", "Le titre du poste et la fiche de poste sont obligatoires.");
  if (jobTitle.length > MAX_TITLE || jobDesc.length > MAX_DESC) {
    return bad("FIELD_TOO_LONG", `Titre limité à ${MAX_TITLE} caractères, fiche de poste à ${MAX_DESC}.`);
  }
  if (!files.length)            return bad("NO_FILES", "Ajoutez au moins un CV (PDF ou DOCX).");
  if (files.length > MAX_CVS)   return bad("TOO_MANY_CVS", `${MAX_CVS} CV maximum pour l'essai gratuit.`, 400, { max: MAX_CVS });

  const invalid = [];
  for (const file of files) {
    if (!detectType(file))          invalid.push({ filename: file.name, reason: "TYPE" });
    else if (file.size > MAX_FILE_SIZE) invalid.push({ filename: file.name, reason: "SIZE" });
  }
  if (invalid.length) {
    return bad("INVALID_FILES", "Certains fichiers ne sont pas acceptés : PDF ou DOCX de 5 Mo maximum.", 400, { invalid });
  }

  // The request is valid: now (and only now) a trial is used
  await incrementUsage(identifier);

  const results = await Promise.all(files.map(async (file) => {
    const mime = detectType(file);
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const { text, mode } = await readCv(buffer, mime);
      if (mode === "docx" && !text) {
        return { filename: file.name, status: "error", error_msg: "Document Word vide ou illisible." };
      }
      const result = await analyzeCV({
        jobTitle, jobDescription: jobDesc, cvText: text,
        pdfBuffer: mode === "vision" ? buffer : null, language,
      });
      return { filename: file.name, ...result };
    } catch (err) {
      console.error("[hr/trial] analysis error:", err?.message);
      const known = [...Object.values(SCAN_UNAVAILABLE_MSG), ...Object.values(AI_BUSY_MSG)];
      const scanMsg = known.includes(err?.message) ? err.message : null;
      return { filename: file.name, status: "error", error_msg: scanMsg ?? "Analyse impossible pour ce fichier." };
    }
  }));

  return NextResponse.json({ jobTitle, results });
}
