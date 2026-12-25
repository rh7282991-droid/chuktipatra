import type { SupabaseClient } from "@supabase/supabase-js";
import { brandName } from "@/components/agreement";
import { getBranding } from "@/lib/branding";
import { logActivity } from "@/lib/crm";
import { escapeHtml, sendEmail } from "@/lib/email";
import { formatDate, formatMoney } from "@/lib/format";
import { addDays, balance, daysBetween, invoiceRef, isPartlyPaid, received, todayISO } from "@/lib/invoices";
import { getAccess } from "@/lib/plan";
import { siteUrl } from "@/lib/signing";
import type { Branding, Invoice, InvoiceReminder, ReminderKind } from "@/lib/types";

/** No reminder (of any kind) within this many days of the last one. */
const QUIET_DAYS = 3;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Which automatic reminder fits today: 3 days before the due date, then
 * 1, 7 and 14 days after it. Only the latest stage counts, so an invoice
 * made long after its due date gets one email, not a burst of them.
 */
export function reminderStage(inv: Pick<Invoice, "due_date" | "issue_date">, today = todayISO()): Exclude<ReminderKind, "manual"> | null {
  const late = daysBetween(inv.due_date, today);
  if (late >= 14) return "overdue_14";
  if (late >= 7) return "overdue_7";
  if (late >= 1) return "overdue_1";
  // "Due soon" only for invoices the client has had for a couple of days.
  if (late >= -3 && daysBetween(inv.issue_date, today) >= 2) return "before_due";
  return null;
}

/** When the next automatic reminder will go out (for the freelancer's view). */
export function nextReminderDate(inv: Pick<Invoice, "due_date" | "issue_date">, sent: Pick<InvoiceReminder, "kind" | "status" | "created_at">[], today = todayISO()): string | null {
  const done = new Set(sent.filter((r) => r.status !== "failed").map((r) => r.kind));
  const last = sent.filter((r) => r.status !== "failed").map((r) => r.created_at.slice(0, 10)).sort().at(-1);
  const quietUntil = last ? addDays(last, QUIET_DAYS) : today;
  const plan: [Exclude<ReminderKind, "manual">, string][] = [
    ["before_due", addDays(inv.due_date, -3)],
    ["overdue_1", addDays(inv.due_date, 1)],
    ["overdue_7", addDays(inv.due_date, 7)],
    ["overdue_14", addDays(inv.due_date, 14)],
  ];
  for (const [kind, date] of plan) {
    if (done.has(kind)) continue;
    let d = date < today ? today : date;
    if (kind === "before_due" && d >= inv.due_date) continue; // too late for "due soon"
    if (d < quietUntil) d = quietUntil;
    if (kind !== "overdue_14" && reminderStage(inv, d) !== kind) continue; // a later stage takes over
    return d;
  }
  return null;
}

export function buildReminderEmail(inv: Invoice, branding: Branding, kind: ReminderKind, today = todayISO()) {
  const ref = invoiceRef(inv.number);
  // After a part payment, ask only for what is left.
  const amount = formatMoney(balance(inv), inv.currency);
  const thanks = isPartlyPaid(inv)
    ? ` We have received ${formatMoney(received(inv), inv.currency)} of ${formatMoney(Number(inv.total), inv.currency)} so far, thank you.`
    : "";
  const due = formatDate(inv.due_date);
  const from = brandName(branding);
  const url = `${siteUrl()}/i/${inv.share_token}`;
  const late = daysBetween(inv.due_date, today);

  const subject =
    kind === "before_due"
      ? `Reminder: invoice ${ref} is due on ${due}`
      : late >= 1
        ? `Invoice ${ref} is overdue: ${amount}`
        : `Invoice ${ref} from ${from}: ${amount}`;
  const lead = (
    kind === "before_due"
      ? `Just a friendly reminder that invoice ${ref} for "${inv.title}" (${amount}) is due on ${due}.`
      : late >= 1
        ? `Invoice ${ref} for "${inv.title}" (${amount}) was due on ${due}, ${late} day${late === 1 ? "" : "s"} ago. If you've already paid, thank you, and please ignore this email.`
        : `Here is invoice ${ref} for "${inv.title}" (${amount}), due on ${due}.`
  ) + thanks;

  const text = [
    `Hi ${inv.client_name},`,
    "",
    lead,
    "",
    `View the invoice: ${url}`,
    ...(inv.payment_info ? ["", "How to pay:", inv.payment_info] : []),
    "",
    "Thank you!",
    from,
    "",
    "Reply to this email to reach me directly.",
  ].join("\n");

  const e = escapeHtml;
  const html = `<!doctype html><html><body style="margin:0;background:#f7f3ea;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb">
<tr><td style="background:#0b5240;height:6px"></td></tr>
<tr><td style="padding:28px 28px 8px">
<p style="margin:0;font-size:13px;letter-spacing:2px;color:#006a4e;font-weight:bold">INVOICE ${e(ref)}</p>
<p style="margin:6px 0 0;font-size:15px;color:#6b7280">${e(from)}</p>
</td></tr>
<tr><td style="padding:12px 28px">
<p style="margin:0 0 12px;font-size:15px">Hi ${e(inv.client_name)},</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6">${e(lead)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ecfdf5;border-radius:10px">
<tr><td style="padding:14px 16px;font-size:13px;color:#065f46">${late >= 1 ? "Amount overdue" : "Amount due"}<br><span style="font-size:22px;font-weight:bold;color:#064e3b">${e(amount)}</span></td>
<td style="padding:14px 16px;font-size:13px;color:#065f46;text-align:right">Due date<br><span style="font-size:15px;font-weight:bold;color:${late >= 1 ? "#cc2539" : "#064e3b"}">${e(due)}</span></td></tr>
</table>
<p style="margin:22px 0"><a href="${e(url)}" style="display:inline-block;background:#006a4e;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">View invoice</a></p>
${inv.payment_info ? `<p style="margin:0 0 6px;font-size:12px;letter-spacing:1.5px;color:#6b7280;font-weight:bold">HOW TO PAY</p><p style="margin:0 0 18px;font-size:14px;line-height:1.6;white-space:pre-line">${e(inv.payment_info)}</p>` : ""}
<p style="margin:0 0 4px;font-size:15px">Thank you!</p>
<p style="margin:0 0 24px;font-size:15px;font-weight:bold">${e(from)}</p>
</td></tr>
<tr><td style="padding:14px 28px;border-top:1px solid #f1f5f9;font-size:12px;color:#9ca3af">Reply to this email to reach ${e(from)} directly. Sent with Chuktipatra.</td></tr>
</table></td></tr></table></body></html>`;

  return { subject, text, html };
}

