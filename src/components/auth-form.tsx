"use client";

import { useActionState } from "react";
import type { AuthState } from "@/app/actions/auth";
import { MIN_PASSWORD } from "@/lib/password";
import { submitWithoutReset } from "@/lib/submit";

interface Labels {
  fullName: string;
  email: string;
  password: string;
  passwordHint: string;
  submit: string;
}

export function AuthForm({
  action,
  labels,
  withName = false,
  next,
}: {
  action: (prev: AuthState, formData: FormData) => Promise<AuthState>;
  labels: Labels;
  withName?: boolean;
  /** Where to go after signing in (e.g. back to an OAuth consent screen). */
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  if (state.message) {
    return (
      <p className="rounded-lg bg-brand-50 p-4 text-brand-800" role="status">
        {state.message}
      </p>
    );
  }

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {withName && (
        <div>
          <label className="label" htmlFor="full_name">
            {labels.fullName}
          </label>
          <input className="input" id="full_name" name="full_name" required autoComplete="name" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">
          {labels.email}
        </label>
        <input
          className="input"
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">
          {labels.password}
        </label>
        <input
          className="input"
          id="password"
          name="password"
          type="password"
          required
          minLength={withName ? MIN_PASSWORD : undefined}
          autoComplete={withName ? "new-password" : "current-password"}
        />
        {withName && <p className="hint">{labels.passwordHint}</p>}
      </div>
      {state.error && (
        <p className="rounded-xl bg-seal-50 px-3 py-2.5 text-sm text-seal-700" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn-primary w-full py-3.5 text-base" disabled={pending}>
        {pending ? "…" : labels.submit}
      </button>
    </form>
  );
}
