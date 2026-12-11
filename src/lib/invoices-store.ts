import type { SupabaseClient } from "@supabase/supabase-js";
import { newShareToken } from "@/lib/signing";

/**
 * Inserts an invoice with the owner's next number (1, 2, 3…), retrying if two
 * saves race. Works with the user's client (RLS) and the admin client alike.
 */
export async function insertInvoice(
  supabase: SupabaseClient,
  row: Record<string, unknown> & { owner_id: string },
): Promise<{ id: string; number: number; share_token: string } | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: last } = await supabase
      .from("invoices")
      .select("number")
      .eq("owner_id", row.owner_id)
      .order("number", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data, error } = await supabase
      .from("invoices")
      .insert({ ...row, number: (last?.number ?? 0) + 1, share_token: newShareToken() })
      .select("id, number, share_token")
      .single();
    if (data) return data;
    if (error?.code !== "23505") {
      console.error(error);
      return null;
    }
  }
  return null;
}
