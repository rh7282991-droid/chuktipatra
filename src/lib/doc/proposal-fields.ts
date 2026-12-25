/**
 * {{field}} placeholders a proposal design can use. They are filled in with
 * the proposal's own values wherever it is shown, so one design (or saved
 * template) works for every proposal.
 */
import type { InvoiceData } from "@/lib/doc/model";
import { formatDate, formatMoney, shortMoney } from "@/lib/format";
import { dhakaDate } from "@/lib/invoices";
import { advanceAmount } from "@/lib/proposals";
import type { Branding, Proposal } from "@/lib/types";

export const PROPOSAL_FIELDS = [
  { key: "title", bn: "প্রজেক্টের নাম", en: "Project name" },
  { key: "client_name", bn: "ক্লায়েন্টের নাম", en: "Client name" },
  { key: "client_email", bn: "ক্লায়েন্টের ইমেইল", en: "Client email" },
  { key: "date", bn: "প্রপোজালের তারিখ", en: "Proposal date" },
  { key: "valid_until", bn: "কবে পর্যন্ত মেয়াদ", en: "Valid until" },
  { key: "total", bn: "মোট দাম", en: "Total price" },
  { key: "advance_percent", bn: "অ্যাডভান্স %", en: "Advance %" },
  { key: "advance", bn: "অ্যাডভান্স টাকা", en: "Advance amount" },
  { key: "balance", bn: "বাকি টাকা", en: "Balance" },
  { key: "price", bn: "মোট দাম (ছোট করে)", en: "Total price, short" },
  { key: "pay_first", bn: "অ্যাডভান্স টাকা (ছোট করে)", en: "Advance amount, short" },
  { key: "pay_last", bn: "বাকি টাকা (ছোট করে)", en: "Balance, short" },
  { key: "from_name", bn: "আপনার নাম/ব্যবসা", en: "Your name / business" },
  { key: "from_email", bn: "আপনার ইমেইল", en: "Your email" },
  { key: "from_phone", bn: "আপনার ফোন", en: "Your phone" },
  { key: "from_address", bn: "আপনার ঠিকানা", en: "Your address" },
  { key: "from_website", bn: "আপনার ওয়েবসাইট", en: "Your website" },
] as const;

/** Values for one real proposal. */
export function proposalData(p: Proposal, branding: Branding): InvoiceData {
  const total = Number(p.total);
  const advance = advanceAmount(total, p.advance_percent);
  const balance = Math.round((total - advance) * 100) / 100;
  const fromName = branding.business_name.trim() || branding.full_name.trim() || branding.email;
  return {
    items: p.items,
    currency: p.currency,
    total,
    fields: {
      title: p.title,
      client_name: p.client_name,
      client_email: p.client_email,
      date: formatDate(dhakaDate(p.sent_at ?? p.created_at)),
      valid_until: p.valid_until ? formatDate(p.valid_until) : "",
      total: formatMoney(total, p.currency),
      advance_percent: `${p.advance_percent}%`,
      advance: formatMoney(advance, p.currency),
      balance: formatMoney(balance, p.currency),
      // For big figures: "৳45,000".
      price: shortMoney(total, p.currency),
      pay_first: shortMoney(advance, p.currency),
      pay_last: shortMoney(balance, p.currency),
      from_name: fromName,
      from_email: branding.email,
      from_phone: branding.phone,
      from_address: branding.address,
      from_website: branding.website.replace(/^https?:\/\//, ""),
    },
  };
}

/** Made-up values for template previews. */
export function sampleProposalData(): InvoiceData {
  const items = [
    { description: "Brand strategy & research", amount: 15000 },
    { description: "Website design (5 pages)", amount: 30000 },
    { description: "Development & launch", amount: 25000 },
  ];
  return {
    items,
    currency: "BDT",
    total: 70000,
    fields: {
      title: "New website for Nova Studio",
      client_name: "Nova Studio",
      client_email: "hello@novastudio.com",
      date: "11 December 2026",
      valid_until: "25 December 2026",
      total: formatMoney(70000, "BDT"),
      advance_percent: "50%",
      advance: formatMoney(35000, "BDT"),
      balance: formatMoney(35000, "BDT"),
      price: shortMoney(70000, "BDT"),
      pay_first: shortMoney(35000, "BDT"),
      pay_last: shortMoney(35000, "BDT"),
      from_name: "Your Studio",
      from_email: "you@email.com",
      from_phone: "+880 1XXX-XXXXXX",
      from_address: "Dhaka, Bangladesh",
      from_website: "yourstudio.com",
    },
  };
}
