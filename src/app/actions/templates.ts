"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { DocKind } from "@/lib/doc/model";
import { parseDoc } from "@/lib/doc/schema";
import { getDict } from "@/lib/i18n";
import { planError } from "@/lib/plan";

const MAX_TEMPLATES = 50;

export interface SaveTemplateResult {
  ok?: boolean;
  /** A template with this name already exists; call again with replace = true. */
  exists?: boolean;
  error?: string;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

const asKind = (k: unknown): DocKind => (k === "invoice" || k === "proposal" ? k : "contract");

function refresh() {
  revalidatePath("/contracts/new");
  revalidatePath("/invoices/new");
  revalidatePath("/proposals/new");
}

/** Save the designer's current document as one of the user's own templates. */
export async function saveAsTemplate(
  name: string,
  json: string,
  replace = false,
  kindArg: DocKind = "contract",
): Promise<SaveTemplateResult> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const tt = t.builder.saveTemplate;
  const kind = asKind(kindArg);

  const clean = String(name ?? "").trim().slice(0, 80);
  if (!clean) return { error: tt.nameRequired };
  const doc = parseDoc(String(json ?? ""), kind);
  if (!doc) return { error: t.errors.invalidForm };

  const { data: existing } = await supabase
    .from("contract_templates")
    .select("id")
    .eq("owner_id", user.id)
    .eq("kind", kind)
    .eq("name", clean)
    .maybeSingle();

  if (existing) {
    if (!replace) return { exists: true };
    const { error } = await supabase.from("contract_templates").update({ doc }).eq("id", existing.id);
    if (error) {
      console.error(error);
      return { error: t.errors.generic };
    }
  } else {
    const blocked = await planError("templates");
    if (blocked) return { error: blocked };
    const { count } = await supabase
      .from("contract_templates")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id)
      .eq("kind", kind);
    if ((count ?? 0) >= MAX_TEMPLATES) return { error: tt.tooMany };
    const { error } = await supabase.from("contract_templates").insert({ owner_id: user.id, kind, name: clean, doc });
    if (error) {
      console.error(error);
      return { error: error.code === "23505" ? tt.exists : t.errors.generic };
    }
  }

  refresh();
  return { ok: true };
}

export async function deleteTemplate(id: string): Promise<{ ok?: boolean; error?: string }> {
  const { t } = await getDict();
  const { supabase } = await requireUser();
  const { error } = await supabase.from("contract_templates").delete().eq("id", id);
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  refresh();
  return { ok: true };
}
