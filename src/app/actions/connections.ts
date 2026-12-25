"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { problemText } from "@/lib/connect-text";
import { isSecretKey, lock, supabaseAddress, syncSoon, testConnection, type ConnectionKind } from "@/lib/connections";
import { str } from "@/lib/crm";
import { planError } from "@/lib/plan";
import { createClient, myAdminDb } from "@/lib/supabase/server";

export interface ConnectState {
  error?: string;
}

async function me() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  return user && { id: user.id, db: await myAdminDb() };
}

const KINDS: ConnectionKind[] = ["supabase", "webhook"];

export async function connect(kind: ConnectionKind, _prev: ConnectState, formData: FormData): Promise<ConnectState> {
  const user = await me();
  if (!user || !KINDS.includes(kind)) return { error: problemText("generic") };
  const blocked = await planError("connect");
  if (blocked) return { error: blocked };

  const raw = str(formData, "url", 2000);
  let url: string | null = raw;
  let secret = `cks_${randomBytes(24).toString("base64url")}`;
  if (kind === "supabase") {
    url = supabaseAddress(raw);
    secret = str(formData, "key", 1000);
    if (url && !isSecretKey(secret, url)) return { error: problemText("key") };
  }
  if (!url || !URL.canParse(url)) return { error: problemText("url") };

  const problem = await testConnection({ kind, url, secret });
  if (problem) return { error: problemText(problem) };

  const { error } = await user.db
    .from("connections")
    .upsert({ owner_id: user.id, kind, url, secret: lock(secret), active: true, last_error: "" }, { onConflict: "owner_id,kind" });
  if (error) {
    console.error(error);
    return { error: problemText("generic") };
  }
  // A copy of the data starts complete; a CRM would take old work for new, so that is asked for separately.
  if (kind === "supabase") await user.db.rpc("queue_all", { p_owner: user.id, p_kind: kind });
  syncSoon(user.db, user.id);
  revalidatePath("/settings");
  return {};
}

export async function sendAgain(kind: ConnectionKind) {
  const user = await me();
  if (!user || (await planError("connect"))) return;
  const { error } = await user.db.rpc("queue_all", { p_owner: user.id, p_kind: kind });
  if (error) throw new Error(error.message);
  syncSoon(user.db, user.id);
  revalidatePath("/settings");
}

export async function disconnect(kind: ConnectionKind) {
  const user = await me();
  if (!user) return;
  const { error } = await user.db.from("connections").delete().eq("owner_id", user.id).eq("kind", kind);
  if (error) throw new Error(error.message);
  revalidatePath("/settings");
}
