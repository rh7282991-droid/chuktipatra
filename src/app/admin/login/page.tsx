import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { adminSignIn } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { LogoMark } from "@/components/logo";
import { whoIsAdmin } from "@/lib/admin";
import { getDict } from "@/lib/i18n";
import { adminText } from "@/lib/admin-text";
import { put } from "@/lib/plan-text";

export const metadata: Metadata = { title: adminText.login.title, robots: { index: false } };

/** The admin's own way in. /admin sends everyone here who isn't logged in as an admin. */
export default async function AdminLoginPage() {
  const [{ t }, { user, admin }] = await Promise.all([getDict(), whoIsAdmin()]);
  if (admin) redirect("/admin");
  const a = adminText.login;
  return (
    <div data-own-frame className="grid min-h-screen place-items-center bg-brand-900 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3 text-white">
          <LogoMark size={40} onDark />
          <span className="font-display text-xl font-bold">{t.appName}</span>
          <span className="ml-auto rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{adminText.login.badge}</span>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-lift sm:p-9">
          <h1 className="display text-3xl">{a.title}</h1>
          <p className="mt-2 mb-6 text-slate-600">{a.sub}</p>
          {user && <p className="mb-5 rounded-xl bg-amber-50 px-3 py-2.5 text-sm break-words text-amber-900">{put(a.other, { email: user.email ?? "" })}</p>}
          <AuthForm
            action={adminSignIn}
            labels={{ fullName: t.fullName, email: t.email, password: t.password, passwordHint: t.auth.passwordHint, submit: a.submit }}
          />
          <p className="mt-4 text-center text-sm">
            <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
              {t.auth.forgot}
            </Link>
          </p>
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-medium text-brand-100 hover:text-white hover:underline focus-visible:outline-white">
            {a.userLogin}
          </Link>
        </p>
      </div>
    </div>
  );
}
