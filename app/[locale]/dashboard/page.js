"use client";
import { useRouter } from "next/navigation";
import { useLocale }  from "next-intl";
import { useEffect }  from "react";

// Recruiters (HR subscription, or who browsed DocSwift HR) go to the HR dashboard;
// everyone else keeps the PDF dashboard.
export default function DashboardHome() {
  const router = useRouter();
  const locale = useLocale();
  const prefix = locale === "fr" ? "" : `/${locale}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let hr = false;
      try { hr = localStorage.getItem("ds_hr") === "1"; } catch {}
      if (!hr) {
        try {
          const r = await fetch("/api/hr/subscription");
          const sub = r.ok ? await r.json() : null;
          hr = !!sub?.plan;
        } catch {}
      }
      if (!cancelled) router.replace(hr ? `${prefix}/hr/dashboard` : `${prefix}/dashboard/pdf`);
    })();
    return () => { cancelled = true; };
  }, [router, prefix]);

  return (
    <div style={{ minHeight:"60vh",display:"flex",alignItems:"center",justifyContent:"center",color:"#6B7A99",fontSize:14 }}>
      Redirection…
    </div>
  );
}
