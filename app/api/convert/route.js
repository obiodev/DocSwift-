export const maxDuration = 60; // seconds — needed for large PDFs on Vercel/Railway

import { NextResponse }     from "next/server";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { getServerSession } from "next-auth";
import { authOptions }      from "@/lib/auth";
import { getUsageToday, incrementUsage, isPro, getPlan, getFreeLimit, isPremium } from "@/lib/supabase";
import { pdfToDocx }        from "@/lib/pdfToDocx";
import { execFileSync }     from "child_process";
import { writeFileSync, readFileSync, unlinkSync, mkdtempSync, rmdirSync } from "fs";
import { join }             from "path";
import { tmpdir }           from "os";
import { getClientIp }      from "@/lib/clientIp";
import { readFormDataLimited, BodyTooLargeError } from "@/lib/bodyLimit";

const PREMIUM_TOOLS = new Set(["protect-pdf", "compress-image", "unlock-pdf"]);
const VALID_TYPES   = new Set([
  "pdf-to-word", "word-to-pdf", "compress-pdf", "merge-pdf",
  "split-pdf", "image-to-pdf", "protect-pdf", "unlock-pdf", "compress-image",
]);
const MAX_FILE_SIZE  = 20 * 1024 * 1024; // 20 MB per file
const MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50 MB per request
const MAX_FILES      = 20;

// Tools taking one "file" vs several "files", and the formats each accepts
const SINGLE_FILE_TOOLS = new Set(["pdf-to-word", "word-to-pdf", "compress-pdf", "split-pdf", "protect-pdf", "unlock-pdf", "compress-image"]);
const MIN_FILES         = { "merge-pdf": 2, "image-to-pdf": 1 };
const isPdf   = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name ?? "");
const isDocx  = (f) => /\.docx$/i.test(f.name ?? "");
const isImage = (f) => ["image/jpeg", "image/jpg", "image/png"].includes(f.type) || /\.(jpe?g|png)$/i.test(f.name ?? "");
const FORMAT  = {
  "pdf-to-word": [isPdf, "un fichier PDF"], "compress-pdf": [isPdf, "un fichier PDF"], "split-pdf": [isPdf, "un fichier PDF"],
  "protect-pdf": [isPdf, "un fichier PDF"], "unlock-pdf": [isPdf, "un fichier PDF"], "merge-pdf": [isPdf, "des fichiers PDF"],
  "word-to-pdf": [isDocx, "un document Word .docx (l'ancien format .doc n'est pas pris en charge)"],
  "image-to-pdf": [isImage, "des images JPG ou PNG"], "compress-image": [isImage, "une image JPG ou PNG"],
};

const badRequest = (error, message) => NextResponse.json({ error, message }, { status: 400 });

/** Checks the files a tool needs: presence, count, format. Returns a 400 response or null. */
function validateFiles(type, formData) {
  const isFile = (v) => v && typeof v !== "string";
  const single = formData.get("file");
  const many   = formData.getAll("files").filter(isFile);

  if (SINGLE_FILE_TOOLS.has(type)) {
    if (!isFile(single)) return badRequest("MISSING_FILE", "Aucun fichier reçu : ajoutez le fichier à convertir.");
    if (many.length)     return badRequest("INVALID_FILES", "Cet outil traite un seul fichier à la fois.");
  } else {
    if (isFile(single))  return badRequest("INVALID_FILES", "Cet outil attend plusieurs fichiers (champ « files »).");
    const min = MIN_FILES[type] ?? 1;
    if (many.length < min) {
      return badRequest("MISSING_FILE", min > 1 ? `Ajoutez au moins ${min} fichiers.` : "Aucun fichier reçu.");
    }
  }

  const [accepts, label] = FORMAT[type];
  const files = SINGLE_FILE_TOOLS.has(type) ? [single] : many;
  const wrong = files.find((f) => !accepts(f));
  if (wrong) return badRequest("INVALID_FORMAT", `Format non pris en charge (« ${wrong.name} ») : cet outil attend ${label}.`);

  if (type === "protect-pdf" && !String(formData.get("password") ?? "")) {
    return badRequest("MISSING_PASSWORD", "Indiquez le mot de passe à appliquer.");
  }
  return null;
}

