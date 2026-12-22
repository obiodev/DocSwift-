import { CATEGORIES, CONNECTORS, STATUS } from "@/lib/integrations/catalog";

const BASE_URL      = "https://getdocswift.com";
const LOCALE_PREFIX = { fr: "", en: "/en", ar: "/ar" };

const COPY = {
  fr: {
    title: "Intégrations DocSwift HR : Zoho Recruit, API, Make, Zapier, n8n",
    description: "Connectez DocSwift HR à votre ATS, à votre boîte mail ou à vos outils : chaque CV reçu est lu (même scanné), noté selon vos critères, et le score revient dans votre outil.",
    eyebrow: "INTÉGRATIONS",
    h1: "Vos CV triés là où ils arrivent",
    lead: "Branchez DocSwift HR sur votre logiciel de recrutement, votre boîte mail ou vos automatisations. Chaque nouvelle candidature est lue, y compris les CV scannés, puis notée selon vos critères. Le score revient dans votre outil. La décision reste la vôtre.",
    how: ["Connectez votre outil", "Activez le tri sur vos annonces", "Recevez le score dans votre outil"],
    howText: [
      "Par OAuth pour Zoho Recruit, ou avec une clé API pour tout le reste.",
      "Avec des critères pondérés et des critères obligatoires, en FR, EN ou AR.",
      "Dans un champ, un tag ou une note, ou par webhook signé. DocSwift ne refuse aucun candidat à votre place.",
    ],
    manage: "Gérer mes intégrations →",
    trial: "Tester sur 5 CV, sans compte",
    requirements: "Prérequis",
    auth: "Authentification",
    writeback: "Score renvoyé dans l'outil",
    yes: "Oui", no: "Non (export ou webhook)",
    stepsTitle: "Comment le connecter",
    docs: "Documentation de l'éditeur ↗",
    apiTitle: "Référence de l'API",
    apiLead: "Base : https://getdocswift.com/api/v1 · En-tête : Authorization: Bearer dsk_live_… · Réponses en JSON.",
    endpoints: [
      ["GET", "/jobs", "Liste vos analyses (annonces)."],
      ["POST", "/jobs", "Crée une analyse : title, description, criteria[], language, external_id."],
      ["POST", "/jobs/{id}/cvs", "Ajoute un CV (multipart file, ou JSON file_url / file_base64). Options : external_id, callback_url. Le CV est analysé si le tri est activé pour l'annonce, sinon il attend (run: waiting_activation)."],
      ["GET", "/cvs/{id}", "Résultat d'un CV : status, score, summary, strengths, weaknesses, criteria."],
    ],
    sigTitle: "Vérifier la signature du webhook (Node.js)",
    securityTitle: "Sécurité et données",
    security: [
      "Les jetons Zoho et les secrets sont chiffrés (AES-256-GCM). Les clés API ne sont stockées que sous forme d'empreinte.",
      "Le CV reste téléchargeable depuis le rapport pendant 90 jours, puis il est effacé. Ceux de Zoho Recruit sont effacés dès la fin de l'analyse : l'original reste dans Zoho.",
      "Les URL de callback et de fichier doivent être en https et publiques.",
      "Chaque décision du recruteur est journalisée (transparence, AI Act).",
    ],
    missing: "Votre outil n'est pas dans la liste ?",
    missingText: "S'il a une API ou envoie des e-mails, il fonctionne déjà via l'API et Make, Zapier ou n8n. Écrivez-nous pour un connecteur natif.",
    contact: "Demander un connecteur",
  },
  en: {
    title: "DocSwift HR integrations: Zoho Recruit, API, Make, Zapier, n8n",
    description: "Connect DocSwift HR to your ATS, mailbox or tools: every CV received is read (even scanned), scored against your criteria, and the score goes back to your tool.",
    eyebrow: "INTEGRATIONS",
    h1: "Your CVs screened where they arrive",
    lead: "Plug DocSwift HR into your recruiting software, your mailbox or your automations. Every new application is read, scanned CVs included, then scored against your criteria. The score goes back to your tool. You make the decision.",
    how: ["Connect your tool", "Turn screening on for your jobs", "Get the score in your tool"],
    howText: [
      "With OAuth for Zoho Recruit, or with an API key for everything else.",
      "With weighted criteria and must-haves, in FR, EN or AR.",
      "In a field, a tag or a note, or through a signed webhook. DocSwift never rejects a candidate for you.",
    ],
    manage: "Manage my integrations →",
    trial: "Try on 5 CVs, no account",
    requirements: "Requirements",
    auth: "Authentication",
    writeback: "Score written back",
    yes: "Yes", no: "No (export or webhook)",
    stepsTitle: "How to connect it",
    docs: "Vendor documentation ↗",
    apiTitle: "API reference",
    apiLead: "Base: https://getdocswift.com/api/v1 · Header: Authorization: Bearer dsk_live_… · JSON responses.",
    endpoints: [
      ["GET", "/jobs", "Lists your jobs."],
      ["POST", "/jobs", "Creates a job: title, description, criteria[], language, external_id."],
      ["POST", "/jobs/{id}/cvs", "Adds a CV (multipart file, or JSON file_url / file_base64). Options: external_id, callback_url. The CV is screened if screening is on for the job, otherwise it waits (run: waiting_activation)."],
      ["GET", "/cvs/{id}", "One CV's result: status, score, summary, strengths, weaknesses, criteria."],
    ],
    sigTitle: "Verify the webhook signature (Node.js)",
    securityTitle: "Security and data",
    security: [
      "Zoho tokens and secrets are encrypted (AES-256-GCM). API keys are stored as hashes only.",
      "The CV can be downloaded from the report for 90 days, then it is deleted. CVs from Zoho Recruit are deleted right after screening: the original stays in Zoho.",
      "Callback and file URLs must be public https URLs.",
      "Every recruiter decision is logged (transparency, AI Act).",
    ],
    missing: "Your tool isn't listed?",
    missingText: "If it has an API or sends e-mails, it already works through the API and Make, Zapier or n8n. Write to us for a native connector.",
    contact: "Request a connector",
  },
};

