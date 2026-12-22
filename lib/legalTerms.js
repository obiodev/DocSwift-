/**
 * CGU / Terms of service. Legal text kept in French (contract language).
 * Keep in sync with lib/assistantKnowledge.js, lib/hrSubscription.js and
 * app/[locale]/conformite/page.js. Facts only: no promise the product does not keep.
 */
export const LAST_UPDATE = "30 novembre 2026";

export const CONTACT_EMAIL = "support@getdocswift.com";

export const TERMS_SECTIONS = [
  {
    title: "1. Éditeur et objet",
    content: `getdocswift.com est édité par Motoko LLC, société enregistrée aux États-Unis, qui exploite la marque DocSwift.

Le service principal est DocSwift HR, un logiciel en ligne de présélection de CV assistée par intelligence artificielle, destiné aux professionnels du recrutement (cabinets, recruteurs indépendants, entreprises). Le site propose aussi des outils PDF gratuits, un créateur de CV et une offre DocSwift Academic, décrits à l'article 9.

Les présentes Conditions Générales d'Utilisation (CGU) s'appliquent à toute utilisation du site. Toute souscription vaut acceptation des CGU en vigueur à la date de souscription.

Contact : ${CONTACT_EMAIL}`,
  },
  {
    title: "2. Description de DocSwift HR",
    content: `Le client crée un poste (intitulé, fiche de poste et, s'il le souhaite, jusqu'à 10 critères pondérés), puis importe des CV au format PDF (y compris scannés) ou Word (.docx), jusqu'à 100 par analyse et 5 Mo par fichier.

Pour chaque candidat, le service fournit : un score sur 100, une suggestion (Recommandé / À considérer / Non retenu), des points forts et des points de vigilance, une synthèse, et, si des critères sont définis, un verdict par critère justifié par un extrait du CV.

Le service fournit également : l'enregistrement de la décision du recruteur (Retenir / À revoir / Écarter, avec une note), un journal horodaté de ces décisions, un export CSV et un rapport client partageable par lien, anonymisé et révocable.

DocSwift HR est une aide à la décision. Il ne prend aucune décision à la place du recruteur, qui reste seul responsable du choix des candidats (voir article 6).`,
  },
  {
    title: "3. Essai gratuit",
    content: `3.1 Essai sans compte
Tout visiteur peut analyser jusqu'à 5 CV sans créer de compte, dans la limite de 3 essais par jour et par adresse IP. Les CV soumis lors de cet essai ne sont pas conservés.

3.2 Essai de 14 jours
Chaque formule d'abonnement commence par une période d'essai de 14 jours. Un moyen de paiement est demandé à l'inscription ; aucun montant n'est prélevé avant la fin de l'essai. Un email de rappel est envoyé 3 jours avant la fin de l'essai. La résiliation pendant l'essai n'entraîne aucun prélèvement.`,
  },
  {
    title: "4. Formules et prix de DocSwift HR",
    content: `4.1 Formules (prix hors taxes, par mois, sans engagement)
• Solo : 49 € — 300 CV par mois, 1 utilisateur
• Cabinet : 129 € — 1 500 CV par mois, jusqu'à 3 utilisateurs
• Volume : 290 € — 5 000 CV par mois, utilisateurs illimités
Au-delà de 5 000 CV par mois : sur devis.

4.2 Quota
Le quota de CV se renouvelle à chaque échéance mensuelle payée. Les CV non utilisés ne sont pas reportés. Une analyse qui échoue (fichier illisible, indisponibilité du service) ne consomme pas de quota.

4.3 Paiement et facturation
Le paiement est effectué par carte bancaire via Stripe. DocSwift ne stocke aucune donnée bancaire. Une facture est émise à chaque échéance ; le client peut y faire figurer son numéro de TVA intracommunautaire. Les codes promotionnels sont appliqués sur la page de paiement, selon leurs conditions propres.

4.4 Évolution des prix
Toute modification de prix est notifiée aux abonnés au moins 30 jours avant son application. Le client peut résilier avant cette date.`,
  },
  {
    title: "5. Résiliation",
    content: `Le client peut changer de formule ou résilier à tout moment depuis le bouton « Gérer l'abonnement » de son tableau de bord. La résiliation prend effet à la fin de la période mensuelle en cours ; aucun remboursement au prorata n'est dû, sauf défaillance technique avérée de notre part.

DocSwift peut suspendre ou résilier un compte en cas de manquement grave aux présentes CGU (notamment usage illicite ou discriminatoire du service), après notification, sauf urgence.`,
  },
  {
    title: "6. Engagements du client recruteur",
    content: `Le client s'engage à :
• disposer d'une base légale pour traiter les CV qu'il importe et informer les candidats que leur candidature peut faire l'objet d'une présélection assistée par IA ;
• prendre lui-même toute décision concernant un candidat, après examen humain des résultats ; aucun candidat ne doit être écarté sur la seule base du score ;
• ne pas utiliser le service à des fins discriminatoires ni définir de critères fondés sur l'âge, le sexe, l'origine, la nationalité, la situation familiale, la religion, le handicap ou toute autre caractéristique protégée ;
• répondre aux demandes des candidats exerçant leurs droits (accès, rectification, effacement), en supprimant si besoin l'analyse concernée depuis son tableau de bord.`,
  },
  {
    title: "7. Données personnelles des candidats",
    content: `Pour les CV importés dans DocSwift HR, le client est responsable de traitement et DocSwift agit en qualité de sous-traitant au sens de l'article 28 du RGPD. Un accord de sous-traitance (DPA) est disponible sur demande.

• Les fichiers des CV analysés sont stockés de façon privée pour que le client puisse les télécharger, puis effacés 90 jours après leur réception. Ceux importés de Zoho Recruit sont effacés dès la fin de leur analyse.
• Les coordonnées présentes dans le texte (email, téléphone, liens) sont masquées avant l'envoi au modèle d'IA. Exception : un PDF scanné (image) est transmis tel quel au modèle pour pouvoir être lu.
• Les résultats (score, synthèse, verdicts, décisions) restent dans l'espace du client jusqu'à ce qu'il supprime l'analyse.
• DocSwift n'entraîne aucun modèle d'IA avec les CV. Le fournisseur d'IA (Google) peut utiliser les contenus transmis pour améliorer ses produits.
• La liste des sous-traitants, les lieux de traitement et les durées de conservation figurent sur la page Conformité (getdocswift.com/conformite).`,
  },
  {
    title: "8. Données des utilisateurs du site",
    content: `DocSwift collecte : le nom et l'email des titulaires de compte ; les données de facturation gérées par Stripe ; l'email laissé volontairement lors de l'essai gratuit ou de l'inscription à la newsletter ; l'adresse IP, pour limiter les abus des offres gratuites.

Mesure d'audience : DocSwift utilise un outil de mesure interne, sans cookie et sans partage avec des tiers. L'identifiant de visite est une empreinte chiffrée qui change chaque jour et ne permet pas d'identifier une personne.

Cookies : des cookies techniques sont utilisés pour la connexion et la session. Les pages des outils PDF gratuits peuvent afficher de la publicité.

Vous disposez d'un droit d'accès, de rectification, d'effacement, de portabilité et d'opposition, à exercer à ${CONTACT_EMAIL}. Vous pouvez également saisir l'autorité de protection des données de votre pays (en France, la CNIL).`,
  },
  {
    title: "9. Outils PDF, créateur de CV et DocSwift Academic",
    content: `Les outils PDF (conversion, fusion, compression, découpage, images vers PDF) et le créateur de CV sont accessibles gratuitement, dans une limite quotidienne d'utilisation affichée sur le site. Les fichiers sont traités pour l'opération demandée puis supprimés ; ils ne sont pas conservés. Taille maximale : 20 Mo.

L'abonnement DocSwift Academic (Pro) donne un accès étendu à ces outils. Son prix est celui affiché sur la page Academic au moment de la souscription ; il est mensuel, sans engagement, et résiliable à tout moment depuis le portail client.

L'utilisateur reste seul responsable des fichiers qu'il soumet et garantit disposer des droits nécessaires. Les documents créés par l'utilisateur lui appartiennent.`,
  },
  {
    title: "10. Disponibilité et responsabilité",
    content: `DocSwift s'efforce d'assurer la disponibilité du service sans pouvoir la garantir de façon ininterrompue. Le service s'appuie sur des fournisseurs d'IA qui peuvent être temporairement saturés : une analyse interrompue reprend automatiquement, et une analyse en erreur peut être relancée sans consommer de quota.

Les résultats produits par l'IA peuvent comporter des erreurs ou des omissions ; ils doivent être vérifiés par le recruteur avant toute décision.

Sauf faute lourde ou intentionnelle, la responsabilité de DocSwift est limitée au montant payé par le client au cours des 3 derniers mois. DocSwift ne répond pas des dommages indirects.`,
  },
  {
    title: "11. Propriété intellectuelle",
    content: `Le site, le logiciel, les textes et la marque DocSwift sont la propriété de Motoko LLC. Toute reproduction non autorisée est interdite.

Le client reste propriétaire de ses données (fiches de poste, CV importés, résultats, notes) et peut les exporter ou les supprimer à tout moment.`,
  },
  {
    title: "12. Droit applicable et litiges",
    content: `Les présentes CGU sont soumises au droit français. En cas de litige, les parties recherchent d'abord une solution amiable. À défaut, les tribunaux français sont compétents, sous réserve des règles impératives protégeant les consommateurs.

Contact : Motoko LLC (marque DocSwift) — ${CONTACT_EMAIL} — getdocswift.com. Nous répondons sous 5 jours ouvrés.`,
  },
];
