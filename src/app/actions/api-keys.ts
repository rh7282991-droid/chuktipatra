"use server";

import { revalidatePath } from "next/cache";
import { newApiKey } from "@/lib/api-keys";
import { getDict } from "@/lib/i18n";
import { planError } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";

export interface ApiKeyState {
  error?: string;
  /** The new key, shown to the user once. */
  key?: string;
}

const MAX_KEYS = 10;

export async function createApiKey(_prev: ApiKeyState, formData: FormData): Promise<ApiKeyState> {
  const { t } = await getDict();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.errors.generic };
  const blocked = await planError("claude");
  if (blocked) return { error: blocked };

  const name = String(formData.get("name") ?? "").trim().slice(0, 80) || "Claude";
  const { count } = await supabase.from("api_keys").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_KEYS) return { error: t.mcp.tooMany };

  const { key, prefix, hash } = newApiKey();
  const { error } = await supabase.from("api_keys").insert({ owner_id: user.id, name, prefix, key_hash: hash });
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  revalidatePath("/settings");
  return { key };
}

/** True when the key is gone. */
export async function deleteApiKey(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.from("api_keys").delete().eq("id", id);
  if (error) console.error(error);
  revalidatePath("/settings");
  return !error;
}

/** Disconnects an app that connected through OAuth (its tokens stop working at once). */
export async function disconnectApp(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.from("oauth_tokens").delete().eq("id", id);
  if (error) console.error(error);
  revalidatePath("/settings");
  return !error;
}