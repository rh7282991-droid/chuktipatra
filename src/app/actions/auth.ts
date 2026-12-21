"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDict } from "@/lib/i18n";
import { siteUrl } from "@/lib/signing";

/** Only same-site paths, so a crafted link can't send people elsewhere. */
function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/dashboard";
}

export interface AuthState {
  error?: string;
  message?: string;
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: t.auth.invalid };

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!fullName || !email || password.length < 6) {
    return { error: t.errors.invalidForm };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${siteUrl()}/auth/confirm`,
    },
  });
  if (error) return { error: error.message };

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
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/confirm` });
  if (error) {
    console.error(error);
    return { error: error.status === 429 ? t.auth.resetTooMany : t.errors.generic };
  }
  return { message: t.auth.resetSent };
}

/** Saves the new password; the emailed link has already signed the user in. */
export async function setNewPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getDict();
  const password = String(formData.get("password") ?? "");
  if (password.length < 6) return { error: t.auth.passwordHint };
  if (password !== String(formData.get("password2") ?? "")) return { error: t.auth.passwordMismatch };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error(error);
    return { error: t.auth.passwordRejected };
  }
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
