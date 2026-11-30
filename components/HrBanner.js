"use client";
import { useLocale } from "next-intl";

const COPY = {
  fr: { text: "Vous recrutez ? DocSwift HR trie vos CV par IA selon vos critères.", cta: "Essayer gratuitement →" },
  en: { text: "Hiring? DocSwift HR screens your CVs with AI against your own criteria.", cta: "Try it free →" },
  ar: { text: "هل توظّف؟ يفرز DocSwift HR السير الذاتية بالذكاء الاصطناعي وفق معاييرك.", cta: "جرّبه مجانًا ←" },
};

/** Thin strip shown on the secondary products (PDF tools, CV builder, Academic). */
export default function HrBanner() {
  const locale = useLocale();
  const t = COPY[locale] ?? COPY.fr;
  const prefix = locale === "fr" ? "" : `/${locale}`;
  return (
    <a href={`${prefix}/hr`}
      style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "9px 16px",
        background: "linear-gradient(90deg,#7C2D12,#C2410C)", color: "#FFF7ED", fontSize: 13, fontWeight: 600, textDecoration: "none",
        fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", position: "relative", zIndex: 300 }}>
      <span>👥 {t.text}</span>
      <span style={{ fontWeight: 800, textDecoration: "underline" }}>{t.cta}</span>
    </a>
  );
}
