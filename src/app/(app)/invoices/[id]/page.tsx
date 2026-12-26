import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/crm-ui";
import { notFound } from "next/navigation";
import { deleteInvoice, startInvoiceDesign } from "@/app/actions/invoices";
import { DesignedInvoice } from "@/components/invoice/designed-invoice";
import { brandName } from "@/components/agreement";
import { DeleteButton } from "@/components/delete-button";
import { IconArrowRight, IconFile, IconPen, IconPrinter, IconSparkles } from "@/components/icons";
import { InvoicePayment, InvoiceShare } from "@/components/invoice/invoice-actions";
import { InvoiceBadge } from "@/components/invoice/invoice-badge";
import { InvoiceReminders } from "@/components/invoice/invoice-reminders";
import { InvoiceTrack, type TrackStep } from "@/components/invoice/invoice-track";
import { InvoiceView } from "@/components/invoice/invoice-view";
import { emailConfigured } from "@/lib/email";
import { getBranding } from "@/lib/branding";
import { formatDate, formatMoney, shortDate } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { balance, daysBetween, invoiceRef, invoiceState, isPartlyPaid, todayISO } from "@/lib/invoices";
import { blockedBy, myAccess } from "@/lib/plan";
import { nextReminderDate } from "@/lib/reminders";
import { siteUrl } from "@/lib/signing";
import { createClient } from "@/lib/supabase/server";
import type { Invoice, InvoicePayment as Payment, InvoiceReminder } from "@/lib/types";

export const metadata: Metadata = { title: "ইনভয়েস" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getDict();
  const ti = t.invoices;
  const td = ti.detail;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const supabase = await createClient();

  // RLS: nothing comes back unless the signed-in user owns it.
  const { data: invoice } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!invoice) notFound();

  const [branding, contractRes, remindersRes, paymentsRes] = await Promise.all([
    getBranding(supabase, invoice.owner_id),
    invoice.contract_id ? supabase.from("contracts").select("id, project_name").eq("id", invoice.contract_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase
      .from("invoice_reminders")
      .select("id, kind, status, sent_to, created_at")
      .eq("invoice_id", invoice.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("invoice_payments").select("id, amount, paid_on, method").eq("invoice_id", invoice.id).order("paid_on").order("created_at"),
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

  const late = daysBetween(invoice.due_date, today);
  const dueNote =
    late > 0
      ? ti.list.late.replace("{n}", late.toLocaleString(locale))
      : late === 0
        ? ti.list.today
        : ti.list.left.replace("{n}", (-late).toLocaleString(locale));
  const lastSeen = invoice.last_viewed_at ?? invoice.viewed_at;
  const steps: TrackStep[] = [
    { title: td.made, sub: shortDate(invoice.issue_date, locale), is: "done" },
    lastSeen
      ? {
          title: td.seen,
          sub: td.seenSub
            .replace("{n}", (invoice.view_count || 1).toLocaleString(locale))
            .replace("{date}", new Date(lastSeen).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "Asia/Dhaka" })),
          is: "done",
        }
      : { title: td.unseen, sub: td.unseenSub, is: "next" },
    state === "paid"
      ? { title: td.allPaid, sub: shortDate(invoice.paid_at ?? today, locale), is: "done" }
      : { title: partly ? td.somePaid : td.waiting, sub: `${ti.list.due} ${shortDate(invoice.due_date, locale)}`, is: state === "overdue" ? "late" : "now" },
  ];
  const tool = "btn-secondary h-10 px-3.5 py-0";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href="/invoices">{ti.title}</BackLink>
        <div className="flex flex-wrap gap-2">
          {state !== "paid" && (
            <Link href={`/invoices/${invoice.id}/edit`} className={tool} title={td.editInvoice}>
              <IconPen size={16} />
              {td.toolEdit}
            </Link>
          )}
          {invoice.doc ? (
            <Link href={`/invoices/${invoice.id}/design`} className={tool} title={td.editDesign}>
              <IconSparkles size={16} />
              {td.toolDesign}
            </Link>
          ) : (
            <form action={startInvoiceDesign.bind(null, invoice.id)}>
              <button className={tool} title={td.startDesign}>
                <IconSparkles size={16} />
                {td.toolDesign}
              </button>
            </form>
          )}
          <a href={url} target="_blank" rel="noopener noreferrer" className={tool}>
            <IconPrinter size={16} />
            {td.print}
          </a>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="display min-w-0 text-2xl leading-tight break-words sm:text-[1.7rem]">{invoice.title}</h1>
          <InvoiceBadge state={state} label={ti.state[state]} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          <span className="tabular-nums">{ref}</span>
          <span className="mx-2 text-slate-300" aria-hidden>
            |
          </span>
          {invoice.client_id ? (
            <Link href={`/clients/${invoice.client_id}`} className="font-semibold text-brand-800 hover:underline">
              {invoice.client_name}
            </Link>
          ) : (
            invoice.client_name
          )}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-6">
        {/* On phones the things to do come before the paper. */}
        <aside className="space-y-4 lg:col-start-2 lg:row-start-1">
          <InvoicePayment
            id={invoice.id}
            state={state}
            total={Number(invoice.total)}
            left={left}
            currency={invoice.currency}
            payments={payments}
            today={today}
            due={dueNote}
            locale={locale}
            t={td}
          />
          <InvoiceShare url={url} email={invoice.client_email} messages={messages} state={state} t={td} />
          {state !== "paid" && !blockedBy(await myAccess(), "reminders") && (
            <InvoiceReminders
              id={invoice.id}
              autoRemind={invoice.auto_remind}
              hasEmail={Boolean(invoice.client_email.trim())}
              nextLine={nextDate ? shortDate(nextDate, locale) : null}
              history={reminders.map((r) => ({
                id: r.id,
                kind: r.kind,
                status: r.status,
                sent_to: r.sent_to,
                when: shortDate(r.created_at, locale),
              }))}
              testMode={!emailConfigured()}
              t={ti.reminders}
            />
          )}
          {contractRes.data && (
            <Link
              href={`/contracts/${contractRes.data.id}`}
              className="flex items-center gap-3 rounded-2xl border border-line bg-white px-5 py-4 text-sm shadow-paper transition-colors hover:border-brand-300"
            >
              <IconFile size={18} className="shrink-0 text-brand-700" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-slate-600">{td.contract}</span>
                <span className="block truncate font-semibold text-ink">{contractRes.data.project_name}</span>
              </span>
              <IconArrowRight size={16} className="shrink-0 text-slate-500" />
            </Link>
          )}
        </aside>

        <div className="space-y-5 lg:col-start-1 lg:row-start-1">
          <InvoiceTrack steps={steps} />
          <div className="paper-fit">
            {invoice.doc ? <DesignedInvoice invoice={invoice} branding={branding} /> : <InvoiceView invoice={invoice} branding={branding} />}
          </div>
          <DeleteButton
            action={deleteInvoice.bind(null, invoice.id)}
            label={td.delete}
            confirmText={td.confirmDelete}
            className="btn -ml-3 px-3 text-seal-700 hover:bg-seal-50"
          />
        </div>
      </div>
    </div>
  );
}