/** Emails one reminder and records it (also in test mode). */
export async function deliverReminder(db: SupabaseClient, inv: Invoice, branding: Branding, kind: ReminderKind, today = todayISO()) {
  const to = inv.client_email.trim();
  if (!EMAIL_RE.test(to)) return { status: "failed" as const, error: "no client email" };

  const mail = buildReminderEmail(inv, branding, kind, today);
  const result = await sendEmail({
    to,
    ...mail,
    replyTo: EMAIL_RE.test(branding.email) ? branding.email : undefined,
    fromName: brandName(branding),
  });
  const { error } = await db.from("invoice_reminders").insert({
    invoice_id: inv.id,
    owner_id: inv.owner_id,
    kind,
    sent_to: to,
    status: result.status,
    error: result.status === "failed" ? result.error : "",
  });
  if (error) console.error(error);
  if (result.status === "sent") {
    await logActivity(db, inv.owner_id, inv.client_id, "email", `Reminder email: ${invoiceRef(inv.number)} → ${to}`);
  }
  return result;
}

/**
 * The daily job: sends every automatic reminder that is due today.
 * Runs with the service role across all accounts.
 */
export async function runDueReminders(db: SupabaseClient, today = todayISO()) {
  const { data: invoices, error } = await db
    .from("invoices")
    .select("*")
    .eq("status", "unpaid")
    .eq("auto_remind", true)
    .neq("client_email", "")
    .lte("due_date", addDays(today, 3))
    .limit(1000);
  if (error) throw new Error(error.message);

  const ids = (invoices ?? []).map((i) => i.id);
  const { data: past } = ids.length
    ? await db.from("invoice_reminders").select("invoice_id, kind, status, created_at").in("invoice_id", ids)
    : { data: [] };
  const byInvoice = new Map<string, Pick<InvoiceReminder, "kind" | "status" | "created_at">[]>();
  for (const r of past ?? []) byInvoice.set(r.invoice_id, [...(byInvoice.get(r.invoice_id) ?? []), r]);

  const brandings = new Map<string, Branding>();
  const allowed = new Map<string, boolean>();
  const report: { invoice: string; kind: string; result: string }[] = [];
  for (const inv of (invoices ?? []) as Invoice[]) {
    const kind = reminderStage(inv, today);
    if (!kind) continue;
    const sent = (byInvoice.get(inv.id) ?? []).filter((r) => r.status !== "failed");
    if (sent.some((r) => r.kind === kind)) continue;
    if (sent.some((r) => daysBetween(r.created_at.slice(0, 10), today) < QUIET_DAYS)) continue;

    // Reminders are part of some packages only.
    if (!allowed.has(inv.owner_id)) allowed.set(inv.owner_id, (await getAccess(db, inv.owner_id)).features.includes("reminders"));
    if (!allowed.get(inv.owner_id)) continue;

    if (!brandings.has(inv.owner_id)) brandings.set(inv.owner_id, await getBranding(db, inv.owner_id));
    const result = await deliverReminder(db, inv, brandings.get(inv.owner_id)!, kind, today);
    report.push({ invoice: inv.id, kind, result: result.status });
  }
  return report;
}
