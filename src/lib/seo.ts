import type { Metadata } from "next";
import { bn } from "@/lib/i18n";

/** What search engines and link previews are told about the site. */

/** The one address search engines should list, whichever address the page was opened on. */
export const SITE = "https://www.chuktipatra.online";

/** Google Search Console: the code of the "HTML tag" method. It is public; anyone can read it in the page. */
const GOOGLE_CODE = "";

/** The code itself, also when the whole <meta …> tag was pasted. */
export function googleCode(): string | undefined {
  const given = process.env.GOOGLE_SITE_VERIFICATION?.trim() || GOOGLE_CODE;
  return (/content=["']([^"']+)/.exec(given)?.[1] ?? given) || undefined;
}

const IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: `${bn.landing.titleTop} ${bn.landing.titleBottom}` };

/** A page anyone may find through a search. */
export function publicPage({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: bn.appName, locale: "bn_BD", url: path, title, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [IMAGE.url] },
  };
}

export const NO_INDEX = { index: false, follow: false } as const;

/** A document sent to a client: its preview in WhatsApp or email names the document, never our advertising. */
export function sharedPage(title: string, description: string): Metadata {
  return {
    title: { absolute: title },
    description,
    robots: NO_INDEX,
    openGraph: { type: "website", title, description },
    twitter: { card: "summary", title, description },
  };
}

/** Prices and description in the form search engines read. */
export function siteData(description: string, plans: { name: string; price: number }[]): string {
  const org = { "@type": "Organization", "@id": `${SITE}/#org`, name: "Chuktipatra", alternateName: bn.appName, url: SITE, logo: `${SITE}/apple-icon.png` };
  const graph = [
    org,
    {
      "@type": "WebSite",
      "@id": `${SITE}/#site`,
      name: "Chuktipatra",
      alternateName: bn.appName,
      url: SITE,
      inLanguage: "bn",
      publisher: { "@id": org["@id"] },
    },
    {
      "@type": "SoftwareApplication",
      name: "Chuktipatra",
      alternateName: bn.appName,
      url: SITE,
      description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "bn",
      publisher: { "@id": org["@id"] },
      offers: plans.map((p) => ({ "@type": "Offer", name: p.name, price: String(p.price), priceCurrency: "BDT", url: `${SITE}/#pricing` })),
    },
  ];
  // Plan names are typed in by the admin: "<" must not be able to close the script tag.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}
