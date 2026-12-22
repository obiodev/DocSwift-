import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SessionProviderWrapper from "./SessionProviderWrapper";
import Analytics from "../components/Analytics";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const BASE_URL = process.env.NEXTAUTH_URL ?? "https://getdocswift.com";

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: "DocSwift HR — Tri de CV par IA pour recruteurs et cabinets",
    template: "%s | DocSwift",
  },
  description: "DocSwift HR classe vos candidatures par IA selon vos critères, avec un score expliqué critère par critère. Le recruteur garde la décision. Pour cabinets de recrutement, recruteurs indépendants et PME.",
  keywords: [
    // FR — PDF tools
    "outils PDF gratuits", "convertir PDF en Word", "compresser PDF", "fusionner PDF", "diviser PDF",
    "PDF en ligne", "convertisseur PDF", "PDF vers Word", "protéger PDF",
    // FR — CV
    "créer CV PDF", "CV gratuit en ligne", "modèle CV", "générateur de CV", "CV professionnel",
    // FR — HR
    "analyse CV IA", "tri CV automatique", "recrutement IA", "scoring CV", "matching candidats",
    "logiciel RH PME", "ATS IA", "parsing CV",
    // EN — PDF tools
    "free PDF tools", "convert PDF to Word", "compress PDF", "merge PDF", "split PDF",
    "online PDF converter", "PDF to Word", 
    // EN — CV
    "free resume builder", "create PDF resume", "resume template", "CV generator",
    // EN — HR
    "AI resume analysis", "automatic CV screening", "AI recruitment", "resume scoring",
    // AR
    "أدوات PDF مجانية", "تحويل PDF إلى Word", "إنشاء سيرة ذاتية", "تحليل السيرة الذاتية بالذكاء الاصطناعي",
  ],
  authors: [{ name: "DocSwift", url: BASE_URL }],
  creator: "DocSwift",
  publisher: "DocSwift",
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: "DocSwift HR — Tri de CV par IA pour recruteurs et cabinets",
    description: "Classez vos candidatures selon vos critères, avec un score justifié pour chaque candidat. Essai gratuit sans compte.",
    siteName: "DocSwift",
    url: BASE_URL,
    type: "website",
    locale: "fr_FR",
    alternateLocale: ["en_US", "ar_SA"],
    images: [
      {
        url: `${BASE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "DocSwift HR — Tri de CV par IA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DocSwift HR — Tri de CV par IA pour recruteurs",
    description: "Classez vos candidatures selon vos critères, avec un score justifié pour chaque candidat.",
    images: [`${BASE_URL}/og-image.png`],
    creator: "@docswift",
  },
  alternates: {
    canonical: BASE_URL,
    languages: {
      "fr": BASE_URL,
      "en": `${BASE_URL}/en`,
      "ar": `${BASE_URL}/ar`,
    },
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION && {
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  }),
  category: "technology",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      "name": "DocSwift",
      "url": BASE_URL,
      "logo": {
        "@type": "ImageObject",
        "url": `${BASE_URL}/logo.png`,
        "width": 200,
        "height": 60,
      },
      "description": "Éditeur de DocSwift HR, logiciel de tri de CV par IA pour recruteurs et cabinets de recrutement.",
      "sameAs": [],
    },
    {
      "@type": "WebSite",
      "@id": `${BASE_URL}/#website`,
      "url": BASE_URL,
      "name": "DocSwift",
      "description": "Tri de CV par IA pour recruteurs, et outils PDF gratuits",
      "publisher": { "@id": `${BASE_URL}/#organization` },
      "inLanguage": ["fr-FR", "en-US", "ar-SA"],
      "potentialAction": {
        "@type": "SearchAction",
        "target": { "@type": "EntryPoint", "urlTemplate": `${BASE_URL}/tools?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${BASE_URL}/#software`,
      "name": "DocSwift HR",
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web",
      "url": `${BASE_URL}/hr`,
      "description": "Tri de CV par IA pour recruteurs et cabinets : critères pondérés, score expliqué, décision humaine.",
      "offers": [
        { "@type": "Offer", "name": "Solo",    "price": "49",  "priceCurrency": "EUR" },
        { "@type": "Offer", "name": "Cabinet", "price": "129", "priceCurrency": "EUR" },
        { "@type": "Offer", "name": "Volume",  "price": "290", "priceCurrency": "EUR" },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${BASE_URL}/#faq`,
      "mainEntity": [
        {
          "@type": "Question",
          "name": "Combien de CVs peut-on analyser simultanément ?",
          "acceptedAnswer": { "@type": "Answer", "text": "Jusqu'à 100 CVs par analyse, dans la limite du quota mensuel de votre plan DocSwift HR." },
        },
        {
          "@type": "Question",
          "name": "Les données de mes candidats sont-elles sécurisées ?",
          "acceptedAnswer": { "@type": "Answer", "text": "Le fichier du CV reste téléchargeable depuis le rapport pendant 90 jours, puis il est effacé. Vous pouvez supprimer une analyse et ses fichiers à tout moment." },
        },
        {
          "@type": "Question",
          "name": "Y a-t-il une période d'essai gratuite ?",
          "acceptedAnswer": { "@type": "Answer", "text": "Oui : 5 CVs analysés gratuitement sans compte, puis 14 jours d'essai sur les plans DocSwift HR, sans débit avant la fin de l'essai." },
        },
      ],
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body style={{ minHeight: "100vh", background: "#07090F", color: "#F0F4FF", margin: 0 }}>
        <SessionProviderWrapper>
          {children}
        </SessionProviderWrapper>
        <Analytics />
      </body>
    </html>
  );
}
