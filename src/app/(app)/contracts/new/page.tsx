import Link from "next/link";
import { DesignStartForm, type PickClient } from "@/components/doc/start-form";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { IconArrowLeft } from "@/components/icons";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export default async function NewContractPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { t, lang } = await getDict();
  const { client } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id, name, email").order("name");
  const clients = (data ?? []) as PickClient[];
  // The user's own saved templates (table from migration 0008; empty if it isn't there yet).
  const { data: saved } = await supabase
    .from("contract_templates")
    .select("id, name, doc, created_at")
    .eq("kind", "contract")
    .order("created_at", { ascending: false })
    .limit(50);
  const myTemplates = (saved ?? []) as SavedTemplate[];
  const s = t.builder.start;

  return (
    <div className="max-w-5xl">
      <Link
        href={client ? `/clients/${client}` : "/contracts"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700"
      >
        <IconArrowLeft size={16} />
        {t.back.replace("← ", "")}
      </Link>
      <h1 className="display mt-3 text-[1.75rem] leading-tight sm:text-[2rem]">{s.title}</h1>
      <p className="mt-2 max-w-2xl text-slate-600">{s.intro}</p>
      <div className="mt-8">
        <DesignStartForm t={s} tf={t.form} clients={clients} initialClientId={client} lang={lang} myTemplates={myTemplates} />
      </div>
    </div>
  );
}
