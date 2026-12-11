import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { getDict } from "@/lib/i18n";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t } = await getDict();
  const { next } = await searchParams;
  const safe = next?.startsWith("/") && !next.startsWith("//") ? next : undefined;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="display text-3xl">{t.auth.loginTitle}</h1>
      <p className="mt-2 mb-8 text-slate-600">{t.tagline}</p>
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
      <p className="mt-8 text-center text-sm text-slate-600">
        {t.auth.noAccount}{" "}
        <Link href={safe ? `/signup?next=${encodeURIComponent(safe)}` : "/signup"} className="font-semibold text-brand-700 hover:underline">
          {t.signup}
        </Link>
      </p>
    </div>
  );
}
