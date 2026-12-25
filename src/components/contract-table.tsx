import { DocList, Sheet, Steps, type Tone } from "@/components/doc-list";
import { contractRef, shortDate, shortMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { daysBetween, dhakaDate, todayISO } from "@/lib/invoices";
import type { Contract, ContractStatus } from "@/lib/types";

export type ContractRow = Pick<
  Contract,
  "id" | "project_name" | "client_name" | "total_amount" | "currency" | "status" | "created_at" | "sent_at" | "signed_at"
> & { client_id?: string | null };

export const CONTRACT_STAGES: ContractStatus[] = ["draft", "sent", "signed"];

const TONE: Record<ContractStatus, Tone> = { draft: "draft", sent: "wait", signed: "done" };

/** What is left to do, or when it was done. */
function note(c: ContractRow, t: Dict, locale: string): string {
  const l = t.crm.contracts;
  if (c.status === "sent") {
    const days = c.sent_at ? daysBetween(dhakaDate(c.sent_at), todayISO()) : 0;
    return days > 0 ? l.waitingDays.replace("{n}", days.toLocaleString(locale)) : l.waiting;
  }
  if (c.status === "signed") return c.signed_at ? l.signedOn.replace("{date}", shortDate(c.signed_at, locale)) : l.signedNote;
  return l.draftNote;
}

export function ContractTable({
  contracts,
  t,
  locale,
  hideClient = false,
}: {
  contracts: ContractRow[];
  t: Dict;
  locale: string;
  hideClient?: boolean;
}) {
  return (
    <DocList
      rows={contracts.map((c) => ({
        id: c.id,
        href: `/contracts/${c.id}`,
        title: c.project_name,
        client: hideClient ? undefined : { name: c.client_name, id: c.client_id },
        refNo: contractRef(c.id),
        sheet: <Sheet kind="contract" tone={TONE[c.status]} />,
        bars: <Steps at={CONTRACT_STAGES.indexOf(c.status) + 1} tone={TONE[c.status]} />,
        tone: TONE[c.status],
        status: t.status[c.status],
        note: note(c, t, locale),
        money: shortMoney(c.total_amount, c.currency),
        date: shortDate(c.created_at, locale),
      }))}
    />
  );
}
