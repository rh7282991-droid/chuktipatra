import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali, Noto_Serif_Bengali, Source_Serif_4 } from "next/font/google";
import { ChromeGate } from "@/components/chrome-gate";
import { ExtensionGuard } from "@/components/extension-guard";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import "./globals.css";

// Interface text (Latin): the workhorse face of most modern business software.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  variable: "--font-bengali",
  display: "swap",
});

// Serif for headings: gives pages the feel of a written document.
const serifBengali = Noto_Serif_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["600", "700"],
  variable: "--font-serif-bn",
  display: "swap",
});

// Book serif for the agreement itself (English text).
const serifDoc = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Chuktipatra — চুক্তিপত্র",
  description: "Contracts and e-signatures for Bangladeshi freelancers",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#006a4e",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getDict();
  const user = await getUser();

  return (
    <html lang={lang} className={`${inter.variable} ${bengali.variable} ${serifBengali.variable} ${serifDoc.variable}`}>
      <head>
        <ExtensionGuard />
      </head>
      {/* Extensions also add their own attributes to <body>; only this element is excused. */}
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-paper font-sans text-ink antialiased [font-feature-settings:'cv11','ss01']"
      >
        <ChromeGate>
          <SiteHeader t={t} signedIn={Boolean(user)} />
        </ChromeGate>
        <main className="flex-1">{children}</main>
        <ChromeGate>
          <SiteFooter t={t} signedIn={Boolean(user)} />
        </ChromeGate>
      </body>
    </html>
  );
}
