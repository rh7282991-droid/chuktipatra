import Link from "next/link";
import { ClientForm } from "@/components/client-form";
import { PageHeader } from "@/components/crm-ui";
import { IconArrowLeft } from "@/components/icons";
import { getDict } from "@/lib/i18n";

export default async function NewClientPage() {
  const { t } = await getDict();
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/clients" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <IconArrowLeft size={16} />
        {t.crm.clients.title}
      </Link>
      <PageHeader title={t.crm.clients.newClient} />
      <div className="card p-5 sm:p-7">
        <ClientForm t={t.crm} />
      </div>
    </div>
  );
}
