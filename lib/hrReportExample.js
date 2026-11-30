/**
 * Public example of a client report (/hr/rapport/exemple).
 * Fictional candidates, same structure as a real report, clearly labelled as an example.
 */
export const EXAMPLE_REPORT = {
  job: {
    title: "Conseiller client bilingue (centre d'appels)",
    share_company: "Exemple — Cabinet fictif",
    shared_at: "2026-11-30T09:00:00Z",
    criteria: [
      { id: "c1", label: "2 ans minimum en relation client par téléphone", weight: 3, must: true },
      { id: "c2", label: "Anglais professionnel (B2 ou plus)", weight: 3, must: true },
      { id: "c3", label: "Maîtrise d'un CRM", weight: 2, must: false },
      { id: "c4", label: "Gestion des réclamations", weight: 2, must: false },
      { id: "c5", label: "Arabe ou espagnol", weight: 1, must: false },
    ],
  },
  rows: [
    {
      id: "ex1", score: 91, status: "recommended", decision: "shortlisted",
      decision_note: "Disponible sous 15 jours. À présenter en priorité.",
      summary: "Profil très adapté : 4 ans en centre d'appels, anglais courant et pratique quotidienne d'un CRM.",
      strengths: ["4 ans de relation client téléphonique", "Anglais C1 attesté (TOEIC 945)", "Pratique de Salesforce au quotidien"],
      weaknesses: ["Pas d'expérience de vente additionnelle mentionnée"],
      criteria_results: [
        { id: "c1", verdict: "met", evidence: "2022-2026 : conseillère clientèle, plateau de 80 positions" },
        { id: "c2", verdict: "met", evidence: "TOEIC 945/990 (2024)" },
        { id: "c3", verdict: "met", evidence: "Outils : Salesforce Service Cloud, Zendesk" },
        { id: "c4", verdict: "met", evidence: "Traitement des réclamations niveau 2" },
        { id: "c5", verdict: "partial", evidence: "Espagnol : notions (A2)" },
      ],
    },
    {
      id: "ex2", score: 82, status: "recommended", decision: "shortlisted",
      decision_note: "",
      summary: "Bon profil bilingue avec 2 ans d'expérience ; usage d'un CRM à confirmer en entretien.",
      strengths: ["2 ans de service client par téléphone", "Anglais B2+ et arabe courant", "Expérience des réclamations"],
      weaknesses: ["CRM utilisé non précisé"],
      criteria_results: [
        { id: "c1", verdict: "met", evidence: "Conseiller service client, 2024-2026" },
        { id: "c2", verdict: "met", evidence: "Anglais : B2+ (certificat Cambridge FCE)" },
        { id: "c3", verdict: "partial", evidence: "« outils de ticketing » sans nom de CRM" },
        { id: "c4", verdict: "met", evidence: "Gestion des litiges et remboursements" },
        { id: "c5", verdict: "met", evidence: "Arabe : langue maternelle" },
      ],
    },
  ],
};
