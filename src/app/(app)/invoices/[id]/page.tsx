import Link from "next/link";
import { BackLink } from "@/components/crm-ui";
import { notFound } from "next/navigation";
import { deleteInvoice, startInvoiceDesign } from "@/app/actions/invoices";
import { DesignedInvoice } from "@/components/invoice/designed-invoice";
import { brandName } from "@/components/agreement";
import { DeleteButton } from "@/components/delete-button";
import { IconFile } from "@/components/icons";
import { InvoicePayment, InvoiceShare } from "@/components/invoice/invoice-actions";
import { InvoiceBadge } from "@/components/invoice/invoice-badge";
import { InvoiceReminders } from "@/components/invoice/invoice-reminders";
import { InvoiceView } from "@/components/invoice/invoice-view";
import { ViewedNote } from "@/components/viewed-note";
import { emailConfigured } from "@/lib/email";
import { getBranding } from "@/lib/branding";
import { formatDate, formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { balance, invoiceRef, invoiceState, isPartlyPaid, todayISO } from "@/lib/invoices";
import { nextReminderDate } from "@/lib/reminders";
import { siteUrl } from "@/lib/signing";
import { createClient } from "@/lib/supabase/server";
import type { Invoice, InvoicePayment as Payment, InvoiceReminder } from "@/lib/types";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getDict();
  const ti = t.invoices;
  const supabase = await createClient();

  // RLS: nothing comes back unless the signed-in user owns it.
  const { data: invoice } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!invoice) notFound();

  const [branding, contractRes, remindersRes, paymentsRes] = await Promise.all([
    getBranding(supabase, invoice.owner_id),
    invoice.contract_id
      ? supabase.from("contracts").select("id, project_name").eq("id", invoice.contract_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("invoice_reminders")
      .select("id, kind, status, sent_to, created_at")
      .eq("invoice_id", invoice.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("invoice_payments")
      .select("id, amount, paid_on, method")
      .eq("invoice_id", invoice.id)
      .order("paid_on")
      .order("created_at"),
  ]);
  const payments = ((paymentsRes.data ?? []) as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) }));
  const left = balance(invoice);
  const reminders = (remindersRes.data ?? []) as Pick<InvoiceReminder, "id" | "kind" | "status" | "sent_to" | "created_at">[];
  const today = todayISO();
  const state = invoiceState(invoice, today);
  const ref = invoiceRef(invoice.number);
  const url = `${siteUrl()}/i/${invoice.share_token}`;
  const amount = formatMoney(invoice.total, invoice.currency);
  const due = formatMoney(left, invoice.currency);
  const partly = isPartlyPaid(invoice);
  const from = brandName(branding);
  const nextDate = state !== "paid" && invoice.auto_remind ? nextReminderDate(invoice, reminders, today) : null;

  // Messages are in English, like the invoice itself.
  const subject = `Invoice ${ref} from ${from}: ${invoice.title}`;
  const messages = {
    unpaid: {
      subject,
      body: `Hi ${invoice.client_name},\n\nHere is invoice ${ref} for "${invoice.title}" — ${partly ? `${due} left to pay` : amount}, due ${formatDate(invoice.due_date)}.\n${url}\n\nThank you!\n${from}`,
    },
    overdue: {
      subject,
      body: `Hi ${invoice.client_name},\n\nA friendly reminder that invoice ${ref} for "${invoice.title}" (${partly ? `${due} left to pay` : amount}) was due on ${formatDate(invoice.due_date)}. You can see it and the payment details here:\n${url}\n\nPlease let me know once it's paid. Thank you!\n${from}`,
    },
    paid: {
      subject: `Receipt for invoice ${ref} from ${from}`,
      body: `Hi ${invoice.client_name},\n\nThank you! We have received your payment of ${amount} for "${invoice.title}". Your receipt (invoice ${ref}, marked paid) is here to view, print or save as a PDF:\n${url}\n\n${from}`,
    },
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <BackLink href="/invoices">{ti.title}</BackLink>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="display font-mono text-[1.75rem] leading-tight sm:text-[2rem]">{ref}</h1>
          <InvoiceBadge state={state} label={ti.state[state]} />
        </div>
        <p className="text-slate-600">
          {invoice.client_id ? (
            <Link href={`/clients/${invoice.client_id}`} className="font-medium hover:text-brand-700 hover:underline">
              {invoice.client_name}
            </Link>
          ) : (
            invoice.client_name
          )}{" "}
          · <span className="font-semibold text-ink">{amount}</span>
          {partly && (
            <>
              {" "}
              · {ti.detail.left} <span className="font-semibold text-seal-700">{due}</span>
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        {invoice.doc ? <DesignedInvoice invoice={invoice} branding={branding} /> : <InvoiceView invoice={invoice} branding={branding} />}

        <aside className="space-y-5">
          {state !== "paid" && (
            <Link href={`/invoices/${invoice.id}/edit`} className="btn-secondary w-full py-2.5 text-sm">
              {ti.detail.editInvoice}
            </Link>
          )}
          {invoice.doc ? (
            <Link href={`/invoices/${invoice.id}/design`} className="btn-secondary w-full py-2.5 text-sm">
              ✎ {ti.detail.editDesign}
            </Link>
          ) : (
            <form action={startInvoiceDesign.bind(null, invoice.id)}>
              <button className="btn-secondary w-full py-2.5 text-sm">✎ {ti.detail.startDesign}</button>
            </form>
          )}
          <InvoicePayment
            id={invoice.id}
            state={state}
            total={Number(invoice.total)}
            left={left}
            currency={invoice.currency}
            payments={payments}
            today={today}
            t={ti.detail}
          />
          <InvoiceShare url={url} email={invoice.client_email} messages={messages} state={state} t={ti.detail} />
          {state !== "paid" && (
            <>
              <ViewedNote doc={invoice} t={t.views} />
              <InvoiceReminders
                id={invoice.id}
                autoRemind={invoice.auto_remind}
                hasEmail={Boolean(invoice.client_email.trim())}
                nextLine={nextDate ? formatDate(nextDate) : null}
                history={reminders.map((r) => ({
                  id: r.id,
                  kind: r.kind,
                  status: r.status,
                  sent_to: r.sent_to,
                  when: new Date(r.created_at).toLocaleString("en-GB", {
                    timeZone: "Asia/Dhaka",
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  }),
                }))}
                testMode={!emailConfigured()}
                t={ti.reminders}
              />
            </>
          )}
          {contractRes.data && (
            <Link
              href={`/contracts/${contractRes.data.id}`}
              className="card flex items-center gap-3 p-4 text-sm font-medium transition hover:border-brand-300"
            >
              <IconFile size={18} className="text-brand-700" />
              <span className="min-w-0">
                <span className="block text-xs text-slate-500">{ti.detail.contract}</span>
                <span className="block truncate">{contractRes.data.project_name}</span>
              </span>
            </Link>
          )}
          <DeleteButton action={deleteInvoice.bind(null, invoice.id)} label={ti.detail.delete} confirmText={ti.detail.confirmDelete} />
        </aside>
      </div>
    </div>
  );
}
