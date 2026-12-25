/**
 * {{field}} placeholders an invoice design can use. They are filled in with
 * the invoice's own values wherever the invoice is shown, so one design
 * (or saved template) works for every invoice.
 */
import type { InvoiceData } from "@/lib/doc/model";
import { formatDate, formatMoney, shortMoney } from "@/lib/format";
import { balance, invoiceRef, invoiceState, invoiceTotals, isPartlyPaid, received } from "@/lib/invoices";
import type { Branding, Invoice } from "@/lib/types";

export const INVOICE_FIELDS = [
  { key: "invoice_no", bn: "ইনভয়েস নম্বর", en: "Invoice number" },
  { key: "title", bn: "কীসের ইনভয়েস", en: "Invoice subject" },
  { key: "client_name", bn: "ক্লায়েন্টের নাম", en: "Client name" },
  { key: "client_email", bn: "ক্লায়েন্টের ইমেইল", en: "Client email" },
  { key: "issue_date", bn: "ইনভয়েসের তারিখ", en: "Invoice date" },
  { key: "due_date", bn: "শেষ দিন", en: "Due date" },
  { key: "total", bn: "মোট টাকা", en: "Total" },
  { key: "balance", bn: "এখনো বাকি টাকা", en: "Amount still due" },
  { key: "amount_due", bn: "কত দিতে হবে (পেইড হলে মোট)", en: "Amount due (the total once paid)" },
  { key: "status", bn: "অবস্থা (Unpaid / Overdue / Paid)", en: "Status (Unpaid / Overdue / Paid)" },
  { key: "payment_info", bn: "কীভাবে টাকা পাঠাবে", en: "How to pay" },
  { key: "notes", bn: "নোট", en: "Note" },
  { key: "from_name", bn: "আপনার নাম/ব্যবসা", en: "Your name / business" },
  { key: "from_email", bn: "আপনার ইমেইল", en: "Your email" },
  { key: "from_phone", bn: "আপনার ফোন", en: "Your phone" },
  { key: "from_address", bn: "আপনার ঠিকানা", en: "Your address" },
  { key: "from_website", bn: "আপনার ওয়েবসাইট", en: "Your website" },
] as const;

const STATUS = { unpaid: "Unpaid", overdue: "Overdue", paid: "Paid" } as const;

/** Values for one real invoice. */
export function invoiceData(invoice: Invoice, branding: Branding): InvoiceData {
  const fromName = branding.business_name.trim() || branding.full_name.trim() || branding.email;
  const state = invoiceState(invoice);
  const sums = invoiceTotals(invoice.items, Number(invoice.discount), Number(invoice.vat_percent));
  return {
    items: invoice.items,
    currency: invoice.currency,
    total: Number(invoice.total),
    charges: { ...sums, paid: isPartlyPaid(invoice) ? received(invoice) : 0, balance: balance(invoice) },
    paidOn: state === "paid" && invoice.paid_at ? formatDate(invoice.paid_at) : undefined,
    fields: {
      invoice_no: invoiceRef(invoice.number),
      title: invoice.title,
      client_name: invoice.client_name,
      client_email: invoice.client_email,
      issue_date: formatDate(invoice.issue_date),
      due_date: formatDate(invoice.due_date),
      total: formatMoney(Number(invoice.total), invoice.currency),
      balance: formatMoney(balance(invoice), invoice.currency),
      amount_due: shortMoney(state === "paid" ? Number(invoice.total) : balance(invoice), invoice.currency),
      status: state === "unpaid" && isPartlyPaid(invoice) ? "Partly paid" : STATUS[state],
      payment_info: invoice.payment_info,
      notes: invoice.notes,
      from_name: fromName,
      from_email: branding.email,
      from_phone: branding.phone,
      from_address: branding.address,
      from_website: branding.website.replace(/^https?:\/\//, ""),
    },
  };
}

/** Made-up values for template previews. */
export function sampleInvoiceData(): InvoiceData {
  const items = [
    { description: "Website design (5 pages)", amount: 30000 },
    { description: "Logo & brand kit", amount: 12000 },
    { description: "Hosting setup", amount: 3000 },
  ];
  return {
    items,
    currency: "BDT",
    total: 45000,
    fields: {
      invoice_no: "INV-0007",
      title: "Website design — final payment",
      client_name: "Nova Studio",
      client_email: "hello@novastudio.com",
      issue_date: "11 December 2026",
      due_date: "18 December 2026",
      total: formatMoney(45000, "BDT"),
      balance: formatMoney(45000, "BDT"),
      amount_due: shortMoney(45000, "BDT"),
      status: "Unpaid",
      payment_info: "bKash (personal): 01XXXXXXXXX\nBank: City Bank, A/C 123456789",
      notes: "Thank you for your business!",
      from_name: "Your Studio",
      from_email: "you@email.com",
      from_phone: "+880 1XXX-XXXXXX",
      from_address: "Dhaka, Bangladesh",
      from_website: "yourstudio.com",
    },
  };
}
