"use client";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from 'next-intl';
import LanguageSwitcher from '../../../components/LanguageSwitcher';

import { LAST_UPDATE, TERMS_SECTIONS as sections, CONTACT_EMAIL } from "@/lib/legalTerms";

export default function TermsPage() {
  const router = useRouter();
  const t = useTranslations('terms');
  const locale = useLocale();
  const summaryItems = t.raw('summary.items');

  return (
    <div style={{ minHeight:"100vh", background:"#07090F", color:"#F0F4FF", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>

      {/* Nav */}
      <nav style={{ position:"sticky",top:0,zIndex:100,padding:"14px 40px",display:"flex",alignItems:"center",justifyContent:"space-between",background:"rgba(7,9,15,.95)",backdropFilter:"blur(20px)",borderBottom:"1px solid #1E2733" }}>
        <div style={{ fontWeight:900,fontSize:20,letterSpacing:-1,cursor:"pointer" }} onClick={()=>router.push(locale === 'fr' ? '/hr' : `/${locale}/hr`)}>
          <bdi dir="ltr">Doc<span style={{ color:"#3B82F6" }}>Swift</span></bdi>
        </div>
        <div style={{ display:"flex",alignItems:"center",gap:12 }}>
          <LanguageSwitcher />
          <button onClick={()=>router.back()} style={{ background:"none",border:"1px solid #1E2733",color:"#8892AA",padding:"7px 14px",borderRadius:8,fontSize:13,cursor:"pointer" }}>
            {t('back')}
          </button>
        </div>
      </nav>

      <div style={{ maxWidth:760,margin:"0 auto",padding:"60px 24px 100px" }}>

        {/* Header */}
        <div style={{ marginBottom:48 }}>
          <div style={{ display:"inline-block",background:"rgba(59,130,246,.08)",border:"1px solid rgba(59,130,246,.15)",color:"#93C5FD",padding:"4px 14px",borderRadius:20,fontSize:12,fontWeight:700,letterSpacing:1,textTransform:"uppercase",marginBottom:16 }}>
            {t('legalBadge')}
          </div>
          <h1 style={{ fontSize:"clamp(28px,4vw,44px)",fontWeight:900,letterSpacing:-1.5,marginBottom:12 }}>
            {t('title')}
          </h1>
          <p style={{ color:"#6B7A99",fontSize:15,lineHeight:1.6,marginBottom:8 }}>
            {t('intro')}
          </p>
          <div style={{ display:"flex",gap:16,flexWrap:"wrap" }}>
            <span style={{ color:"#4B5563",fontSize:13 }}>{t('lastUpdate', { date: LAST_UPDATE })}</span>
            <span style={{ color:"#4B5563",fontSize:13 }}>·</span>
            <span style={{ color:"#4B5563",fontSize:13 }}>{t('applicableSince', { date: LAST_UPDATE })}</span>
          </div>
        </div>

        {/* Summary box */}
        <div style={{ background:"rgba(16,185,129,.06)",border:"1px solid rgba(16,185,129,.15)",borderRadius:16,padding:"20px 24px",marginBottom:48 }}>
          <div style={{ fontWeight:700,fontSize:14,color:"#10B981",marginBottom:10 }}>{t('summary.title')}</div>
          <ul style={{ listStyle:"none",padding:0,margin:0,display:"flex",flexDirection:"column",gap:8 }}>
            {(Array.isArray(summaryItems) ? summaryItems : []).map((item, i) => (
              <li key={i} style={{ display:"flex",alignItems:"flex-start",gap:10,fontSize:14,color:"#8892AA",lineHeight:1.6 }}>
                <span style={{ color:"#10B981",flexShrink:0,marginTop:1 }}>✓</span>{item}
              </li>
            ))}
          </ul>
        </div>

        {/* Sections */}
        <div style={{ display:"flex",flexDirection:"column",gap:0 }}>
          {sections.map((section, i) => (
            <div key={i} style={{ borderTop:"1px solid #1E2733",padding:"32px 0" }}>
              <h2 style={{ fontSize:18,fontWeight:800,letterSpacing:-0.3,marginBottom:16,color:"#F0F4FF" }}>
                {section.title}
              </h2>
              <div style={{ color:"#8892AA",fontSize:14,lineHeight:1.85,whiteSpace:"pre-line" }}>
                {section.content}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div style={{ borderTop:"1px solid #1E2733",paddingTop:32,marginTop:16,textAlign:"center" }}>
          <p style={{ color:"#4B5563",fontSize:13,marginBottom:16 }}>
            {t('footer.question')}
          </p>
          <a href={`mailto:${CONTACT_EMAIL}`}
            style={{ background:"#3B82F6",color:"#fff",padding:"11px 24px",borderRadius:10,fontSize:14,fontWeight:600,textDecoration:"none",display:"inline-block" }}>
            {t('footer.contact')}
          </a>
        </div>
      </div>
    </div>
  );
}
