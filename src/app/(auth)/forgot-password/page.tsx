import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/password-forms";
import { getDict } from "@/lib/i18n";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "নতুন পাসওয়ার্ড নিন", robots: NO_INDEX };

export default async function ForgotPasswordPage() {
  const { t } = await getDict();
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="display text-3xl">{t.auth.forgotTitle}</h1>
      <p className="mt-2 mb-8 text-slate-600">{t.auth.forgotHelp}</p>
      <ForgotPasswordForm t={t.auth} emailLabel={t.email} />
      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          {t.auth.backToLogin}
        </Link>
      </p>
    </div>
  );
}
