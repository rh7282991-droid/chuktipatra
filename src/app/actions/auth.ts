"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin";
import { newAccountShard, shardOfEmail } from "@/lib/databases";
import { createClient, currentShard, pickShard } from "@/lib/supabase/server";
import { GOOGLE_FLOW_COOKIE, GOOGLE_LINKING } from "@/lib/google";
import { getDict } from "@/lib/i18n";
import { siteUrl } from "@/lib/signing";
import { adminText } from "@/lib/admin-text";
import { hasPassword, MIN_PASSWORD } from "@/lib/password";

/** Only same-site paths, so a crafted link can't send people elsewhere. */
function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/dashboard";
}

/** The project this email logs in to; the browser's own when nobody has it, so the answer stays the usual one. */
async function loginShard(email: string) {
  const found = await shardOfEmail(email);
  return found && found !== "unknown" ? found : currentShard();
}

export interface AuthState {
  error?: string;
  message?: string;
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const email = String(formData.get("email") ?? "").trim();
  const shard = await loginShard(email);
  const supabase = await createClient(shard);
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: t.auth.invalid };
  await pickShard(shard);

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

/** The admin's login. Anyone else is turned away before this browser is logged in at all. */
export async function adminSignIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const email = String(formData.get("email") ?? "").trim();
  const shard = await loginShard(email);
  const check = createPlainClient(shard.url, shard.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await check.auth.signInWithPassword({ email, password: String(formData.get("password") ?? "") });
  if (error || !data.session) return { error: error?.status === 429 ? t.auth.resetTooMany : t.auth.invalid };
  if (!(await isAdmin(shard, data.user.id))) {
    await check.auth.signOut({ scope: "local" });
    return { error: adminText.login.notAdmin };
  }
  const { access_token, refresh_token } = data.session;
  const { error: sessionError } = await (await createClient(shard)).auth.setSession({ access_token, refresh_token });
  if (sessionError) {
    console.error(sessionError);
    return { error: t.errors.generic };
  }
  await pickShard(shard);
  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!fullName || !email) return { error: t.errors.invalidForm };
  if (password.length < MIN_PASSWORD) {
    return { error: t.auth.passwordHint };
  }

  // Someone who already has an account must not get a second one elsewhere.
  const known = await shardOfEmail(email);
  if (known === "unknown") return { error: t.errors.generic };
  const shard = known ?? (await newAccountShard());
  const supabase = await createClient(shard);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${siteUrl()}/auth/confirm`,
    },
  });
  if (error) return { error: error.message };
  await pickShard(shard);

  // Email confirmation off in Supabase → we already have a session.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect(safeNext(formData.get("next")));
  }
  return { message: t.auth.checkEmail };
}

/** Emails a link for setting a new password. Says the same thing whether or not the account exists. */
export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: t.errors.invalidForm };
  const shard = await loginShard(email);
  const supabase = await createClient(shard);
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/confirm` });
  if (error) {
    console.error(error);
    return { error: error.status === 429 ? t.auth.resetTooMany : t.errors.generic };
  }
  // The emailed link comes back to /auth/confirm, which needs to know the project.
  await pickShard(shard);
  return { message: t.auth.resetSent };
}

/** Saves the new password; the emailed link has already signed the user in. */
export async function setNewPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: t.auth.passwordHint };
  if (password !== String(formData.get("password2") ?? "")) return { error: t.auth.passwordMismatch };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  const { error } = await supabase.auth.updateUser({ password, data: { has_password: true } });
  if (error) {
    console.error(error);
    return { error: t.auth.passwordRejected };
  }
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

/** Starts the trip to Google. The cookie tells /auth/confirm where to continue. */
async function startGoogle(next: string) {
  (await cookies()).set(GOOGLE_FLOW_COOKIE, next, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth",
    maxAge: 600,
  });
  // No query string here: Supabase only accepts return addresses on its allow list.
  return { redirectTo: `${siteUrl()}/auth/confirm`, queryParams: { prompt: "select_account" } };
}

/** Log in or sign up with a Google account. */
export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: await startGoogle(safeNext(formData.get("next"))),
  });
  if (error || !data.url) {
    if (error) console.error(error);
    redirect("/login?link=google");
  }
  redirect(data.url);
}

/** Adds Google as a second way to log in to this account. */
export async function linkGoogle(): Promise<AuthState> {
  const { t } = await getDict();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: await startGoogle(GOOGLE_LINKING),
  });
  if (error || !data?.url) {
    if (error) console.error(error);
    return { error: t.crm.settings.googleFailed };
  }
  redirect(data.url);
}

/** Removes Google again. Only while there is another way to log in. */
export async function unlinkGoogle(): Promise<AuthState> {
  const { t } = await getDict();
  const failed = { error: t.crm.settings.googleFailed };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUserIdentities();
  const google = data?.identities.find((i) => i.provider === "google");
  if (error || !google || data.identities.length < 2) return failed;
  const { error: unlinkError } = await supabase.auth.unlinkIdentity(google);
  if (unlinkError) {
    console.error(unlinkError);
    return failed;
  }
  revalidatePath("/settings");
  return { message: t.crm.settings.googleRemoved };
}

/** Changes the password from Settings, and logs out every other device. */
export async function changePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: t.auth.passwordHint };
  if (password !== String(formData.get("password2") ?? "")) return { error: t.auth.passwordMismatch };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (hasPassword(user)) {
    // Checked on a separate client, so this session's cookies stay as they are.
    const { url, anonKey } = await currentShard();
    const check = createPlainClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await check.auth.signInWithPassword({ email: user.email!, password: String(formData.get("current") ?? "") });
    if (error) return { error: error.status === 429 ? t.auth.resetTooMany : t.crm.settings.wrongPassword };
    await check.auth.signOut({ scope: "local" });
  }

  const { error } = await supabase.auth.updateUser({ password, data: { has_password: true } });
  if (error) {
    console.error(error);
    return { error: t.auth.passwordRejected };
  }
  await supabase.auth.signOut({ scope: "others" });
  revalidatePath("/settings");
  return { message: t.crm.settings.passwordChanged };
}

/** Logs out everywhere, this device included. */
export async function signOutEverywhere() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function signOut() {
  const supabase = await createClient();
  // This device only; the default would log out the phone too.
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/");
}

export async function adminSignOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/admin/login");
}
