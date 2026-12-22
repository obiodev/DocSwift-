import { CONTACT_EMAIL } from "@/lib/legalTerms";

const BASE_URL = "https://getdocswift.com";
const UPDATED  = "30 novembre 2026";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const prefix = locale === "fr" ? "" : `/${locale}`;
  return {
    title: "Conformité RGPD et AI Act — DocSwift HR",
    description: "Comment DocSwift HR traite les CV de vos candidats : sous-traitants, durées de conservation, décision humaine (art. 22 RGPD), AI Act, accord de sous-traitance.",
    alternates: { canonical: `${BASE_URL}${prefix}/conformite` },
  };
}

// Facts only. Keep in sync with lib/legalTerms.js and lib/assistantKnowledge.js.
const SUBPROCESSORS = [
  ["Google (API Gemini)", "Analyse des CV par IA (offre API professionnelle : les contenus ne servent pas à entraîner les modèles)", "États-Unis et Union européenne"],
  ["Supabase", "Base de données et stockage temporaire des fichiers CV", "Union européenne (Irlande)"],
  ["Railway", "Hébergement de l’application", "Union européenne (Pays-Bas)"],
  ["Stripe", "Paiement et facturation des abonnements (aucune donnée de candidat)", "États-Unis et Union européenne"],
  ["Resend", "Envoi des emails transactionnels (aucune donnée de candidat)", "Union européenne (Irlande)"],
];

const RETENTION = [
  ["Fichier du CV (PDF, Word)", "Conservé pour être téléchargé depuis le rapport, puis effacé 90 jours après sa réception. Un CV importé de Zoho Recruit est effacé dès que son analyse a réussi : l’original reste dans Zoho. Un CV en attente ou en échec est conservé pour être analysé, jusqu’à la suppression de l’analyse par le client."],
  ["CV de l’essai gratuit sans compte", "Non conservé : analysé puis oublié."],
  ["Résultats (score, synthèse, verdicts par critère)", "Conservés dans l’espace du client jusqu’à ce qu’il supprime l’analyse (bouton « Supprimer »)."],
  ["Décisions du recruteur et journal d’audit", "Conservés avec l’analyse et supprimés avec elle."],
  ["Lien de rapport client", "Actif jusqu’à sa révocation par le client ou la suppression de l’analyse."],
  ["Compte et facturation", "Pendant la durée du compte ; factures conservées selon les obligations comptables."],
  ["Mesure d’audience", "Sans cookie ; identifiant de visite chiffré, renouvelé chaque jour, qui ne permet pas d’identifier une personne."],
];

const S = {
  h2: { fontSize: 20, fontWeight: 800, margin: "40px 0 12px", letterSpacing: -0.3 },
  p:  { color: "#8892AA", fontSize: 15, lineHeight: 1.75, margin: "0 0 12px" },
  li: { color: "#8892AA", fontSize: 15, lineHeight: 1.75, marginBottom: 6 },
  th: { textAlign: "start", padding: "10px 12px", color: "#C0CBE0", fontSize: 13, borderBottom: "1px solid #1E2733" },
  td: { padding: "10px 12px", color: "#8892AA", fontSize: 13, borderBottom: "1px solid #121820", verticalAlign: "top" },
};