// ─── POST handler ──────────────────────────────────────────────────────────
export async function POST(request) {
  try {
    // Real bytes counted while reading (Content-Length may be missing or wrong)
    let formData;
    try {
      formData = await readFormDataLimited(request, MAX_TOTAL_SIZE + 1024 * 1024);
    } catch (err) {
      if (err instanceof BodyTooLargeError) {
        return NextResponse.json({ error: "File too large (max 20 MB per file, 50 MB in total)" }, { status: 413 });
      }
      return badRequest("INVALID_FORM", "Formulaire illisible.");
    }
    const type = formData.get("type");

    // ── Type validation (before consuming quota) ───────────────────────────
    if (!type || !VALID_TYPES.has(type)) {
      return NextResponse.json({ error: "Unsupported type" }, { status: 400 });
    }

    // ── File size validation (every file, and total) ──────────────────────
    const allFiles = [formData.get("file"), ...formData.getAll("files")].filter((f) => f && typeof f !== "string");
    if (allFiles.length > MAX_FILES) {
      return NextResponse.json({ error: `Too many files (max ${MAX_FILES})` }, { status: 413 });
    }
    const totalSize = allFiles.reduce((n, f) => n + (f.size ?? 0), 0);
    if (allFiles.some((f) => f.size > MAX_FILE_SIZE) || totalSize > MAX_TOTAL_SIZE) {
      return NextResponse.json({ error: "File too large (max 20 MB)" }, { status: 413 });
    }

    // ── Required files, count and format (before consuming quota) ─────────
    const invalid = validateFiles(type, formData);
    if (invalid) return invalid;

    const session = await getServerSession(authOptions);

    // ── Premium gate (before consuming quota) ─────────────────────────────
    if (PREMIUM_TOOLS.has(type)) {
      const hasPremium = session?.user?.email ? await isPremium(session.user.email) : false;
      if (!hasPremium) {
        return NextResponse.json(
          { error: "PREMIUM_REQUIRED", message: "This tool requires a Premium subscription." },
          { status: 403 }
        );
      }
    }

    // ── Usage gate ─────────────────────────────────────────────────────────
    const pro = session?.user?.email ? await isPro(session.user.email) : false;

    if (!pro) {
      const identifier = session?.user?.email ?? getClientIp(request);
      const [used, freeLimit] = await Promise.all([getUsageToday(identifier), getFreeLimit()]);
      if (used >= freeLimit) {
        return NextResponse.json(
          { error: "LIMIT_REACHED", message: `Daily limit of ${freeLimit} reached. Upgrade to Pro or watch an ad.` },
          { status: 429 }
        );
      }
      await incrementUsage(identifier);
    }

    // ── PDF → Word ─────────────────────────────────────────────────────────
    if (type === "pdf-to-word") {
      const file = formData.get("file");
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      let docxBuffer;
      try {
        docxBuffer = await pdfToDocx(buffer);
      } catch (e) {
        console.error("PDF→DOCX error:", e);
        return NextResponse.json(
          { error: "Could not convert this PDF: " + e.message },
          { status: 422 }
        );
      }

      return NextResponse.json({
        file:     docxBuffer.toString("base64"),
        filename: file.name.replace(/\.pdf$/i, ".docx"),
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
    }

    // ── Word → PDF ─────────────────────────────────────────────────────────
    if (type === "word-to-pdf") {
      const file = formData.get("file");
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const { default: mammoth } = await import("mammoth");
      let extractResult;
      try {
        extractResult = await mammoth.extractRawText({ buffer });
      } catch (e) {
        const msg = e.message || "";
        const userMsg = (msg.includes("central directory") || msg.includes("zip") || msg.includes("End of central directory"))
          ? "Fichier .docx invalide ou corrompu. Vérifiez que le fichier est bien un document Word (.docx)."
          : "Impossible de lire ce fichier Word : " + msg;
        return NextResponse.json({ error: userMsg }, { status: 422 });
      }
      // Tabs, non-breaking and control characters are not drawable with a standard font
      const text = String(extractResult.value ?? "")
        .replace(/\r\n?/g, "\n")
        .replace(/\t/g, "    ")
        .replace(/[   ]/g, " ")
        .replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏﻿]/g, "");
      const lines = text.split("\n").filter(l => l.trim());

      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      // Helvetica (WinAnsi) covers French and Western European accents, not Arabic,
      // Cyrillic, Greek, Asian scripts or emoji: say so instead of failing the route
      const unsupported = new Set();
      for (const ch of new Set(text.replace(/\n/g, ""))) {
        try { font.encodeText(ch); } catch { unsupported.add(ch); }
      }
      if (unsupported.size) {
        const sample = [...unsupported].slice(0, 8).join(" ");
        return NextResponse.json({
          error: "UNSUPPORTED_CHARACTERS",
          message: `Ce document contient des caractères que la conversion Word → PDF ne prend pas encore en charge (${sample}). ` +
                   "Les accents français sont pris en charge, mais pas l'arabe, le cyrillique, le grec, les écritures asiatiques ni les emoji. " +
                   "Exportez ce document en PDF depuis Word (Fichier > Enregistrer sous > PDF).",
        }, { status: 422 });
      }
      const fontSize = 11;
      const margin = 50;
      const pageWidth = 595;
      const pageHeight = 842;
      const maxWidth = pageWidth - margin * 2;
      let page = pdfDoc.addPage([pageWidth, pageHeight]);
      let y = pageHeight - margin;

      for (const line of lines) {
        const words = line.split(" ");
        let currentLine = "";
        for (const word of words) {
          const testLine = currentLine ? currentLine + " " + word : word;
          const w = font.widthOfTextAtSize(testLine, fontSize);
          if (w > maxWidth && currentLine) {
            if (y < margin + fontSize) {
              page = pdfDoc.addPage([pageWidth, pageHeight]);
              y = pageHeight - margin;
            }
            page.drawText(currentLine, { x: margin, y, size: fontSize, font, color: rgb(0, 0, 0) });
            y -= fontSize * 1.6;
            currentLine = word;
          } else {
            currentLine = testLine;
          }
        }
        if (currentLine) {
          if (y < margin + fontSize) {
            page = pdfDoc.addPage([pageWidth, pageHeight]);
            y = pageHeight - margin;
          }
          page.drawText(currentLine, { x: margin, y, size: fontSize, font, color: rgb(0, 0, 0) });
          y -= fontSize * 1.6;
        }
        y -= 4;
      }

      const pdfBytes = await pdfDoc.save();
      return NextResponse.json({
        file: Buffer.from(pdfBytes).toString("base64"),
        filename: file.name.replace(/\.docx?$/i, ".pdf"),
        mimeType: "application/pdf",
      });
    }

    // ── Compress PDF ───────────────────────────────────────────────────────
    if (type === "compress-pdf") {
      const file = formData.get("file");
      const bytes = await file.arrayBuffer();
      let pdfDoc;
      try {
        pdfDoc = await PDFDocument.load(bytes);
      } catch (e) {
        return NextResponse.json(
          { error: "Fichier PDF invalide ou corrompu. Vérifiez que le fichier est bien un PDF valide." },
          { status: 422 }
        );
      }
      const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
      return NextResponse.json({
        file: Buffer.from(pdfBytes).toString("base64"),
        filename: "compressed_" + file.name,
        mimeType: "application/pdf",
      });
    }

    // ── Merge PDFs ─────────────────────────────────────────────────────────
    if (type === "merge-pdf") {
      const files = formData.getAll("files");
      const merged = await PDFDocument.create();
      for (const file of files) {
        const bytes = await file.arrayBuffer();
        let doc;
        try {
          doc = await PDFDocument.load(bytes);
        } catch {
          return NextResponse.json(
            { error: `Le fichier "${file.name}" est invalide ou corrompu.` },
            { status: 422 }
          );
        }
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach(p => merged.addPage(p));
      }
      const pdfBytes = await merged.save();
      return NextResponse.json({
        file: Buffer.from(pdfBytes).toString("base64"),
        filename: "merged.pdf",
        mimeType: "application/pdf",
      });
    }

    // ── Split PDF ──────────────────────────────────────────────────────────
    if (type === "split-pdf") {
      const file = formData.get("file");
      const pageNum = parseInt(formData.get("page") || "1") - 1;
      const bytes = await file.arrayBuffer();
      let srcDoc;
      try {
        srcDoc = await PDFDocument.load(bytes);
      } catch {
        return NextResponse.json(
          { error: "Fichier PDF invalide ou corrompu. Vérifiez que le fichier est bien un PDF valide." },
          { status: 422 }
        );
      }
      const total = srcDoc.getPageCount();
      const safePageNum = Math.min(Math.max(0, pageNum), total - 1);
      const newDoc = await PDFDocument.create();
      const [copied] = await newDoc.copyPages(srcDoc, [safePageNum]);
      newDoc.addPage(copied);
      const pdfBytes = await newDoc.save();
      return NextResponse.json({
        file: Buffer.from(pdfBytes).toString("base64"),
        filename: `page_${safePageNum + 1}.pdf`,
        mimeType: "application/pdf",
      });
    }

    // ── Images → PDF ───────────────────────────────────────────────────────
    if (type === "image-to-pdf") {
      const files = formData.getAll("files");
      const pdfDoc = await PDFDocument.create();
      for (const file of files) {
        const bytes = await file.arrayBuffer();
        const mime = file.type;
        let img;
        try {
          if (mime === "image/jpeg" || mime === "image/jpg") {
            img = await pdfDoc.embedJpg(bytes);
          } else if (mime === "image/png") {
            img = await pdfDoc.embedPng(bytes);
          } else continue;
        } catch { continue; }
        const page = pdfDoc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const pdfBytes = await pdfDoc.save();
      return NextResponse.json({
        file: Buffer.from(pdfBytes).toString("base64"),
        filename: "images.pdf",
        mimeType: "application/pdf",
      });
    }

    // ── Protect PDF (qpdf encryption) ────────────────────────────────────
    if (type === "protect-pdf") {
      const file = formData.get("file");
      const password = formData.get("password");
      if (!password) return NextResponse.json({ error: "Password is required" }, { status: 400 });

      const bytes = Buffer.from(await file.arrayBuffer());
      const dir = mkdtempSync(join(tmpdir(), "ds-"));
      const inPath = join(dir, "in.pdf");
      const outPath = join(dir, "out.pdf");
      try {
        writeFileSync(inPath, bytes);
        execFileSync("qpdf", ["--encrypt", password, password, "256", "--", inPath, outPath]);
        const result = readFileSync(outPath);
        return NextResponse.json({
          file: result.toString("base64"),
          filename: "protected_" + file.name,
          mimeType: "application/pdf",
        });
      } catch (e) {
        return NextResponse.json({ error: "Encryption failed: " + e.message }, { status: 422 });
      } finally {
        try { unlinkSync(inPath); } catch {}
        try { unlinkSync(outPath); } catch {}
        try { rmdirSync(dir); } catch {}
      }
    }

    // ── Unlock PDF (qpdf decryption) ──────────────────────────────────────
    if (type === "unlock-pdf") {
      const file = formData.get("file");
      const password = formData.get("password") || "";

      const bytes = Buffer.from(await file.arrayBuffer());
      const dir = mkdtempSync(join(tmpdir(), "ds-"));
      const inPath = join(dir, "in.pdf");
      const outPath = join(dir, "out.pdf");
      try {
        writeFileSync(inPath, bytes);
        execFileSync("qpdf", ["--password=" + password, "--decrypt", inPath, outPath]);
        const result = readFileSync(outPath);
        return NextResponse.json({
          file: result.toString("base64"),
          filename: "unlocked_" + file.name,
          mimeType: "application/pdf",
        });
      } catch {
        return NextResponse.json({ error: "Decryption failed — wrong password or unsupported encryption." }, { status: 422 });
      } finally {
        try { unlinkSync(inPath); } catch {}
        try { unlinkSync(outPath); } catch {}
        try { rmdirSync(dir); } catch {}
      }
    }

    // ── Compress Image (sharp) ─────────────────────────────────────────────
    if (type === "compress-image") {
      const file = formData.get("file");
      const quality = Math.min(100, Math.max(1, parseInt(formData.get("quality") || "75")));
      const bytes = Buffer.from(await file.arrayBuffer());

      const sharp = (await import("sharp")).default;
      const mime = file.type;
      let result, outMime, ext;

      if (mime === "image/png") {
        result = await sharp(bytes).png({ quality, compressionLevel: 9 }).toBuffer();
        outMime = "image/png"; ext = ".png";
      } else {
        result = await sharp(bytes).jpeg({ quality, mozjpeg: true }).toBuffer();
        outMime = "image/jpeg"; ext = ".jpg";
      }

      return NextResponse.json({
        file: result.toString("base64"),
        filename: "compressed_" + file.name.replace(/\.\w+$/, ext),
        mimeType: outMime,
      });
    }

    return NextResponse.json({ error: "Unsupported type" }, { status: 400 });

  } catch (error) {
    console.error("Conversion error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
