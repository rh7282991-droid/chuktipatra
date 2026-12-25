"use client";

import { useActionState } from "react";
import { requestPasswordReset, setNewPassword, type AuthState } from "@/app/actions/auth";
import { MIN_PASSWORD } from "@/lib/password";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";

function FormError({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="rounded-xl bg-seal-50 px-3 py-2.5 text-sm text-seal-700" role="alert">
      {text}
    </p>
  );
}

export function ForgotPasswordForm({ t, emailLabel }: { t: Dict["auth"]; emailLabel: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});
  if (state.message) {
    return (
      <p className="rounded-lg bg-brand-50 p-4 text-brand-800" role="status">
        {state.message}
      </p>
    );
  }
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">
          {emailLabel}
        </label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" inputMode="email" />
      </div>
      <FormError text={state.error} />
      <button className="btn-primary w-full py-3.5 text-base" disabled={pending}>
        {pending ? "…" : t.sendReset}
      </button>
    </form>
  );
}

export function NewPasswordForm({ t }: { t: Dict["auth"] }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(setNewPassword, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4">
      <div>
        <label className="label" htmlFor="password">
          {t.newPassword}
        </label>
        <input className="input" id="password" name="password" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" />
        <p className="hint">{t.passwordHint}</p>
      </div>
      <div>
        <label className="label" htmlFor="password2">
          {t.repeatPassword}
        </label>
        <input className="input" id="password2" name="password2" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" />
      </div>
      <FormError text={state.error} />
      <button className="btn-primary w-full py-3.5 text-base" disabled={pending}>
        {pending ? "…" : t.savePassword}
      </button>
    </form>
  );
}