const CURL = `# 1. Create the job (once)
curl -X POST https://getdocswift.com/api/v1/jobs \\
  -H "Authorization: Bearer dsk_live_xxx" -H "Content-Type: application/json" \\
  -d '{"title":"Commercial terrain","description":"...","external_id":"zoho-788106000001275130",
       "criteria":[{"label":"Expérience en prospection terrain","weight":3,"must":true}]}'

# 2. Turn screening on for this job in DocSwift HR → Integrations, then send each CV
curl -X POST https://getdocswift.com/api/v1/jobs/JOB_ID/cvs \\
  -H "Authorization: Bearer dsk_live_xxx" \\
  -F "file=@cv.pdf" -F "external_id=application-123" \\
  -F "callback_url=https://hook.eu1.make.com/xxxx"`;

const VERIFY = `import crypto from "crypto";

// rawBody = the request body exactly as received (string)
export function isFromDocSwift(rawBody, headers, signingSecret) {
  const ts  = headers["x-docswift-timestamp"];
  const sig = (headers["x-docswift-signature"] || "").replace("sha256=", "");
  const expected = crypto.createHmac("sha256", signingSecret).update(\`\${ts}.\${rawBody}\`).digest("hex");
  const fresh = Math.abs(Date.now() / 1000 - Number(ts)) < 300;   // 5 min
  return fresh && sig.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}`;

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = COPY[locale] ?? COPY.fr;
  const url = `${BASE_URL}${LOCALE_PREFIX[locale] ?? ""}/hr/integrations`;
  return {
    title: t.title,
    description: t.description,
    robots: { index: true, follow: true },
    alternates: {
      canonical: url,
      languages: { fr: `${BASE_URL}/hr/integrations`, en: `${BASE_URL}/en/hr/integrations`, "x-default": `${BASE_URL}/hr/integrations` },
    },
    openGraph: { title: t.title, description: t.description, url, siteName: "DocSwift HR", type: "website" },
  };
}

