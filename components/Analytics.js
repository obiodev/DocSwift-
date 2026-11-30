"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { track } from "@/lib/analytics";

const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

/** Records one pageview per route change. Mounted once in the root layout. */
export default function Analytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || /\/admin(\/|$)/.test(pathname)) return;
    // Remember that this visitor is a recruiter: sign-in and /dashboard then lead to HR
    if (/^\/((en|ar)\/)?hr(\/|$)/.test(pathname)) { try { localStorage.setItem("ds_hr", "1"); } catch {} }
    track("pageview");
  }, [pathname]);

  if (!PLAUSIBLE_DOMAIN) return null;
  return (
    <Script
      defer
      data-domain={PLAUSIBLE_DOMAIN}
      src="https://plausible.io/js/script.js"
      strategy="afterInteractive"
    />
  );
}
