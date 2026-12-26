import type { Metadata } from "next";
import { ClientForm } from "@/components/client-form";
import { BackLink, PageHeader } from "@/components/crm-ui";
import { Gated } from "@/components/plan/gated";
import { getDict } from "@/lib/i18n";

export const metadata: Metadata = { title: "নতুন ক্লায়েন্ট" };

export default async function NewClientPage() {
  const { t } = await getDict();
  return (
    <div className="max-w-3xl space-y-5">
      <BackLink href="/clients">{t.crm.clients.title}</BackLink>
      <PageHeader title={t.crm.clients.newClient} />
      <Gated need="client">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-paper sm:p-7">
          <ClientForm t={t.crm} />
        </div>
      </Gated>
    </div>
  );
}
