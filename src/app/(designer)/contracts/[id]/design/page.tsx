import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DocBuilder } from "@/components/doc/builder";
import { getBranding } from "@/lib/branding";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Contract } from "@/lib/types";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "চুক্তির ডিজাইন", robots: NO_INDEX };

/** Full-width designer (outside the sidebar layout). */
export default async function DesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getDict();
  const supabase = await createClient();
  const { data: contract } = await supabase.from("contracts").select("*").eq("id", id).maybeSingle<Contract>();
  if (!contract) notFound();
  if (contract.status !== "draft" || !contract.doc) redirect(`/contracts/${id}`);

  const branding = await getBranding(supabase, contract.owner_id);

  return (
    <DocBuilder
      id={contract.id}
      title={contract.project_name}
      initialDoc={contract.doc}
      logo={branding.logo}
      names={{ left: branding.full_name, right: contract.client_name }}
      backHref={`/contracts/${contract.id}`}
      t={t.builder}
    />
  );
}