const card = { background: "#0D1117", border: "1px solid #1E2733", borderRadius: 16, padding: 22 };
const code = { background: "#05070B", border: "1px solid #1E2733", borderRadius: 12, padding: 16, fontSize: 12.5, lineHeight: 1.6, color: "#C0CBE0", overflowX: "auto", fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace", direction: "ltr", textAlign: "left" };

export default async function IntegrationsPage({ params }) {
  const { locale } = await params;
  const lang = locale === "en" ? "en" : "fr";
  const t = COPY[lang];
  const prefix = LOCALE_PREFIX[locale] ?? "";

  return (
    <main style={{ minHeight: "100vh", background: "#07090F", color: "#F0F4FF", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <style>{`
        .ds-int details > summary { list-style: none; cursor: pointer; }
        .ds-int details > summary::-webkit-details-marker { display: none; }
        .ds-int details[open] .ds-chev { transform: rotate(90deg); }
        .ds-int a { color: #F97316; }
        .ds-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
        @media (max-width: 640px) { .ds-grid { grid-template-columns: 1fr; } }
      `}</style>

      <div style={{ borderBottom: "1px solid #1E2733", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href={`${prefix}/hr`} style={{ textDecoration: "none", color: "#F0F4FF", fontWeight: 900, fontSize: 16 }}>
          👥 <bdi dir="ltr">Doc<span style={{ color: "#F97316" }}>Swift HR</span></bdi>
        </a>
        <a href={`${prefix}/hr/dashboard/integrations`} style={{ color: "#C0CBE0", fontSize: 13, fontWeight: 600, textDecoration: "none" }}>{t.manage}</a>
      </div>

      <div className="ds-int" style={{ maxWidth: 1100, margin: "0 auto", padding: "56px 28px 80px" }}>
        {/* Hero */}
        <p style={{ color: "#F97316", fontWeight: 800, fontSize: 12, letterSpacing: 2, margin: 0 }}>{t.eyebrow}</p>
        <h1 style={{ fontSize: "clamp(30px,5vw,46px)", fontWeight: 900, letterSpacing: -1.5, margin: "10px 0 14px", lineHeight: 1.1 }}>{t.h1}</h1>
        <p style={{ color: "#8892AA", fontSize: 17, lineHeight: 1.6, maxWidth: 760, margin: 0 }}>{t.lead}</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 26 }}>
          <a href={`${prefix}/hr/dashboard/integrations`} style={{ background: "linear-gradient(135deg,#F97316,#EA580C)", color: "#fff", padding: "12px 22px", borderRadius: 12, fontWeight: 700, fontSize: 14, textDecoration: "none" }}>{t.manage}</a>
          <a href={`${prefix}/hr/essai-gratuit`} style={{ border: "1px solid #1E2733", color: "#C0CBE0", padding: "12px 22px", borderRadius: 12, fontWeight: 600, fontSize: 14, textDecoration: "none" }}>{t.trial}</a>
        </div>

        {/* How it works */}
        <div className="ds-grid" style={{ marginTop: 44 }}>
          {t.how.map((h, i) => (
            <div key={h} style={card}>
              <div style={{ color: "#F97316", fontWeight: 900, fontSize: 22 }}>{i + 1}</div>
              <div style={{ fontWeight: 800, fontSize: 16, margin: "6px 0" }}>{h}</div>
              <div style={{ color: "#8892AA", fontSize: 14, lineHeight: 1.55 }}>{t.howText[i]}</div>
            </div>
          ))}
        </div>

        {/* Connectors by category */}
        {CATEGORIES.map((cat) => {
          const items = CONNECTORS.filter((c) => c.category === cat.id);
          if (!items.length) return null;
          return (
            <section key={cat.id} id={cat.id} style={{ marginTop: 56 }}>
              <h2 style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.5, margin: "0 0 18px" }}>{cat[lang]}</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {items.map((c) => {
                  const st = STATUS[c.status];
                  return (
                    <details key={c.id} id={c.id} style={card} open={c.id === "zoho_recruit"}>
                      <summary style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                        <span className="ds-chev" style={{ color: "#6B7A99", transition: "transform .15s", display: "inline-block" }}>▶</span>
                        <span style={{ fontWeight: 800, fontSize: 17 }}>{c.name}</span>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: st.color, border: `1px solid ${st.color}55`, background: `${st.color}14`, padding: "3px 10px", borderRadius: 20 }}>{st[lang]}</span>
                        <span style={{ color: "#8892AA", fontSize: 14, flexBasis: "100%", paddingInlineStart: 26, lineHeight: 1.5 }}>{c.tagline[lang]}</span>
                      </summary>
                      <div style={{ paddingInlineStart: 26, marginTop: 16 }}>
                        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", fontSize: 13, color: "#8892AA", marginBottom: 14 }}>
                          <span><b style={{ color: "#C0CBE0" }}>{t.auth} :</b> {c.auth}</span>
                          <span><b style={{ color: "#C0CBE0" }}>{t.writeback} :</b> {c.writeback ? t.yes : t.no}</span>
                          <span><b style={{ color: "#C0CBE0" }}>{t.requirements} :</b> {c.requirements[lang]}</span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>{t.stepsTitle}</div>
                        <ol style={{ margin: 0, paddingInlineStart: 20, color: "#C0CBE0", fontSize: 14, lineHeight: 1.65 }}>
                          {c.steps[lang].map((s, i) => <li key={i} style={{ marginBottom: 6 }}>{s}</li>)}
                        </ol>
                        {c.docs && <p style={{ margin: "12px 0 0", fontSize: 13 }}><a href={c.docs} target="_blank" rel="noopener noreferrer">{t.docs}</a></p>}
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* API reference */}
        <section id="api-reference" style={{ marginTop: 64 }}>
          <h2 style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.5, margin: "0 0 8px" }}>{t.apiTitle}</h2>
          <p style={{ color: "#8892AA", fontSize: 14, margin: "0 0 18px" }}>{t.apiLead}</p>
          <div style={{ ...card, padding: 0, overflow: "hidden", marginBottom: 18 }}>
            {t.endpoints.map(([m, path, desc], i) => (
              <div key={path + m} style={{ display: "flex", gap: 14, padding: "14px 20px", borderTop: i ? "1px solid #1E2733" : "none", flexWrap: "wrap", alignItems: "baseline" }}>
                <code style={{ color: m === "GET" ? "#60A5FA" : "#22C55E", fontWeight: 800, fontSize: 12, minWidth: 40 }}>{m}</code>
                <code style={{ color: "#F0F4FF", fontSize: 13, minWidth: 150 }} dir="ltr">{path}</code>
                <span style={{ color: "#8892AA", fontSize: 14, flex: 1, minWidth: 220 }}>{desc}</span>
              </div>
            ))}
          </div>
          <pre style={code}>{CURL}</pre>
          <h3 style={{ fontSize: 16, fontWeight: 800, margin: "26px 0 10px" }}>{t.sigTitle}</h3>
          <pre style={code}>{VERIFY}</pre>
        </section>

        {/* Security */}
        <section style={{ marginTop: 56 }}>
          <h2 style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.5, margin: "0 0 16px" }}>{t.securityTitle}</h2>
          <ul style={{ ...card, margin: 0, paddingInlineStart: 40, color: "#C0CBE0", fontSize: 14, lineHeight: 1.8 }}>
            {t.security.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </section>

        {/* Missing */}
        <section style={{ ...card, marginTop: 40, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{t.missing}</div>
            <div style={{ color: "#8892AA", fontSize: 14, marginTop: 4 }}>{t.missingText}</div>
          </div>
          <a href="mailto:contact@getdocswift.com?subject=Connecteur%20DocSwift%20HR" style={{ border: "1px solid #F97316", color: "#F97316", padding: "10px 18px", borderRadius: 10, fontWeight: 700, fontSize: 14, textDecoration: "none" }}>{t.contact}</a>
        </section>
      </div>
    </main>
  );
}
