/**
 * Catalogue of connectors shown on /hr/integrations.
 * status: "available" (native, in the product) · "via_api" (works today through
 * the DocSwift API + Make/Zapier/n8n) · "soon" (native connector planned) ·
 * "no_api" (the platform has no public applicant API: use e-mail or an ATS).
 * Text: fr + en (ar falls back to fr).
 */

export const CATEGORIES = [
  { id: "native",     fr: "Connecteurs natifs",            en: "Native connectors" },
  { id: "ats",        fr: "Logiciels de recrutement (ATS)", en: "Applicant tracking systems (ATS)" },
  { id: "inbox",      fr: "E-mail et fichiers",            en: "E-mail and files" },
  { id: "automation", fr: "Automatisation (sans code)",    en: "No-code automation" },
  { id: "jobboards",  fr: "Job boards et réseaux",         en: "Job boards and networks" },
];

export const STATUS = {
  available: { fr: "Disponible",        en: "Available",        color: "#22C55E" },
  via_api:   { fr: "Via l'API",         en: "Via the API",      color: "#60A5FA" },
  soon:      { fr: "Bientôt",           en: "Coming soon",      color: "#F59E0B" },
  no_api:    { fr: "Pas d'API publique", en: "No public API",   color: "#6B7A99" },
};

// Steps shared by every ATS reached through the API + an automation tool
const viaApiSteps = (name, trigger, fileField, keyWhere) => ({
  fr: [
    `Dans ${name} : ${keyWhere}.`,
    "Dans DocSwift HR → Intégrations → « Créer une clé API ». Copiez la clé et le secret de signature (affichés une seule fois).",
    `Dans Make, Zapier ou n8n : déclencheur « ${trigger} » (${name}).`,
    `Action HTTP : POST https://getdocswift.com/api/v1/jobs/{id}/cvs avec l'en-tête Authorization: Bearer <clé>, le fichier (${fileField}), external_id = l'identifiant de la candidature et, si vous voulez le résultat dans ${name}, callback_url = l'URL d'un second scénario.`,
    `Le second scénario reçoit le score signé et met à jour la candidature dans ${name} (champ, tag ou note).`,
  ],
  en: [
    `In ${name}: ${keyWhere}.`,
    "In DocSwift HR → Integrations → “Create an API key”. Copy the key and the signing secret (shown once).",
    `In Make, Zapier or n8n: trigger “${trigger}” (${name}).`,
    `HTTP action: POST https://getdocswift.com/api/v1/jobs/{id}/cvs with header Authorization: Bearer <key>, the file (${fileField}), external_id = the application ID and, to get the result back in ${name}, callback_url = the URL of a second scenario.`,
    `The second scenario receives the signed score and updates the application in ${name} (field, tag or note).`,
  ],
});

