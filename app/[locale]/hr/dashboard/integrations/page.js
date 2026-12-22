"use client";
import { useState, useEffect, useCallback } from "react";
import { useSession, signIn } from "next-auth/react";
import { useLocale } from "next-intl";

const COPY = {
  fr: {
    back: "← Tableau de bord", title: "Intégrations", guide: "Guide de connexion de chaque outil ↗",
    subtitle: "Recevez les CV de vos outils et choisissez les annonces à trier.",
    loading: "Chargement…", needSub: "Un abonnement DocSwift HR actif est nécessaire pour connecter un outil.", seePlans: "Voir les offres",
    connectedOk: "Zoho Recruit est connecté. Activez le tri sur vos annonces ci-dessous.",
    errors: { state: "La session de connexion a expiré. Réessayez.", token: "Zoho a refusé la connexion. Réessayez avec un compte administrateur.", denied: "Connexion annulée.", access_denied: "Accès refusé dans Zoho." },
    zohoLead: "Vous choisissez les annonces à trier. Leurs nouveaux candidats sont importés toutes les 10 minutes. Le score revient dans la fiche candidat (champs, tag et note).",
    notConfigured: "Le connecteur Zoho n'est pas encore activé sur ce serveur (ZOHO_CLIENT_ID manquant).",
    connect: "Connecter Zoho Recruit", reconnect: "Reconnecter", disconnect: "Déconnecter", syncNow: "Synchroniser maintenant", syncing: "Synchronisation…",
    confirmDisconnect: "Déconnecter Zoho Recruit ? Le tri automatique s'arrête sur toutes les annonces. Les résultats déjà obtenus sont conservés.",
    status: { connected: "Connecté", error: "Erreur", disconnected: "Déconnecté" },
    lastSync: (d) => `Dernière synchro : ${d}`, never: "jamais",
    autoTitle: "Trier toutes les annonces automatiquement (optionnel)", autoOn: "Activé : chaque nouvelle annonce Zoho ouverte est triée sans action de votre part. Une annonce que vous désactivez reste désactivée.", autoOff: "Désactivé : rien ne démarre seul. Vous choisissez les annonces à trier dans la liste ci-dessous.",
    openings: "Annonces Zoho", noOpenings: "Aucune annonce trouvée dans Zoho Recruit.", refresh: "Actualiser",
    on: "Tri activé", off: "Tri désactivé", enable: "Activer le tri", disable: "Désactiver",
    counts: (cv, done) => `${cv} CV · ${done} analysés`, criteria: (n) => n ? `${n} critère${n > 1 ? "s" : ""}` : "Aucun critère : à définir", editCriteria: "Critères et résultats →",
    fields: "Champs Zoho à remplir (noms d'API)", fieldLabels: { score: "Score", status: "Statut", summary: "Résumé", link: "Lien" }, save: "Enregistrer", saved: "Enregistré ✓",
    fieldsHelp: "Créez ces champs dans Zoho → Configuration → Modules → Candidats. Laissez un champ vide pour ne pas l'écrire.",
    apiTitle: "API et automatisations (Make, Zapier, n8n)", apiLead: "Une clé permet d'envoyer des CV depuis n'importe quel outil et de recevoir le score par webhook signé.",
    keyLabel: "Nom de la clé (ex. Make – Teamtailor)", createKey: "Créer une clé API", noKeys: "Aucune clé pour l'instant.",
    keyOnce: "Copiez ces valeurs maintenant : elles ne s'afficheront plus.", key: "Clé API", secret: "Secret de signature des webhooks", copy: "Copier", copied: "Copié ✓", done: "J'ai copié",
    revoke: "Révoquer", confirmRevoke: "Révoquer cette clé ? Les outils qui l'utilisent cesseront de fonctionner.", lastUsed: (d) => `utilisée le ${d}`, unused: "jamais utilisée",
    jobsTitle: "Vos analyses et leur identifiant pour l'API", jobsLead: "Les CV envoyés par l'API attendent que vous activiez le tri de l'analyse.", noJobs: "Aucune analyse.",
    indeedLead: "Les candidatures Indeed arrivent ici, avec leur CV. Elles attendent que vous activiez le tri de l'annonce.",
    indeedOff: "Réception directe pas encore disponible : Indeed doit d'abord valider DocSwift comme partenaire. En attendant, publiez vos annonces sur Indeed depuis Zoho Recruit : les candidats arrivent dans Zoho, puis dans DocSwift.",
    indeedConnect: "Activer la réception Indeed", indeedUrl: "Adresse de réception, à indiquer dans votre flux d'annonces Indeed (indeed-apply-postUrl)",
    confirmIndeed: "Arrêter la réception des candidatures Indeed ? Les CV déjà reçus sont conservés.", indeedJobs: "Annonces Indeed", noIndeedJobs: "Aucune candidature reçue pour l'instant.",
    waiting: (n) => `${n} en attente`, descPh: "Collez la fiche de poste : elle sert à évaluer les CV.", cancel: "Annuler", errGeneric: "Une erreur est survenue.",
  },
  en: {
    back: "← Dashboard", title: "Integrations", guide: "How to connect each tool ↗",
    subtitle: "Receive the CVs from your tools and choose which jobs to screen.",
    loading: "Loading…", needSub: "An active DocSwift HR subscription is required to connect a tool.", seePlans: "See plans",
    connectedOk: "Zoho Recruit is connected. Turn screening on for your job openings below.",
    errors: { state: "The connection session expired. Try again.", token: "Zoho refused the connection. Try again with an admin account.", denied: "Connection cancelled.", access_denied: "Access denied in Zoho." },
    zohoLead: "You choose the job openings to screen. Their new candidates are imported every 10 minutes. The score goes back to the candidate record (fields, tag and note).",
    notConfigured: "The Zoho connector is not enabled on this server yet (ZOHO_CLIENT_ID missing).",
    connect: "Connect Zoho Recruit", reconnect: "Reconnect", disconnect: "Disconnect", syncNow: "Sync now", syncing: "Syncing…",
    confirmDisconnect: "Disconnect Zoho Recruit? Automatic screening stops on every job opening. Existing results are kept.",
    status: { connected: "Connected", error: "Error", disconnected: "Disconnected" },
    lastSync: (d) => `Last sync: ${d}`, never: "never",
    autoTitle: "Screen every opening automatically (optional)", autoOn: "On: every new open Zoho job opening is screened without any action from you. An opening you turn off stays off.", autoOff: "Off: nothing starts by itself. You choose the openings to screen in the list below.",
    openings: "Zoho job openings", noOpenings: "No job opening found in Zoho Recruit.", refresh: "Refresh",
    on: "Screening on", off: "Screening off", enable: "Turn screening on", disable: "Turn off",
    counts: (cv, done) => `${cv} CVs · ${done} screened`, criteria: (n) => n ? `${n} criteri${n > 1 ? "a" : "on"}` : "No criteria yet", editCriteria: "Criteria and results →",
    fields: "Zoho fields to fill (API names)", fieldLabels: { score: "Score", status: "Status", summary: "Summary", link: "Link" }, save: "Save", saved: "Saved ✓",
    fieldsHelp: "Create these fields in Zoho → Setup → Modules → Candidates. Leave a field empty not to write it.",
    apiTitle: "API and automations (Make, Zapier, n8n)", apiLead: "A key lets you send CVs from any tool and receive the score through a signed webhook.",
    keyLabel: "Key name (e.g. Make – Teamtailor)", createKey: "Create an API key", noKeys: "No key yet.",
    keyOnce: "Copy these values now: they won't be shown again.", key: "API key", secret: "Webhook signing secret", copy: "Copy", copied: "Copied ✓", done: "I copied them",
    revoke: "Revoke", confirmRevoke: "Revoke this key? Tools using it will stop working.", lastUsed: (d) => `used on ${d}`, unused: "never used",
    jobsTitle: "Your jobs and their API ID", jobsLead: "CVs sent through the API wait until you turn screening on for the job.", noJobs: "No job yet.",
    indeedLead: "Indeed applications arrive here with their CV. They wait until you turn screening on for the job.",
    indeedOff: "Direct reception is not available yet: Indeed must first approve DocSwift as a partner. Meanwhile, post your jobs to Indeed from Zoho Recruit: candidates arrive in Zoho, then in DocSwift.",
    indeedConnect: "Turn on Indeed reception", indeedUrl: "Reception address, to set in your Indeed job feed (indeed-apply-postUrl)",
    confirmIndeed: "Stop receiving Indeed applications? The CVs already received are kept.", indeedJobs: "Indeed jobs", noIndeedJobs: "No application received yet.",
    waiting: (n) => `${n} waiting`, descPh: "Paste the job description: CVs are assessed against it.", cancel: "Cancel", errGeneric: "Something went wrong.",
  },
};

