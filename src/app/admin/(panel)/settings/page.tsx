import type { Metadata } from "next";
import { PayForm } from "@/components/admin/pay-form";
import { PageHeader } from "@/components/crm-ui";
import { requireAdmin } from "@/lib/admin";
import { getPaySettings } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";

export const metadata: Metadata = { title: adminText.settings.title };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const pay = await getPaySettings();
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title={adminText.settings.title} subtitle={adminText.settings.help} />
      <PayForm methods={pay.methods} note={pay.note} />
    </div>
  );
}
