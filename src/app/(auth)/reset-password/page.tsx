import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/password-forms";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "নতুন পাসওয়ার্ড দিন", robots: NO_INDEX };

/** Reached from the emailed link, which signs the user in first. */
export default async function ResetPasswordPage() {
  const { t } = await getDict();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="display text-3xl">{t.auth.newPasswordTitle}</h1>
      <p className="mt-2 mb-8 text-slate-600">{user.email}</p>
      <NewPasswordForm t={t.auth} />
    </div>
  );
}