export const CONNECTORS = [
  // ── Native ─────────────────────────────────────────────────────────────
  {
    id: "zoho_recruit", name: "Zoho Recruit", category: "native", status: "available",
    auth: "OAuth 2.0", writeback: true, docs: "https://www.zoho.com/recruit/developer-guide/apiv2/",
    tagline: {
      fr: "Chaque candidature reçue sur Zoho est lue (y compris les CV scannés) et notée ; le score revient dans la fiche candidat.",
      en: "Every application received in Zoho is read (scanned CVs included) and scored; the score goes back to the candidate record.",
    },
    requirements: {
      fr: "Toutes les éditions Zoho Recruit (API incluse). Un administrateur Zoho pour créer les champs.",
      en: "Every Zoho Recruit edition (API included). A Zoho admin to create the fields.",
    },
    steps: {
      fr: [
        "Dans Zoho Recruit → Configuration → Personnalisation → Modules → Candidats, créez 4 champs : « DocSwift Score » (nombre), « DocSwift Statut » (ligne de texte), « DocSwift Resume » (ligne de texte, 255) et « DocSwift Lien » (URL). Zoho génère les noms d'API DocSwift_Score, DocSwift_Statut, DocSwift_Resume et DocSwift_Lien.",
        "Dans DocSwift HR → Intégrations, cliquez sur « Connecter Zoho Recruit » et acceptez l'accès avec un compte administrateur Zoho. Les comptes zoho.com, zoho.eu, zoho.in et les autres centres de données sont pris en charge.",
        "Rien ne démarre seul : choisissez les annonces à trier et cliquez sur « Activer le tri ». L'IA propose des critères, que vous pouvez ajuster. Une option permet aussi de trier d'office toutes les nouvelles annonces.",
        "Toutes les 10 minutes, DocSwift récupère les nouveaux candidats associés à l'annonce et leur CV (PDF, Word ou scanné), puis lance l'analyse.",
        "Le résultat arrive dans Zoho : les 4 champs, un tag « DocSwift Recommandé / À considérer / Non retenu » et une note détaillée. Créez une vue filtrée « DocSwift Score ≥ 75 » pour envoyer vos tests à ces profils.",
        "DocSwift ne change jamais le statut d'un candidat dans Zoho : c'est le recruteur qui décide.",
      ],
      en: [
        "In Zoho Recruit → Setup → Customization → Modules → Candidates, create 4 fields: “DocSwift Score” (number), “DocSwift Statut” (single line), “DocSwift Resume” (single line, 255) and “DocSwift Lien” (URL). Zoho generates the API names DocSwift_Score, DocSwift_Statut, DocSwift_Resume and DocSwift_Lien.",
        "In DocSwift HR → Integrations, click “Connect Zoho Recruit” and grant access with a Zoho admin account. zoho.com, zoho.eu, zoho.in and the other data centers are supported.",
        "Nothing starts by itself: choose the job openings to screen and click “Turn screening on”. The AI suggests criteria, which you can adjust. An option also lets you screen every new opening automatically.",
        "Every 10 minutes, DocSwift fetches the new candidates associated with the opening and their CV (PDF, Word or scanned), then runs the screening.",
        "The result lands in Zoho: the 4 fields, a “DocSwift Recommandé / À considérer / Non retenu” tag and a detailed note. Create a filtered view “DocSwift Score ≥ 75” to send your tests to those profiles.",
        "DocSwift never changes a candidate's status in Zoho: the recruiter decides.",
      ],
    },
  },
  {
    id: "api", name: "API DocSwift HR", category: "native", status: "available",
    auth: "Clé API (Bearer)", writeback: true,
    tagline: {
      fr: "Envoyez des CV depuis n'importe quel outil et recevez le score par webhook signé.",
      en: "Send CVs from any tool and get the score back through a signed webhook.",
    },
    requirements: { fr: "Un abonnement DocSwift HR actif.", en: "An active DocSwift HR subscription." },
    steps: {
      fr: [
        "DocSwift HR → Intégrations → « Créer une clé API ». La clé (dsk_live_…) et le secret de signature (whsec_…) ne s'affichent qu'une fois.",
        "Créez l'analyse : POST /api/v1/jobs avec { title, description, criteria?, external_id? }. Avec external_id, l'appel peut être relancé sans créer de doublon.",
        "Envoyez chaque CV : POST /api/v1/jobs/{id}/cvs, en multipart (champ file) ou en JSON (file_url ou file_base64 + filename). Ajoutez external_id (pour éviter les doublons) et callback_url (pour recevoir le résultat). Les CV sont analysés dès que vous avez activé le tri de l'analyse dans DocSwift HR → Intégrations ; avant cela, ils attendent.",
        "Le résultat est envoyé en POST à callback_url (événement cv.analyzed). Vérifiez l'en-tête X-DocSwift-Signature : sha256 = HMAC-SHA256(secret, timestamp + \".\" + corps), avec timestamp = X-DocSwift-Timestamp.",
        "Sans callback, interrogez GET /api/v1/cvs/{id} jusqu'à ce que status ne soit plus pending.",
      ],
      en: [
        "DocSwift HR → Integrations → “Create an API key”. The key (dsk_live_…) and the signing secret (whsec_…) are shown once.",
        "Create the job: POST /api/v1/jobs with { title, description, criteria?, external_id? }. With external_id, the call can be retried without creating a duplicate.",
        "Send each CV: POST /api/v1/jobs/{id}/cvs, as multipart (field file) or JSON (file_url or file_base64 + filename). Add external_id (to avoid duplicates) and callback_url (to receive the result). CVs are screened once you have turned screening on for the job in DocSwift HR → Integrations; until then, they wait.",
        "The result is POSTed to callback_url (event cv.analyzed). Check the X-DocSwift-Signature header: sha256 = HMAC-SHA256(secret, timestamp + \".\" + body), with timestamp = X-DocSwift-Timestamp.",
        "Without a callback, poll GET /api/v1/cvs/{id} until status is no longer pending.",
      ],
    },
  },

  // ── ATS ────────────────────────────────────────────────────────────────
  {
    id: "odoo", name: "Odoo Recrutement", category: "ats", status: "soon", auth: "Clé API (JSON-RPC)", writeback: true,
    docs: "https://www.odoo.com/documentation/latest/developer/reference/external_api.html",
    tagline: { fr: "Très répandu au Maroc et en Afrique francophone. Candidatures (hr.applicant) et CV en pièce jointe.", en: "Widespread in Morocco and French-speaking Africa. Applicants (hr.applicant) with CV attachments." },
    requirements: { fr: "Odoo.sh ou auto-hébergé : OK. Odoo Online : l'API externe demande l'offre Custom.", en: "Odoo.sh or self-hosted: OK. Odoo Online: the external API requires the Custom plan." },
    steps: {
      fr: ["Odoo → Préférences de l'utilisateur → Sécurité du compte → « Nouvelle clé API ».", "En attendant le connecteur natif : déclencheur « Nouvelle candidature » dans Make ou n8n (module Odoo), puis l'action HTTP de l'API DocSwift.", "Le résultat peut revenir en étiquette, en étoiles de priorité et en message dans le fil de la candidature."],
      en: ["Odoo → User preferences → Account security → “New API key”.", "Until the native connector: “New applicant” trigger in Make or n8n (Odoo module), then the DocSwift API HTTP action.", "The result can come back as a tag, priority stars and a message in the applicant's chatter."],
    },
  },
  {
    id: "manatal", name: "Manatal", category: "ats", status: "via_api", auth: "Jeton API", writeback: true,
    docs: "https://developers.manatal.com/",
    tagline: { fr: "ATS populaire en Afrique et en Asie, utilisé par beaucoup de cabinets.", en: "Popular ATS in Africa and Asia, used by many agencies." },
    requirements: { fr: "Accès à l'Open API Manatal (selon l'offre).", en: "Access to the Manatal Open API (depends on plan)." },
    steps: viaApiSteps("Manatal", "Nouvelle candidature / nouveau match", "le CV du candidat", "Paramètres → Intégrations → Open API, générez un jeton"),
  },
  {
    id: "recruitee", name: "Recruitee", category: "ats", status: "soon", auth: "Jeton API + webhooks", writeback: true,
    docs: "https://docs.recruitee.com/reference",
    tagline: { fr: "API complète et webhooks à chaque nouvelle candidature.", en: "Full API and webhooks on every new application." },
    requirements: { fr: "Toutes les offres Recruitee.", en: "Every Recruitee plan." },
    steps: viaApiSteps("Recruitee", "New candidate", "cv_url du candidat", "Paramètres → Apps et plugins → Jetons d'API personnels, créez un jeton"),
  },
  {
    id: "teamtailor", name: "Teamtailor", category: "ats", status: "soon", auth: "Clé API + webhooks", writeback: true,
    docs: "https://docs.teamtailor.com/",
    tagline: { fr: "Très utilisé en France et en Europe.", en: "Widely used in France and Europe." },
    requirements: { fr: "Clé API administrateur.", en: "Admin API key." },
    steps: viaApiSteps("Teamtailor", "New job application", "le resume du candidat", "Paramètres → Intégrations → Clés API, créez une clé avec les droits lecture et écriture"),
  },
  {
    id: "workable", name: "Workable", category: "ats", status: "soon", auth: "Jeton d'accès + webhooks", writeback: true,
    docs: "https://workable.readme.io/reference",
    tagline: { fr: "Candidats, CV (resume_url) et abonnements webhook par l'API.", en: "Candidates, CVs (resume_url) and webhook subscriptions through the API." },
    requirements: { fr: "Compte administrateur Workable.", en: "Workable admin account." },
    steps: viaApiSteps("Workable", "New candidate", "resume_url", "Paramètres → Intégrations → Apps → Jeton d'accès API, générez un jeton"),
  },
  {
    id: "welcome_kit", name: "Welcome to the Jungle (Welcome Kit)", category: "ats", status: "via_api", auth: "Clé API (sur demande)", writeback: false,
    tagline: { fr: "ATS de Welcome to the Jungle, très présent en France.", en: "Welcome to the Jungle's ATS, very common in France." },
    requirements: { fr: "Clé API fournie par Welcome to the Jungle sur demande.", en: "API key provided by Welcome to the Jungle on request." },
    steps: viaApiSteps("Welcome Kit", "Nouvelle candidature", "la pièce jointe CV", "demandez une clé API à votre interlocuteur Welcome to the Jungle"),
  },
  {
    id: "flatchr", name: "Flatchr", category: "ats", status: "via_api", auth: "Clé API", writeback: false,
    tagline: { fr: "ATS français pour PME et cabinets.", en: "French ATS for SMEs and agencies." },
    requirements: { fr: "Clé API Flatchr.", en: "Flatchr API key." },
    steps: viaApiSteps("Flatchr", "Nouveau candidat", "le CV", "Paramètres → API, copiez votre clé"),
  },
  {
    id: "taleez", name: "Taleez", category: "ats", status: "via_api", auth: "Clé API", writeback: false,
    tagline: { fr: "ATS français, API publique documentée.", en: "French ATS with a documented public API." },
    requirements: { fr: "Clé API Taleez.", en: "Taleez API key." },
    steps: viaApiSteps("Taleez", "Nouvelle candidature", "le CV", "Paramètres → API, générez une clé"),
  },
  {
    id: "greenhouse", name: "Greenhouse", category: "ats", status: "via_api", auth: "Clé Harvest API + webhooks", writeback: true,
    docs: "https://developers.greenhouse.io/harvest.html",
    tagline: { fr: "Standard des grands comptes et multinationales.", en: "Standard for large and multinational companies." },
    requirements: { fr: "Accès Dev Center (administrateur).", en: "Dev Center access (admin)." },
    steps: viaApiSteps("Greenhouse", "Candidate has submitted an application", "l'attachment de type resume", "Configure → Dev Center → API Credential Management, créez une clé Harvest"),
  },
  {
    id: "lever", name: "Lever", category: "ats", status: "via_api", auth: "Clé API ou OAuth + webhooks", writeback: true,
    docs: "https://hire.lever.co/developer/documentation",
    tagline: { fr: "Opportunités, CV et webhooks à chaque candidature.", en: "Opportunities, resumes and webhooks on every application." },
    requirements: { fr: "Administrateur Lever.", en: "Lever admin." },
    steps: viaApiSteps("Lever", "New application", "le resume de l'opportunité", "Settings → Integrations and API → API Credentials, générez une clé"),
  },
  {
    id: "smartrecruiters", name: "SmartRecruiters", category: "ats", status: "via_api", auth: "Clé API + webhooks", writeback: true,
    docs: "https://developers.smartrecruiters.com/",
    tagline: { fr: "Grandes entreprises et groupes.", en: "Large companies and groups." },
    requirements: { fr: "Administrateur SmartRecruiters.", en: "SmartRecruiters admin." },
    steps: viaApiSteps("SmartRecruiters", "New application", "le CV du candidat", "Settings → Admin → API Credentials, créez une clé"),
  },
  {
    id: "bamboohr", name: "BambooHR", category: "ats", status: "via_api", auth: "Clé API", writeback: false,
    tagline: { fr: "SIRH avec module recrutement (PME).", en: "HRIS with an applicant tracking module (SMB)." },
    requirements: { fr: "Clé API d'un utilisateur ayant accès au recrutement.", en: "API key of a user with hiring access." },
    steps: viaApiSteps("BambooHR", "New applicant", "le resume", "menu de votre profil → API Keys, ajoutez une clé"),
  },
  {
    id: "personio", name: "Personio", category: "ats", status: "via_api", auth: "Identifiants API Recrutement", writeback: false,
    tagline: { fr: "SIRH européen avec module recrutement.", en: "European HRIS with a recruiting module." },
    requirements: { fr: "Identifiants API (administrateur).", en: "API credentials (admin)." },
    steps: viaApiSteps("Personio", "New application", "le document CV", "Paramètres → Intégrations → Identifiants API, créez des identifiants"),
  },

  // ── E-mail and files ───────────────────────────────────────────────────
  {
    id: "email_forward", name: "Adresse e-mail de réception", category: "inbox", status: "soon", auth: "Adresse dédiée", writeback: false,
    tagline: { fr: "Une adresse unique par annonce : chaque CV reçu en pièce jointe est trié. Idéal pour Rekrute, Emploi.ma ou LinkedIn, qui envoient les candidatures par e-mail.", en: "One address per job: every CV received as an attachment is screened. Ideal for job boards that send applications by e-mail." },
    requirements: { fr: "Aucun : il suffit de créer une règle de transfert dans votre messagerie.", en: "None: a forwarding rule in your mailbox is enough." },
    steps: {
      fr: ["DocSwift génère une adresse du type annonce-xxxx@in.getdocswift.com pour chaque analyse.", "Dans Gmail ou Outlook, créez une règle qui transfère vers cette adresse les e-mails de candidature (expéditeur Rekrute, LinkedIn, objet « Candidature »…).", "Chaque pièce jointe PDF ou Word est ajoutée à l'analyse et notée automatiquement."],
      en: ["DocSwift generates an address like job-xxxx@in.getdocswift.com for each job.", "In Gmail or Outlook, create a rule that forwards application e-mails to that address (sender, subject…).", "Every PDF or Word attachment is added to the job and scored automatically."],
    },
  },
  {
    id: "gmail_outlook", name: "Gmail / Outlook (boîte partagée)", category: "inbox", status: "via_api", auth: "OAuth (via Make, Zapier ou n8n)", writeback: false,
    tagline: { fr: "Trie les CV reçus dans une boîte recrutement@ existante.", en: "Screens the CVs received in an existing jobs@ mailbox." },
    requirements: { fr: "Un outil d'automatisation connecté à la boîte.", en: "An automation tool connected to the mailbox." },
    steps: viaApiSteps("Gmail / Outlook", "Nouvel e-mail avec pièce jointe", "la pièce jointe", "aucune clé côté messagerie : connectez la boîte dans Make, Zapier ou n8n"),
  },
  {
    id: "drive", name: "Google Drive / OneDrive / Dropbox", category: "inbox", status: "via_api", auth: "OAuth (via Make, Zapier ou n8n)", writeback: false,
    tagline: { fr: "Déposez des CV dans un dossier : ils sont triés automatiquement.", en: "Drop CVs into a folder: they are screened automatically." },
    requirements: { fr: "Un outil d'automatisation connecté au stockage.", en: "An automation tool connected to the storage." },
    steps: viaApiSteps("Drive", "Nouveau fichier dans un dossier", "le fichier", "aucune clé côté stockage : connectez le dossier dans Make, Zapier ou n8n"),
  },
  {
    id: "forms", name: "Google Forms / Typeform / Tally", category: "inbox", status: "via_api", auth: "Webhook", writeback: false,
    tagline: { fr: "Votre propre formulaire de candidature, trié dès l'envoi.", en: "Your own application form, screened on submit." },
    requirements: { fr: "Un formulaire avec un champ de dépôt de fichier.", en: "A form with a file upload field." },
    steps: viaApiSteps("le formulaire", "Nouvelle réponse", "l'URL du fichier déposé (file_url)", "aucune clé : utilisez le déclencheur « nouvelle réponse » de l'outil d'automatisation"),
  },

  // ── Automation ─────────────────────────────────────────────────────────
  {
    id: "make", name: "Make", category: "automation", status: "via_api", auth: "Module HTTP + clé API", writeback: true,
    tagline: { fr: "Relie DocSwift à plus de 2 000 applications sans coder.", en: "Connects DocSwift to 2,000+ apps without code." },
    requirements: { fr: "Un compte Make (l'offre gratuite suffit pour tester).", en: "A Make account (the free plan is enough to test)." },
    steps: {
      fr: ["Scénario 1 : déclencheur de votre outil (nouvelle candidature), puis module HTTP « Make a request » : POST https://getdocswift.com/api/v1/jobs/{id}/cvs, en-tête Authorization: Bearer <clé>, corps multipart avec le champ file.", "Scénario 2 : déclencheur « Webhooks → Custom webhook ». Copiez son URL dans callback_url au scénario 1.", "Dans le scénario 2, mettez à jour l'outil d'origine avec score, status et summary."],
      en: ["Scenario 1: trigger from your tool (new application), then HTTP module “Make a request”: POST https://getdocswift.com/api/v1/jobs/{id}/cvs, header Authorization: Bearer <key>, multipart body with field file.", "Scenario 2: trigger “Webhooks → Custom webhook”. Paste its URL as callback_url in scenario 1.", "In scenario 2, update the source tool with score, status and summary."],
    },
  },
  {
    id: "zapier", name: "Zapier", category: "automation", status: "via_api", auth: "Webhooks by Zapier + clé API", writeback: true,
    tagline: { fr: "La même chose avec Zapier (offre payante pour les webhooks).", en: "The same with Zapier (paid plan needed for webhooks)." },
    requirements: { fr: "Offre Zapier avec « Webhooks by Zapier ».", en: "Zapier plan with “Webhooks by Zapier”." },
    steps: {
      fr: ["Zap 1 : déclencheur de votre outil, puis action « Webhooks by Zapier → POST » vers /api/v1/jobs/{id}/cvs, avec file_url, external_id, callback_url et l'en-tête Authorization.", "Zap 2 : déclencheur « Webhooks by Zapier → Catch Hook ». Son URL sert de callback_url.", "Zap 2 met à jour la candidature dans l'outil d'origine."],
      en: ["Zap 1: trigger from your tool, then “Webhooks by Zapier → POST” to /api/v1/jobs/{id}/cvs with file_url, external_id, callback_url and the Authorization header.", "Zap 2: “Webhooks by Zapier → Catch Hook” trigger. Its URL is the callback_url.", "Zap 2 updates the application in the source tool."],
    },
  },
  {
    id: "n8n", name: "n8n", category: "automation", status: "via_api", auth: "Nœud HTTP Request + clé API", writeback: true,
    tagline: { fr: "Open source et auto-hébergeable : les données restent sur votre serveur jusqu'à l'envoi.", en: "Open source and self-hostable: data stays on your server until it is sent." },
    requirements: { fr: "Une instance n8n (cloud ou auto-hébergée).", en: "An n8n instance (cloud or self-hosted)." },
    steps: {
      fr: ["Nœud déclencheur de votre outil, puis « HTTP Request » : POST /api/v1/jobs/{id}/cvs, Body Content Type = Form-Data, champ file de type binaire, en-tête Authorization: Bearer <clé>.", "Deuxième workflow avec un nœud « Webhook » (POST). Son URL de production sert de callback_url.", "Vérifiez la signature avec un nœud « Crypto » (HMAC SHA256) avant de mettre à jour l'outil d'origine."],
      en: ["Trigger node from your tool, then “HTTP Request”: POST /api/v1/jobs/{id}/cvs, Body Content Type = Form-Data, binary file field, header Authorization: Bearer <key>.", "Second workflow with a “Webhook” node (POST). Its production URL is the callback_url.", "Check the signature with a “Crypto” node (HMAC SHA256) before updating the source tool."],
    },
  },

  // ── Job boards ─────────────────────────────────────────────────────────
  {
    id: "linkedin", name: "LinkedIn (candidatures simplifiées)", category: "jobboards", status: "no_api", auth: "—", writeback: false,
    tagline: { fr: "LinkedIn réserve l'accès aux candidatures à ses ATS partenaires.", en: "LinkedIn restricts applicant access to its partner ATSs." },
    requirements: { fr: "Passer par votre ATS (Zoho, Teamtailor…) ou par les e-mails de candidature.", en: "Go through your ATS or the application e-mails." },
    steps: {
      fr: ["Option 1 : publiez l'offre depuis votre ATS. Les candidatures y arrivent et passent par le connecteur de l'ATS.", "Option 2 : activez les e-mails de candidature dans LinkedIn et transférez-les vers l'adresse de réception DocSwift (ou Gmail + Make)."],
      en: ["Option 1: post the job from your ATS. Applications arrive there and go through the ATS connector.", "Option 2: turn on application e-mails in LinkedIn and forward them to the DocSwift inbox address (or Gmail + Make)."],
    },
  },
  {
    id: "indeed", name: "Indeed (Indeed Apply)", category: "jobboards", status: "soon", auth: "Signature HMAC", writeback: false,
    tagline: { fr: "Chaque candidature Indeed arrive dans DocSwift avec son CV. Vous choisissez les annonces à trier.", en: "Every Indeed application arrives in DocSwift with its CV. You choose which jobs to screen." },
    requirements: { fr: "La validation de DocSwift comme partenaire par Indeed. En attendant, passez par Zoho Recruit, qui publie sur Indeed.", en: "Indeed must approve DocSwift as a partner. Meanwhile, go through Zoho Recruit, which posts to Indeed." },
    docs: "https://docs.indeed.com/indeed-apply/",
    steps: {
      fr: ["Dès maintenant : publiez vos annonces sur Indeed depuis Zoho Recruit. Les candidats arrivent dans Zoho, puis dans DocSwift quand vous activez le tri de l'annonce.", "Réception directe, après validation par Indeed : DocSwift HR → Intégrations → « Activer la réception Indeed », puis indiquez l'adresse affichée dans votre flux d'annonces (indeed-apply-postUrl).", "À la première candidature, l'annonce apparaît dans DocSwift. Collez la fiche de poste et cliquez sur « Activer le tri ». Avant cela, les CV attendent."],
      en: ["Today: post your jobs to Indeed from Zoho Recruit. Candidates arrive in Zoho, then in DocSwift once you turn screening on for the opening.", "Direct reception, after Indeed's approval: DocSwift HR → Integrations → “Turn on Indeed reception”, then set the address shown in your job feed (indeed-apply-postUrl).", "With the first application, the job appears in DocSwift. Paste the job description and click “Turn screening on”. Until then, CVs wait."],
    },
  },
  {
    id: "rekrute", name: "Rekrute / Emploi.ma", category: "jobboards", status: "no_api", auth: "—", writeback: false,
    tagline: { fr: "Pas d'API publique de candidatures : on passe par les e-mails ou par l'ATS qui multidiffuse.", en: "No public applicant API: go through e-mails or the ATS that multiposts." },
    requirements: { fr: "Recevoir les candidatures par e-mail, ou multidiffuser depuis un ATS.", en: "Receive applications by e-mail, or multipost from an ATS." },
    steps: {
      fr: ["Si l'offre est diffusée depuis votre ATS : rien à faire, le connecteur de l'ATS s'en charge.", "Sinon : transférez les e-mails de candidature vers l'adresse de réception DocSwift, ou utilisez Gmail/Outlook + Make."],
      en: ["If the job is posted from your ATS: nothing to do, the ATS connector handles it.", "Otherwise: forward application e-mails to the DocSwift inbox address, or use Gmail/Outlook + Make."],
    },
  },
];
