import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import AssistantWidget from '../../components/AssistantWidget';

const locales = ['fr', 'en', 'ar'];
const BASE_URL = process.env.NEXTAUTH_URL ?? "https://getdocswift.com";

const META = {
  fr: {
    title: "DocSwift HR — Tri de CV par IA pour recruteurs et cabinets",
    description: "DocSwift HR classe vos candidatures par IA selon vos critères, avec un score expliqué pour chaque candidat. Le recruteur garde la décision.",
    locale: "fr_FR",
    canonical: BASE_URL,
  },
  en: {
    title: "DocSwift HR — AI CV screening for recruiters and agencies",
    description: "DocSwift HR ranks your applicants with AI against your own criteria, with an explained score for each candidate. The recruiter keeps the decision.",
    locale: "en_US",
    canonical: `${BASE_URL}/en`,
  },
  ar: {
    title: "DocSwift HR — فرز السير الذاتية بالذكاء الاصطناعي للمجندين",
    description: "يرتب DocSwift HR المترشحين بالذكاء الاصطناعي وفق معاييرك، مع تقييم مُعلَّل لكل مرشح. القرار يبقى للمسؤول عن التوظيف.",
    locale: "ar_SA",
    canonical: `${BASE_URL}/ar`,
  },
};

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const m = META[locale] || META.fr;
  return {
    title: m.title,
    description: m.description,
    alternates: {
      canonical: m.canonical,
      languages: { fr: BASE_URL, en: `${BASE_URL}/en`, ar: `${BASE_URL}/ar` },
    },
    openGraph: {
      title: m.title,
      description: m.description,
      url: m.canonical,
      locale: m.locale,
      siteName: "DocSwift",
      type: "website",
      images: [{ url: `${BASE_URL}/og-image.png`, width: 1200, height: 630, alt: "DocSwift" }],
    },
    twitter: {
      card: "summary_large_image",
      title: m.title,
      description: m.description,
      images: [`${BASE_URL}/og-image.png`],
    },
  };
}

export default async function LocaleLayout({ children, params }) {
  const { locale } = await params;
  if (!locales.includes(locale)) notFound();

  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages}>
      <div dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}
        style={locale === 'ar' ? { fontFamily: "'Noto Sans Arabic', Arial, sans-serif" } : {}}>
        {children}
        {/* Sales & support assistant on every page */}
        <AssistantWidget />
      </div>
    </NextIntlClientProvider>
  );
}
