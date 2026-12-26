import type { Metadata } from "next";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { GoogleSignIn } from "@/components/google-button";
import { getDict } from "@/lib/i18n";
import { publicPage } from "@/lib/seo";

export const metadata: Metadata = publicPage({
  path: "/login",
  title: "লগইন | চুক্তিপত্র (Chuktipatra)",
  description: "আপনার চুক্তিপত্র অ্যাকাউন্টে লগইন করুন। ক্লায়েন্ট, প্রপোজাল, কন্ট্রাক্ট আর ইনভয়েস সব এক জায়গায়।",
});

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  const { t } = await getDict();
  const { next, link } = await searchParams;
  const safe = next?.startsWith("/") && !next.startsWith("//") ? next : undefined;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="display text-3xl">{t.auth.loginTitle}</h1>
      <p className="mt-2 mb-8 text-slate-600">{t.tagline}</p>
      {(link === "bad" || link === "google") && (
        <p role="alert" className="mb-5 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          {link === "google" ? t.auth.googleFailed : t.auth.badLink}
        </p>
      )}
      <GoogleSignIn t={t.auth} next={safe} />
      <AuthForm
        action={signIn}
        next={safe}
        labels={{
          fullName: t.fullName,
          email: t.email,
          password: t.password,
          passwordHint: t.auth.passwordHint,
          submit: t.login,
        }}
      />
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
          {t.auth.forgot}
        </Link>
      </p>
      <p className="mt-8 text-center text-sm text-slate-600">
        {t.auth.noAccount}{" "}
        <Link href={safe ? `/signup?next=${encodeURIComponent(safe)}` : "/signup"} className="font-semibold text-brand-700 hover:underline">
          {t.signup}
        </Link>
      </p>
    </div>
  );
}
