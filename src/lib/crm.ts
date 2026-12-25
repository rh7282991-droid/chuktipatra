import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityKind, Branding, Currency, DealStage } from "@/lib/types";

export const CLIENT_STATUSES = ["lead", "active", "past"] as const;
export const DEAL_STAGES: DealStage[] = ["lead", "proposal", "negotiation", "won", "lost"];
export const ACTIVITY_KINDS: ActivityKind[] = ["note", "call", "email", "meeting"];

/** Finds the owner's client with this email, or creates one. Returns its id. */
export async function findOrCreateClient(
  supabase: SupabaseClient,
  ownerId: string,
  client: { name: string; email: string },
): Promise<string | null> {
  const email = client.email.trim();
  if (email) {
    const { data: existing } = await supabase
      .from("clients")
      .select("id")
      .eq("owner_id", ownerId)
      .ilike("email", email.replace(/[%_\\]/g, "\\$&"))
      .limit(1)
      .maybeSingle();
    if (existing) return existing.id;
  }
  const { data, error } = await supabase
    .from("clients")
    .insert({ owner_id: ownerId, name: client.name.trim(), email })
    .select("id")
    .single();
  if (error) {
    console.error(error);
    return null;
  }
  return data.id;
}

/** Adds an entry to a client's activity timeline. Never throws. */
export async function logActivity(
  supabase: SupabaseClient,
  ownerId: string,
  clientId: string | null,
  kind: ActivityKind,
  body: string,
) {
  if (!clientId) return;
  const { error } = await supabase
    .from("activities")
    .insert({ owner_id: ownerId, client_id: clientId, kind, body: body.slice(0, 5000) });
  if (error) console.error(error);
}

/** Sums amounts per currency: { USD: 1200, BDT: 50000 }. */
export function sumByCurrency(rows: { value: number; currency: Currency }[]) {
  const out: Partial<Record<Currency, number>> = {};
  for (const r of rows) out[r.currency] = (out[r.currency] ?? 0) + Number(r.value);
  return out;
}

export function formatTotals(totals: Partial<Record<Currency, number>>): string {
  const parts = (Object.entries(totals) as [Currency, number][])
    .filter(([, v]) => v > 0)
    .map(([c, v]) => `${c === "USD" ? "$" : "৳"}${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
  return parts.length ? parts.join(" + ") : "0";
}

/** The rows' money as one line. Taka comes first, so the order is the same everywhere. */
export function totalLine(rows: { value: number; currency: Currency }[]): string {
  const text = formatTotals({ BDT: 0, ...sumByCurrency(rows) });
  return text === "0" ? "৳0" : text;
}

export const BRANDING_COLUMNS = "full_name, email, business_name, phone, address, website, logo";

export function emptyBranding(name = "", email = ""): Branding {
  return { full_name: name, email, business_name: "", phone: "", address: "", website: "", logo: null };
}

export function str(formData: FormData, key: string, max = 500): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

/** Accepts a PNG/JPEG data URL up to ~290 KB of image data. */
export function parseLogo(value: string): string | null | "invalid" {
  if (!value) return null;
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!m) return "invalid";
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length < 50 || bytes.length > 290_000) return "invalid";
  const png = bytes[0] === 0x89 && bytes[1] === 0x50;
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8;
  if ((m[1] === "png" && !png) || (m[1] === "jpeg" && !jpg)) return "invalid";
  return `data:image/${m[1]};base64,${bytes.toString("base64")}`;
}
