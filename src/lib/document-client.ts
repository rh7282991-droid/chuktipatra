import type { SupabaseClient } from "@supabase/supabase-js";
import { blockedBy, getAccess } from "@/lib/plan";
import { planText } from "@/lib/plan-text";

/**
 * The client a new document is for: the owner's own one with this email (or,
 * without an email, this name), else a new one. `error` when the package has
 * no room for another client. A null id: it could not be saved, and the
 * document goes on without the link.
 */
export async function documentClient(
  db: SupabaseClient,
  ownerId: string,
  client: { name: string; email: string },
): Promise<{ id: string | null; error?: undefined } | { error: string }> {
  const email = client.email.trim();
  const name = client.name.trim();
  const { data: existing } = await db
    .from("clients")
    .select("id")
    .eq("owner_id", ownerId)
    .ilike(email ? "email" : "name", (email || name).replace(/[%_\\]/g, "\\$&"))
    .limit(1)
    .maybeSingle();
  if (existing) return { id: existing.id };

  if (blockedBy(await getAccess(db, ownerId), "client") === "clients") return { error: `${planText.blocked.clients.title}। ${planText.blocked.clients.text}` };
  const { data, error } = await db.from("clients").insert({ owner_id: ownerId, name, email }).select("id").single();
  if (error) console.error(error);
  return { id: data?.id ?? null };
}
