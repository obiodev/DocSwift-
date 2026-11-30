import { redirect } from "next/navigation";

// The home page is DocSwift HR. The PDF tools, CV builder and Academic stay
// online (linked from the HR footer) but are no longer the front door.
export default async function Home({ params }) {
  const { locale } = await params;
  redirect(locale === "fr" ? "/hr" : `/${locale}/hr`);
}