export default async function CompliancePage({ params }) {
  const { locale } = await params;
  const prefix = locale === "fr" ? "" : `/${locale}`;

  return (
    <div dir="ltr" lang="fr" style={{ minHeight: "100vh", background: "#07090F", color: "#F0F4FF", fontFamily: "-apple-system,BlinkMacSystemFont,’Segoe UI’,sans-serif" }}>
      <nav style={{ padding: "14px 20px", borderBottom: "1px solid #1E2733", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <a href={`${prefix}/hr`} style={{ color: "#F0F4FF", textDecoration: "none", fontWeight: 900, fontSize: 18 }}>
          👥 Doc<span style={{ color: "#F97316" }}>Swift HR</span>
        </a>
        <a href={`${prefix}/hr/essai-gratuit`} style={{ color: "#FB923C", textDecoration: "none", fontSize: 14, fontWeight: 700 }}>Essai gratuit →</a>
      </nav>

      <main style={{ maxWidth: 820, margin: "0 auto", padding: "48px 16px 80px" }}>
        <div style={{ display: "inline-block", background: "rgba(16,185,129,.08)", border: "1px solid rgba(16,185,129,.2)", color: "#6EE7B7", padding: "4px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700, marginBottom: 14 }}>
          RGPD · AI Act
        </div>
        <h1 style={{ fontSize: "clamp(28px,4vw,42px)", fontWeight: 900, letterSpacing: -1, margin: "0 0 12px" }}>
          Conformité : ce que DocSwift HR fait des CV de vos candidats
        </h1>
        <p style={S.p}>Mise à jour : {UPDATED}. Cette page décrit le fonctionnement réel du service, pour vous aider à remplir votre registre des traitements et à répondre à vos candidats.</p>

        <h2 style={S.h2}>1. Qui est responsable de quoi</h2>
        <p style={S.p}>
          Pour les CV que vous importez, <strong style={{ color: "#F0F4FF" }}>vous êtes responsable de traitement</strong> et DocSwift (Motoko LLC) agit en qualité de <strong style={{ color: "#F0F4FF" }}>sous-traitant</strong> au sens de l’article 28 du RGPD : nous traitons les CV uniquement pour produire l’analyse que vous demandez.
        </p>
        <p style={S.p}>
          <strong style={{ color: "#F0F4FF" }}>Accord de sous-traitance (DPA)</strong> : disponible sur demande à <a href={`mailto:${CONTACT_EMAIL}?subject=Demande%20de%20DPA%20DocSwift%20HR`} style={{ color: "#FB923C" }}>{CONTACT_EMAIL}</a>. Il reprend les clauses de l’article 28 (instructions, confidentialité, sécurité, sous-traitants, assistance, suppression en fin de contrat).
        </p>

        <h2 style={S.h2}>2. Décision humaine (article 22 du RGPD)</h2>
        <ul style={{ paddingInlineStart: 20 }}>
          <li style={S.li}>L’IA propose un score et une suggestion ; elle ne rejette ni ne retient aucun candidat.</li>
          <li style={S.li}>Le recruteur enregistre lui-même sa décision (Retenir, À revoir, Écarter), avec une note s’il le souhaite.</li>
          <li style={S.li}>Chaque décision est horodatée dans un journal d’audit, avec la suggestion de l’IA qu’elle confirme ou contredit.</li>
          <li style={S.li}>Chaque score s’explique : avec des critères définis, chaque verdict (Oui / Partiel / Non) est justifié par un extrait du CV, et le score est calculé à partir de ces verdicts selon vos pondérations.</li>
        </ul>

        <h2 style={S.h2}>3. Non-discrimination</h2>
        <ul style={{ paddingInlineStart: 20 }}>
          <li style={S.li}>Le modèle a pour consigne de n’évaluer que les compétences, l’expérience, la formation et les langues au regard du poste.</li>
          <li style={S.li}>Il ne doit jamais tenir compte de l’âge, du genre, de l’origine, de la nationalité, de la situation familiale, de la photo, de l’adresse, de la religion ni du handicap, ni les mentionner.</li>
          <li style={S.li}>Les coordonnées (email, téléphone, liens) sont masquées avant l’envoi au modèle. Exception : un PDF scanné est transmis tel quel pour pouvoir être lu.</li>
          <li style={S.li}>Les critères suggérés par l’IA excluent toute caractéristique protégée. Vous restez responsable des critères que vous saisissez.</li>
          <li style={S.li}>Un texte caché dans un CV pour manipuler l’IA est ignoré et signalé comme point de vigilance.</li>
        </ul>

        <h2 style={S.h2}>4. AI Act (règlement européen sur l’IA)</h2>
        <p style={S.p}>
          Les systèmes d’IA utilisés pour trier ou évaluer des candidatures figurent parmi les usages classés « à haut risque » par l’AI Act (annexe III). DocSwift HR est conçu en conséquence : contrôle humain systématique, résultats explicables critère par critère, journalisation des décisions, information claire sur ce que fait l’outil et sur ses limites.
        </p>
        <p style={S.p}>
          En tant qu’utilisateur (« déployeur »), vous devez notamment informer les candidats qu’une IA intervient dans la présélection et confier la supervision à une personne compétente. DocSwift HR ne fait l’objet d’aucune certification à ce jour ; nous ne prétendons pas le contraire.
        </p>

        <h2 style={S.h2}>5. Sous-traitants</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={S.th}>Prestataire</th><th style={S.th}>Rôle</th><th style={S.th}>Lieu de traitement</th></tr></thead>
            <tbody>
              {SUBPROCESSORS.map(([n, r, l]) => (
                <tr key={n}><td style={{ ...S.td, color: "#C0CBE0", fontWeight: 600 }}>{n}</td><td style={S.td}>{r}</td><td style={S.td}>{l}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ ...S.p, marginTop: 12 }}>
          Les transferts hors de l’Union européenne sont encadrés par les clauses contractuelles types de la Commission européenne ou le cadre de protection des données UE–États-Unis, selon le prestataire. Les CV ne sont pas utilisés pour entraîner des modèles d’IA.
        </p>

        <h2 style={S.h2}>6. Durées de conservation</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={S.th}>Donnée</th><th style={S.th}>Durée</th></tr></thead>
            <tbody>
              {RETENTION.map(([d, r]) => (
                <tr key={d}><td style={{ ...S.td, color: "#C0CBE0", fontWeight: 600, minWidth: 180 }}>{d}</td><td style={S.td}>{r}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 style={S.h2}>7. Sécurité</h2>
        <ul style={{ paddingInlineStart: 20 }}>
          <li style={S.li}>Connexions chiffrées (HTTPS) ; fichiers stockés dans un espace privé, inaccessible publiquement.</li>
          <li style={S.li}>Chaque client n’accède qu’à ses propres analyses ; la base de données refuse tout accès direct depuis le navigateur.</li>
          <li style={S.li}>Le rapport client partagé est anonymisé (ni nom de fichier ni coordonnées) et révocable à tout moment.</li>
        </ul>

        <h2 style={S.h2}>8. Droits des candidats</h2>
        <p style={S.p}>
          Un candidat exerce ses droits auprès du recruteur (responsable de traitement). Pour effacer ses données, il suffit de supprimer l’analyse concernée depuis le tableau de bord. Nous assistons nos clients pour toute demande à <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "#FB923C" }}>{CONTACT_EMAIL}</a>.
        </p>

        <div style={{ marginTop: 40, padding: 20, background: "#0D1117", border: "1px solid #1E2733", borderRadius: 14 }}>
          <p style={{ ...S.p, margin: 0 }}>
            Voir aussi les <a href={`${prefix}/terms`} style={{ color: "#FB923C" }}>Conditions générales d’utilisation</a>. Une question de conformité ou un questionnaire fournisseur à remplir : <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "#FB923C" }}>{CONTACT_EMAIL}</a>.
          </p>
        </div>
      </main>
    </div>
  );
}
