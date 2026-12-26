import type { Metadata } from "next";
import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { GoogleSignIn } from "@/components/google-button";
import { getDict } from "@/lib/i18n";
import { publicPage } from "@/lib/seo";

export const metadata: Metadata = publicPage({
  path: "/signup",
  title: "ফ্রি অ্যাকাউন্ট খুলুন | চুক্তিপত্র (Chuktipatra)",
  description: "ফ্রিতে অ্যাকাউন্ট খুলে প্রথম কন্ট্রাক্ট বানান। ক্লায়েন্ট লিংকে ক্লিক করে মোবাইলেই সাইন করবেন, আপনি পাবেন অ্যাডভান্সের ইনভয়েস।",
});

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t } = await getDict();
  const { next } = await searchParams;
  const safe = next?.startsWith("/") && !next.startsWith("//") ? next : undefined;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="display text-3xl">{t.auth.signupTitle}</h1>
      <p className="mt-2 mb-8 text-slate-600">{t.tagline}</p>
      <GoogleSignIn t={t.auth} next={safe} />
      <AuthForm
        action={signUp}
        withName
        next={safe}
        labels={{
          fullName: t.fullName,
          email: t.email,
          password: t.password,
          passwordHint: t.auth.passwordHint,
          submit: t.signup,
        }}
      />
      <p className="mt-8 text-center text-sm text-slate-600">
        {t.auth.haveAccount}{" "}
        <Link href={safe ? `/login?next=${encodeURIComponent(safe)}` : "/login"} className="font-semibold text-brand-700 hover:underline">
          {t.login}
        </Link>
      </p>
    </div>
  );
}
