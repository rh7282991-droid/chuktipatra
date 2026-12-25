"use client";

import { useActionState, useState, useTransition } from "react";
import { changePassword, linkGoogle, signOutEverywhere, unlinkGoogle, type AuthState } from "@/app/actions/auth";
import { saveProfile, type CrmState } from "@/app/actions/crm";
import { IconMail } from "@/components/icons";
import { ImageField, toAvatar } from "@/components/settings/image-field";
import { Card, SaveBar } from "@/components/settings/parts";
import type { Dict } from "@/lib/i18n";
import { MIN_PASSWORD } from "@/lib/password";
import { submitWithoutReset } from "@/lib/submit";

export interface LoginInfo {
  email: string;
  hasPassword: boolean;
  /** The Google account's email, or null when not connected. */
  google: string | null;
  /** Google is set up for the whole app. */
  googleAvailable: boolean;
  /** There is another way in, so Google can go. */
  canRemoveGoogle: boolean;
}

export function AccountPanel({
  name,
  avatar,
  login,
  googleResult,
  googleMark,
  t,
  ta,
}: {
  name: string;
  avatar: string | null;
  login: LoginInfo;
  googleResult?: string;
  googleMark: React.ReactNode;
  t: Dict["crm"]["settings"];
  ta: Dict["auth"];
}) {
  return (
    <div className="max-w-3xl space-y-6">
      <ProfileForm name={name} avatar={avatar} t={t} />
      <Card title={t.login} sub={t.loginSub}>
        <div className="divide-y divide-line">
          <PasswordRow login={login} t={t} ta={ta} />
          {(login.googleAvailable || login.google) && <GoogleRow login={login} result={googleResult} mark={googleMark} t={t} />}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{t.everywhere}</p>
              <p className="text-[13px] text-slate-500">{t.everywhereSub}</p>
            </div>
            <form
              action={signOutEverywhere}
              onSubmit={(e) => {
                if (!window.confirm(t.everywhereConfirm)) e.preventDefault();
              }}
            >
              <button className="btn-secondary px-3.5 py-2 text-[13px]">{t.everywhereButton}</button>
            </form>
          </div>
        </div>
      </Card>
    </div>
  );
}

function ProfileForm({ name, avatar, t }: { name: string; avatar: string | null; t: Dict["crm"]["settings"] }) {
  const [value, setValue] = useState({ name, avatar });
  const [sent, setSent] = useState(value);
  const [state, action, pending] = useActionState<CrmState, FormData>(async (prev, data) => {
    const result = await saveProfile(prev, data);
    if (result.ok) setSent(value);
    return result;
  }, {});
  return (
    <form onSubmit={submitWithoutReset(action)}>
      <Card title={t.profile} sub={t.profileSub}>
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <ImageField
            name="avatar"
            label={t.avatar}
            hint={t.avatarHint}
            value={value.avatar}
            onChange={(a) => setValue((p) => ({ ...p, avatar: a }))}
            read={toAvatar}
            round
            empty={(value.name.trim()[0] ?? "?").toUpperCase()}
            text={{ upload: t.uploadAvatar, change: t.change, remove: t.removeAvatar, bad: t.badLogo }}
          />
          <div>
            <label className="label" htmlFor="s-name">
              {t.fullName}
            </label>
            <input
              id="s-name"
              name="full_name"
              required
              value={value.name}
              onChange={(e) => setValue((p) => ({ ...p, name: e.target.value }))}
              maxLength={200}
              autoComplete="name"
              className="input"
            />
          </div>
        </div>
        <SaveBar state={state} dirty={value.name !== sent.name || value.avatar !== sent.avatar} pending={pending} t={t} />
      </Card>
    </form>
  );
}

function PasswordRow({ login, t, ta }: { login: LoginInfo; t: Dict["crm"]["settings"]; ta: Dict["auth"] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AuthState, FormData>(async (prev, data) => {
    const result = await changePassword(prev, data);
    if (result.message) setOpen(false);
    return result;
  }, {});
  return (
    <div className="px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconMail size={18} className="shrink-0 text-slate-500" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{t.emailRow}</p>
            <p className="truncate text-[13px] text-slate-500">{login.email}</p>
            {!login.hasPassword && <p className="text-[13px] text-amber-800">{t.noPassword}</p>}
          </div>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="btn-secondary px-3.5 py-2 text-[13px]">
            {login.hasPassword ? t.changePassword : t.setPassword}
          </button>
        )}
      </div>
      {state.message && !open && (
        <p role="status" className="mt-3 text-[13px] font-medium text-brand-700">
          {state.message}
        </p>
      )}
      {open && (
        <form onSubmit={submitWithoutReset(action)} className="mt-4 max-w-md space-y-4">
          {/* Lets a password manager know which account this is for. */}
          <input type="email" name="username" autoComplete="username" value={login.email} readOnly hidden />
          {login.hasPassword && (
            <div>
              <label className="label" htmlFor="p-current">
                {t.currentPassword}
              </label>
              <input id="p-current" name="current" type="password" required autoComplete="current-password" className="input" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="p-new">
              {ta.newPassword}
            </label>
            <input id="p-new" name="password" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className="input" />
            <p className="hint">{ta.passwordHint}</p>
          </div>
          <div>
            <label className="label" htmlFor="p-again">
              {ta.repeatPassword}
            </label>
            <input id="p-again" name="password2" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className="input" />
          </div>
          {state.error && (
            <p role="alert" className="text-[13px] font-medium text-seal-700">
              {state.error}
            </p>
          )}
          <div className="flex gap-2">
            <button disabled={pending} className="btn-primary px-4 py-2">
              {pending ? t.saving : ta.savePassword}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost px-4 py-2">
              {t.cancel}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function GoogleRow({ login, result, mark, t }: { login: LoginInfo; result?: string; mark: React.ReactNode; t: Dict["crm"]["settings"] }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<AuthState>(result === "ok" ? { message: t.googleDone } : result === "failed" ? { error: t.googleFailed } : {});
  const run = (action: () => Promise<AuthState>) => start(async () => setState((await action()) ?? {}));
  return (
    <div className="px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {mark}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{t.google}</p>
            <p className="truncate text-[13px] text-slate-500">{login.google ? `${t.googleOn} · ${login.google}` : t.googleOff}</p>
          </div>
        </div>
        {!login.google ? (
          <button type="button" disabled={pending} onClick={() => run(linkGoogle)} className="btn-secondary px-3.5 py-2 text-[13px]">
            {t.googleConnect}
          </button>
        ) : login.canRemoveGoogle ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t.googleConfirm)) run(unlinkGoogle);
            }}
            className="rounded-lg px-3 py-2 text-[13px] font-semibold text-seal-700 hover:bg-seal-50"
          >
            {t.googleRemove}
          </button>
        ) : null}
      </div>
      {(state.error || state.message) && !pending && (
        <p role={state.error ? "alert" : "status"} className={`mt-3 text-[13px] font-medium ${state.error ? "text-seal-700" : "text-brand-700"}`}>
          {state.error ?? state.message}
        </p>
      )}
    </div>
  );
}