const card = { background: "#0D1117", border: "1px solid #1E2733", borderRadius: 16, padding: 22, marginBottom: 20 };
const btn = (primary) => ({
  background: primary ? "linear-gradient(135deg,#F97316,#EA580C)" : "transparent",
  border: primary ? "none" : "1px solid #1E2733", color: primary ? "#fff" : "#C0CBE0",
  padding: "9px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer",
});
const input = { background: "#05070B", border: "1px solid #1E2733", borderRadius: 10, color: "#F0F4FF", padding: "9px 12px", fontSize: 13, outline: "none" };

export default function IntegrationsDashboard() {
  const locale = useLocale();
  const t = COPY[locale] ?? COPY.fr;
  const prefix = locale === "fr" ? "" : `/${locale}`;
  const fmt = (d) => (d ? new Date(d).toLocaleString(locale === "en" ? "en-US" : "fr-FR", { dateStyle: "short", timeStyle: "short" }) : t.never);
  const { status: sessionStatus } = useSession();

  const [state, setState] = useState(null);       // GET /api/integrations
  const [sub, setSub] = useState(null);
  const [openings, setOpenings] = useState(null);
  const [openingsErr, setOpeningsErr] = useState("");
  const [busy, setBusy] = useState("");            // action in progress
  const [banner, setBanner] = useState(null);      // { ok, text }
  const [fields, setFields] = useState(null);
  const [fieldsSaved, setFieldsSaved] = useState(false);
  const [keyLabel, setKeyLabel] = useState("");
  const [newKey, setNewKey] = useState(null);
  const [copied, setCopied] = useState("");
  const [jobs, setJobs] = useState([]);
  const [descFor, setDescFor] = useState(null);    // { id, text }: job description asked before turning on

  useEffect(() => {
    if (sessionStatus === "unauthenticated") signIn(undefined, { callbackUrl: window.location.pathname });
  }, [sessionStatus]);

  const load = useCallback(async () => {
    const [r1, r2, r3] = await Promise.all([fetch("/api/integrations"), fetch("/api/hr/subscription"), fetch("/api/hr/job")]);
    const data = r1.ok ? await r1.json() : { connections: [], api_keys: [], available: {} };
    setState(data);
    setSub(r2.ok ? await r2.json() : null);
    setJobs(r3.ok ? await r3.json() : []);
    const z = data.connections.find((c) => c.provider === "zoho_recruit");
    if (z?.fields) setFields(z.fields);
    return data;
  }, []);

  const loadOpenings = useCallback(async () => {
    setOpeningsErr("");
    const r = await fetch("/api/integrations/zoho/jobs");
    const data = await r.json().catch(() => ({}));
    if (r.ok) setOpenings(data); else { setOpenings([]); setOpeningsErr(data.message || t.errGeneric); }
  }, [t.errGeneric]);

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("connected")) setBanner({ ok: true, text: t.connectedOk });
    if (qs.get("error")) setBanner({ ok: false, text: t.errors[qs.get("error")] ?? t.errGeneric });
    if (qs.get("connected") || qs.get("error")) window.history.replaceState(null, "", window.location.pathname);
    load().then((data) => {
      const z = data.connections.find((c) => c.provider === "zoho_recruit");
      if (z && z.status !== "disconnected") loadOpenings();
    });
  }, [sessionStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  if (sessionStatus !== "authenticated" || !state) {
    return <div style={{ minHeight: "100vh", background: "#07090F", color: "#6B7A99", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{t.loading}</div>;
  }

  const zoho = state.connections.find((c) => c.provider === "zoho_recruit");
  const indeed = state.connections.find((c) => c.provider === "indeed" && c.status !== "disconnected");
  const indeedJobs = jobs.filter((j) => j.source === "indeed");
  const apiJobs = jobs.filter((j) => j.source !== "indeed" && j.source !== "zoho_recruit");
  const zohoOn = zoho && zoho.status !== "disconnected";
  const active = !!sub?.active;

  const act = async (name, fn) => {
    setBusy(name);
    try { await fn(); } catch { setBanner({ ok: false, text: t.errGeneric }); } finally { setBusy(""); }
  };

  const syncNow = () => act("sync", async () => {
    await fetch("/api/integrations/sync", { method: "POST" });
    await load(); await loadOpenings();
  });

  const disconnect = () => {
    if (!confirm(t.confirmDisconnect)) return;
    act("disconnect", async () => {
      await fetch("/api/integrations/zoho", { method: "DELETE" });
      setOpenings(null); await load();
    });
  };

  const toggle = (o, enabled) => act(`job-${o.id}`, async () => {
    const r = await fetch("/api/integrations/zoho/jobs", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ external_id: o.id, enabled, language: locale === "en" ? "en" : locale === "ar" ? "ar" : "fr" }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) setBanner({ ok: false, text: data.message || t.errGeneric });
    await loadOpenings();
  });

  // Jobs fed by Indeed or the API: the recruiter turns screening on
  const setScreening = (job, enabled, description) => act(`job-${job.id}`, async () => {
    const r = await fetch(`/api/hr/${job.id}/screening`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled, description }),
    });
    const data = await r.json().catch(() => ({}));
    if (data.error === "DESCRIPTION_REQUIRED") { setDescFor({ id: job.id, text: "" }); return; }
    if (!r.ok) { setBanner({ ok: false, text: data.message || t.errGeneric }); return; }
    setDescFor(null); await load();
  });

  const connectIndeed = () => act("indeed", async () => {
    const r = await fetch("/api/integrations/indeed", { method: "POST" });
    if (!r.ok) { setBanner({ ok: false, text: t.errGeneric }); return; }
    await load();
  });

  const disconnectIndeed = () => {
    if (!confirm(t.confirmIndeed)) return;
    act("indeed", async () => { await fetch("/api/integrations/indeed", { method: "DELETE" }); await load(); });
  };

  const jobRow = (j, i, withId) => {
    const on = !!j.sync_enabled, waiting = Math.max(j.cv_count - j.analyzed_count, 0);
    return (
      <div key={j.id} style={{ padding: "11px 16px", borderTop: i ? "1px solid #1E2733" : "none", fontSize: 13 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ minWidth: 200, flex: 1 }}>
            <a href={`${prefix}/hr/dashboard?job=${j.id}`} style={{ color: "#F0F4FF", fontWeight: 700, textDecoration: "none" }}>{j.title}</a>
            <div style={{ color: "#6B7A99", fontSize: 12.5, marginTop: 2 }}>
              {t.counts(j.cv_count, j.analyzed_count)}{!on && waiting > 0 && <b style={{ color: "#FCD34D" }}> · {t.waiting(waiting)}</b>}
            </div>
            {withId && (
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}>
                <code dir="ltr" style={{ color: "#8892AA", fontSize: 12 }}>{j.id}</code>
                <button style={{ ...btn(false), padding: "3px 9px", fontSize: 12 }} onClick={() => copy(j.id, j.id)}>{copied === j.id ? t.copied : t.copy}</button>
              </div>
            )}
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, color: on ? "#22C55E" : "#6B7A99" }}>{on ? t.on : t.off}</span>
          {descFor?.id !== j.id && (
            <button style={{ ...btn(!on), padding: "6px 12px" }} disabled={!!busy || (!on && !active)}
              onClick={() => (!on && !j.has_description ? setDescFor({ id: j.id, text: "" }) : setScreening(j, !on))}>
              {busy === `job-${j.id}` ? "…" : on ? t.disable : t.enable}
            </button>
          )}
        </div>
        {descFor?.id === j.id && (
          <div style={{ marginTop: 10 }}>
            <textarea rows={5} maxLength={8000} autoFocus aria-label={t.descPh} placeholder={t.descPh} value={descFor.text} onChange={(e) => setDescFor({ id: j.id, text: e.target.value })}
              style={{ ...input, width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit" }} />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button style={{ ...btn(true), opacity: descFor.text.trim() ? 1 : 0.5 }} disabled={!!busy || !descFor.text.trim()} onClick={() => setScreening(j, true, descFor.text)}>{busy === `job-${j.id}` ? "…" : t.enable}</button>
              <button style={btn(false)} onClick={() => setDescFor(null)}>{t.cancel}</button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const setAuto = (value) => act("auto", async () => {
    const r = await fetch("/api/integrations/zoho", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ auto_enable: value }) });
    if (!r.ok) { setBanner({ ok: false, text: t.errGeneric }); return; }
    await load();
    if (value) { await fetch("/api/integrations/sync", { method: "POST" }); await loadOpenings(); }
  });

  const saveFields = () => act("fields", async () => {
    const r = await fetch("/api/integrations/zoho", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields }) });
    if (r.ok) { setFieldsSaved(true); setTimeout(() => setFieldsSaved(false), 2000); }
    else setBanner({ ok: false, text: t.errGeneric });
  });

  const createKey = () => act("key", async () => {
    const r = await fetch("/api/integrations/api-keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: keyLabel }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { setBanner({ ok: false, text: data.error === "MAX_KEYS" ? "5 max." : t.errGeneric }); return; }
    setNewKey(data); setKeyLabel(""); await load();
  });

  const revoke = (id) => {
    if (!confirm(t.confirmRevoke)) return;
    act(`revoke-${id}`, async () => { await fetch(`/api/integrations/api-keys/${id}`, { method: "DELETE" }); await load(); });
  };

  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 1500); } catch {}
  };

  return (
    <div style={{ minHeight: "100vh", background: "#07090F", color: "#F0F4FF", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "28px 24px 80px" }}>
        <a href={`${prefix}/hr/dashboard`} style={{ color: "#6B7A99", fontSize: 13, textDecoration: "none" }}>{t.back}</a>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", margin: "10px 0 24px" }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 900, letterSpacing: -1, margin: 0 }}>🔌 {t.title}</h1>
            <p style={{ color: "#6B7A99", fontSize: 14, margin: "6px 0 0" }}>{t.subtitle}</p>
          </div>
          <a href={`${prefix}/hr/integrations`} style={{ color: "#F97316", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>{t.guide}</a>
        </div>

        {banner && (
          <div style={{ ...card, padding: "12px 18px", borderColor: banner.ok ? "#22C55E55" : "#EF444455", color: banner.ok ? "#86EFAC" : "#FCA5A5", fontSize: 14 }}>{banner.text}</div>
        )}
        {!active && sub && (
          <div style={{ ...card, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", fontSize: 14, color: "#FCD34D" }}>
            {t.needSub} <a href={`${prefix}/hr/dashboard`} style={btn(true)}>{t.seePlans}</a>
          </div>
        )}

        {/* ── Zoho Recruit ── */}
        <section style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 18, fontWeight: 900 }}>Zoho Recruit</span>
              {zoho && (
                <span style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 10px", borderRadius: 20, color: zoho.status === "connected" ? "#22C55E" : zoho.status === "error" ? "#F87171" : "#6B7A99", border: "1px solid currentColor" }}>
                  {t.status[zoho.status] ?? zoho.status}
                </span>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {zohoOn && <button style={btn(false)} onClick={syncNow} disabled={!!busy}>{busy === "sync" ? t.syncing : t.syncNow}</button>}
              {state.available.zoho_recruit && active && (
                <a href={`/api/integrations/zoho/connect?locale=${locale}`} style={{ ...btn(!zohoOn), textDecoration: "none" }}>{zohoOn ? t.reconnect : t.connect}</a>
              )}
              {zohoOn && <button style={{ ...btn(false), color: "#F87171" }} onClick={disconnect} disabled={!!busy}>{t.disconnect}</button>}
            </div>
          </div>
          <p style={{ color: "#8892AA", fontSize: 14, lineHeight: 1.55, margin: "10px 0 0" }}>{t.zohoLead}</p>
          {!state.available.zoho_recruit && <p style={{ color: "#FCD34D", fontSize: 13, margin: "10px 0 0" }}>{t.notConfigured}</p>}
          {zohoOn && (
            <p style={{ color: "#6B7A99", fontSize: 12.5, margin: "8px 0 0" }}>
              {t.lastSync(fmt(zoho.last_sync_at))}{zoho.host ? ` · ${zoho.host.replace("https://", "")}` : ""}
              {zoho.last_error && <span style={{ color: "#F87171", display: "block", marginTop: 4 }}>⚠ {zoho.last_error}</span>}
            </p>
          )}

          {zohoOn && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, marginTop: 18, padding: "12px 16px", border: "1px solid #1E2733", borderRadius: 12, flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{t.autoTitle}</div>
                  <div style={{ color: "#8892AA", fontSize: 12.5, marginTop: 3, lineHeight: 1.5 }}>{zoho.auto_enable ? t.autoOn : t.autoOff}</div>
                </div>
                <button role="switch" aria-checked={!!zoho.auto_enable} aria-label={t.autoTitle} disabled={!!busy || !active} onClick={() => setAuto(!zoho.auto_enable)}
                  style={{ width: 46, height: 26, borderRadius: 13, border: "none", cursor: "pointer", position: "relative", background: zoho.auto_enable ? "#F97316" : "#2A3441", flexShrink: 0 }}>
                  <span style={{ position: "absolute", top: 3, left: zoho.auto_enable ? 23 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left .15s" }} />
                </button>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "22px 0 10px" }}>
                <h2 style={{ fontSize: 15, fontWeight: 800, margin: 0 }}>{t.openings}</h2>
                <button style={{ ...btn(false), padding: "6px 12px" }} onClick={() => act("openings", loadOpenings)} disabled={!!busy}>{t.refresh}</button>
              </div>
              {openingsErr && <p style={{ color: "#F87171", fontSize: 13 }}>{openingsErr}</p>}
              {openings === null ? <p style={{ color: "#6B7A99", fontSize: 13 }}>{t.loading}</p>
                : !openings.length ? <p style={{ color: "#6B7A99", fontSize: 13 }}>{t.noOpenings}</p>
                : (
                  <div style={{ border: "1px solid #1E2733", borderRadius: 12, overflow: "hidden" }}>
                    {openings.map((o, i) => {
                      const on = !!o.job?.sync_enabled;
                      return (
                        <div key={o.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "12px 16px", borderTop: i ? "1px solid #1E2733" : "none", flexWrap: "wrap" }}>
                          <div style={{ minWidth: 220, flex: 1 }}>
                            <div style={{ fontWeight: 700, fontSize: 14 }}>{o.title}</div>
                            <div style={{ color: "#6B7A99", fontSize: 12.5, marginTop: 2 }}>
                              {[o.status, o.city, o.client].filter(Boolean).join(" · ")}
                              {o.job && <> · {t.counts(o.job.cv_count, o.job.analyzed_count)} · {t.criteria(o.job.criteria_count)}</>}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: on ? "#22C55E" : "#6B7A99" }}>{on ? t.on : t.off}</span>
                            {o.job && <a href={`${prefix}/hr/dashboard?job=${o.job.id}`} style={{ color: "#F97316", fontSize: 12.5, fontWeight: 700, textDecoration: "none" }}>{t.editCriteria}</a>}
                            <button style={{ ...btn(!on), padding: "6px 12px" }} disabled={!!busy || !active} onClick={() => toggle(o, !on)}>
                              {busy === `job-${o.id}` ? "…" : on ? t.disable : t.enable}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

              {fields && (
                <div style={{ marginTop: 22 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 6px" }}>{t.fields}</h2>
                  <p style={{ color: "#6B7A99", fontSize: 12.5, margin: "0 0 10px" }}>{t.fieldsHelp}</p>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
                    {Object.keys(t.fieldLabels).map((k) => (
                      <label key={k} style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "#8892AA" }}>
                        {t.fieldLabels[k]}
                        <input style={{ ...input, width: 170 }} dir="ltr" value={fields[k] ?? ""} onChange={(e) => setFields({ ...fields, [k]: e.target.value })} />
                      </label>
                    ))}
                    <button style={btn(false)} onClick={saveFields} disabled={!!busy}>{fieldsSaved ? t.saved : t.save}</button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* ── Indeed ── */}
        <section style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h2 style={{ fontSize: 18, fontWeight: 900, margin: 0 }}>Indeed</h2>
            {indeed ? <button style={{ ...btn(false), color: "#F87171" }} onClick={disconnectIndeed} disabled={!!busy}>{t.disconnect}</button>
              : state.available.indeed && <button style={btn(true)} onClick={connectIndeed} disabled={!!busy || !active}>{busy === "indeed" ? "…" : t.indeedConnect}</button>}
          </div>
          <p style={{ color: state.available.indeed ? "#8892AA" : "#FCD34D", fontSize: 14, lineHeight: 1.55, margin: "10px 0 0" }}>{state.available.indeed ? t.indeedLead : t.indeedOff}</p>
          {indeed?.post_url && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, color: "#8892AA", marginBottom: 4 }}>{t.indeedUrl}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <code dir="ltr" style={{ ...input, flex: 1, minWidth: 0, overflowX: "auto", whiteSpace: "nowrap" }}>{indeed.post_url}</code>
                <button style={btn(false)} onClick={() => copy(indeed.post_url, "indeed")}>{copied === "indeed" ? t.copied : t.copy}</button>
              </div>
            </div>
          )}
          {(indeed || indeedJobs.length > 0) && (
            <>
              <h3 style={{ fontSize: 14, fontWeight: 800, margin: "20px 0 8px" }}>{t.indeedJobs}</h3>
              {!indeedJobs.length ? <p style={{ color: "#6B7A99", fontSize: 13, margin: 0 }}>{t.noIndeedJobs}</p>
                : <div style={{ border: "1px solid #1E2733", borderRadius: 12, overflow: "hidden" }}>{indeedJobs.map((j, i) => jobRow(j, i, false))}</div>}
            </>
          )}
        </section>

        {/* ── API keys ── */}
        <section style={card}>
          <h2 style={{ fontSize: 18, fontWeight: 900, margin: 0 }}>{t.apiTitle}</h2>
          <p style={{ color: "#8892AA", fontSize: 14, lineHeight: 1.55, margin: "8px 0 16px" }}>{t.apiLead}</p>

          {newKey && (
            <div style={{ border: "1px solid #F9731655", background: "#F973160D", borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <p style={{ color: "#FDBA74", fontSize: 13, fontWeight: 700, margin: "0 0 10px" }}>{t.keyOnce}</p>
              {[["key", t.key, newKey.key], ["secret", t.secret, newKey.signing_secret]].map(([k, label, value]) => (
                <div key={k} style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, color: "#8892AA", marginBottom: 4 }}>{label}</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <code dir="ltr" style={{ ...input, flex: 1, overflowX: "auto", whiteSpace: "nowrap" }}>{value}</code>
                    <button style={btn(false)} onClick={() => copy(value, k)}>{copied === k ? t.copied : t.copy}</button>
                  </div>
                </div>
              ))}
              <button style={btn(true)} onClick={() => setNewKey(null)}>{t.done}</button>
            </div>
          )}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            <input style={{ ...input, flex: 1, minWidth: 220 }} placeholder={t.keyLabel} value={keyLabel} maxLength={60} onChange={(e) => setKeyLabel(e.target.value)} />
            <button style={btn(true)} onClick={createKey} disabled={!!busy || !active}>{busy === "key" ? "…" : t.createKey}</button>
          </div>
          {!state.api_keys.length ? <p style={{ color: "#6B7A99", fontSize: 13, margin: 0 }}>{t.noKeys}</p> : (
            <div style={{ border: "1px solid #1E2733", borderRadius: 12, overflow: "hidden" }}>
              {state.api_keys.map((k, i) => (
                <div key={k.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 16px", borderTop: i ? "1px solid #1E2733" : "none", flexWrap: "wrap" }}>
                  <div style={{ fontSize: 13 }}>
                    <b>{k.label}</b> <code dir="ltr" style={{ color: "#8892AA" }}>{k.prefix}…</code>
                    <span style={{ color: "#6B7A99" }}> · {k.last_used_at ? t.lastUsed(fmt(k.last_used_at)) : t.unused}</span>
                  </div>
                  <button style={{ ...btn(false), padding: "5px 12px", color: "#F87171" }} onClick={() => revoke(k.id)} disabled={!!busy}>{t.revoke}</button>
                </div>
              ))}
            </div>
          )}

          <h3 style={{ fontSize: 14, fontWeight: 800, margin: "22px 0 8px" }}>{t.jobsTitle}</h3>
          <p style={{ color: "#6B7A99", fontSize: 12.5, margin: "0 0 10px" }}>{t.jobsLead}</p>
          {!apiJobs.length ? <p style={{ color: "#6B7A99", fontSize: 13, margin: 0 }}>{t.noJobs}</p>
            : <div style={{ border: "1px solid #1E2733", borderRadius: 12, overflow: "hidden" }}>{apiJobs.slice(0, 50).map((j, i) => jobRow(j, i, true))}</div>}
        </section>
      </div>
    </div>
  );
}
