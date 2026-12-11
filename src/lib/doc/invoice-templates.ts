/**
 * Ready-made invoice designs. Each is an ordinary document the user can change
 * freely in the designer. {{fields}} are filled in from each invoice, so the
 * same design works for every invoice.
 */
import { uid, type Block, type BlockStyle, type Doc, type PageStyle } from "@/lib/doc/model";
import type { TemplateMeta } from "@/lib/doc/templates";

export interface InvoiceTemplateContext {
  logo: string | null;
}

const heading = (text: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "heading", text, style: { bold: true, lineHeight: 1.2, ...style } });
const text = (t: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "text", text: t, style: { lineHeight: 1.55, ...style } });
const table = (rows: [string, string][], style: BlockStyle = {}): Block => ({
  id: uid(),
  type: "table",
  rows,
  style: { borderWidth: 0, padding: 6, ...style },
});
const divider = (color = "#d1d5db", width = 100, lineStyle: "solid" | "dashed" | "dotted" = "solid", thickness = 1): Block => ({
  id: uid(),
  type: "divider",
  lineStyle,
  width,
  style: { color, borderWidth: thickness },
});
const spacer = (height = 16): Block => ({ id: uid(), type: "spacer", height, style: {} });
const items = (accent: string, style: BlockStyle = {}, totalLabel = "Total due"): Block => ({
  id: uid(),
  type: "items",
  descLabel: "Description",
  amountLabel: "Amount",
  totalLabel,
  accent,
  style,
});
const logo = (ctx: InvoiceTemplateContext, width: number, align: "left" | "center" | "right" = "left"): Block[] =>
  ctx.logo ? [{ id: uid(), type: "image", src: ctx.logo, width, style: { align } }] : [];

const META_ROWS: [string, string][] = [
  ["Invoice no.", "{{invoice_no}}"],
  ["Invoice date", "{{issue_date}}"],
  ["Due date", "{{due_date}}"],
];

/** 1. Emerald Classic — green letterhead, clean and formal. */
function emerald(ctx: InvoiceTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "inter", size: 14, padding: 52 };
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 16),
      heading("{{from_name}}", { size: 24, color: "#0b5240", font: "montserrat" }),
      text("{{from_email}}  ·  {{from_phone}}\n{{from_address}}", { size: 12, color: "#6b7280" }),
      divider("#006a4e", 100, "solid", 3),
      heading("INVOICE", { size: 34, color: "#006a4e", letterSpacing: 6, font: "montserrat", align: "right" }),
      table([["Bill to", "{{client_name}}\n{{client_email}}"], ["For", "{{title}}"], ...META_ROWS], { borderWidth: 1, borderColor: "#cfe8df", bg: "#f7fcfa", padding: 9 }),
      spacer(8),
      items("#006a4e"),
      spacer(12),
      heading("How to pay", { size: 13, color: "#006a4e", uppercase: true, letterSpacing: 1.5 }),
      text("{{payment_info}}", { size: 13 }),
      text("{{notes}}", { size: 13, italic: true, color: "#4b5563" }),
      spacer(10),
      text("Thank you for your business!", { align: "center", color: "#006a4e", bold: true }),
    ],
  };
}

/** 2. Midnight Executive — dark header band with gold accents. */
function midnight(ctx: InvoiceTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "inter", size: 14, padding: 48 };
  return {
    v: 1,
    page,
    blocks: [
      heading("INVOICE\n{{invoice_no}}", { bg: "#111827", color: "#ffffff", padding: 30, radius: 8, size: 30, letterSpacing: 3, font: "montserrat" }),
      ...logo(ctx, 14, "right"),
      text("{{from_name}}  ·  {{from_email}}  ·  {{from_website}}", { color: "#c9a227", uppercase: true, letterSpacing: 1.2, size: 11, bold: true }),
      divider("#c9a227", 14, "solid", 3),
      table(
        [
          ["Billed to", "{{client_name}}"],
          ["Project", "{{title}}"],
          ["Issued", "{{issue_date}}"],
          ["Payment due", "{{due_date}}"],
        ],
        { borderWidth: 1, borderColor: "#e5e7eb", padding: 10 },
      ),
      spacer(6),
      items("#111827", {}, "Amount due"),
      spacer(10),
      heading("PAYMENT DETAILS", { size: 12, letterSpacing: 2.5, color: "#111827" }),
      divider("#c9a227", 10, "solid", 2),
      text("{{payment_info}}", { size: 13 }),
      text("{{notes}}", { size: 12, color: "#6b7280" }),
    ],
  };
}

/** 3. Minimal Mono — lots of white space, black and grey only. */
function minimal(ctx: InvoiceTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#111827", font: "noto-sans", size: 14, padding: 64 };
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 12),
      heading("Invoice", { size: 44, font: "playfair-display", bold: false }),
      text("{{invoice_no}}  —  {{issue_date}}", { color: "#6b7280", size: 13 }),
      spacer(18),
      table(
        [
          ["From", "{{from_name}}\n{{from_email}}"],
          ["To", "{{client_name}}\n{{client_email}}"],
          ["Due", "{{due_date}}"],
        ],
        { padding: 6 },
      ),
      spacer(14),
      items("#111827", { borderColor: "#f3f4f6" }, "Total"),
      spacer(24),
      divider("#e5e7eb"),
      text("{{payment_info}}", { size: 12, color: "#4b5563" }),
      text("{{notes}}", { size: 12, color: "#9ca3af" }),
    ],
  };
}

/** 4. Royal Gold — serif, cream paper, gold rules. */
function royal(ctx: InvoiceTemplateContext): Doc {
  const page: PageStyle = { bg: "#fffdf5", color: "#3b2f1e", font: "lora", size: 15, padding: 56 };
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 16, "center"),
      heading("{{from_name}}", { size: 26, align: "center", font: "playfair-display", color: "#7a5c12" }),
      text("{{from_address}}  ·  {{from_phone}}", { align: "center", size: 12, color: "#8a7a5c" }),
      divider("#c9a227", 60, "solid", 2),
      heading("I N V O I C E", { align: "center", size: 20, letterSpacing: 4, color: "#3b2f1e" }),
      text("{{invoice_no}}  ·  Issued {{issue_date}}  ·  Due {{due_date}}", { align: "center", size: 12, color: "#8a7a5c" }),
      spacer(10),
      table([["Prepared for", "{{client_name}}"], ["Regarding", "{{title}}"]], { borderWidth: 1, borderColor: "#e9dcb4", padding: 10, bg: "#fffaf0" }),
      spacer(6),
      items("#7a5c12", { borderColor: "#efe4c4" }),
      spacer(12),
      text("Payment details\n{{payment_info}}", { size: 13, bg: "#fff7e0", padding: 16, radius: 8 }),
      text("{{notes}}", { size: 13, italic: true, align: "center", color: "#8a7a5c" }),
    ],
  };
}

/** 5. Bangla — বাংলায় লেখা ইনভয়েস। */
function bangla(ctx: InvoiceTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "hind-siliguri", size: 15, padding: 52 };
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 16),
      heading("{{from_name}}", { size: 24, color: "#006a4e" }),
      text("{{from_phone}}  ·  {{from_email}}", { size: 12, color: "#6b7280" }),
      heading("ইনভয়েস / বিল", { bg: "#006a4e", color: "#ffffff", padding: 18, radius: 10, align: "center", size: 24 }),
      table(
        [
          ["ইনভয়েস নং", "{{invoice_no}}"],
          ["যাকে", "{{client_name}}"],
          ["বিষয়", "{{title}}"],
          ["তারিখ", "{{issue_date}}"],
          ["পরিশোধের শেষ দিন", "{{due_date}}"],
        ],
        { borderWidth: 1, borderColor: "#d1fae5", padding: 9 },
      ),
      spacer(6),
      { ...items("#006a4e", {}, "মোট দেয়"), descLabel: "বিবরণ", amountLabel: "টাকা" } as Block,
      spacer(10),
      heading("কীভাবে টাকা পাঠাবেন", { size: 16, color: "#006a4e" }),
      text("{{payment_info}}"),
      text("{{notes}}", { color: "#4b5563" }),
      text("ধন্যবাদ!", { align: "center", bold: true, color: "#cc2539", size: 18 }),
    ],
  };
}

/** 6. Creative Pop — bright colour blocks for designers and creators. */
function creative(ctx: InvoiceTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1e1b4b", font: "poppins", size: 14, padding: 48 };
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 14, "right"),
      heading("Hello {{client_name}},\nhere's your invoice ✦", { size: 30, color: "#7c3aed" }),
      text("{{title}}", { size: 16, color: "#db2777", bold: true }),
      table(META_ROWS, { bg: "#f5f3ff", radius: 12, padding: 10 }),
      spacer(6),
      items("#7c3aed", { borderColor: "#ede9fe" }, "Total"),
      spacer(10),
      text("How to pay\n{{payment_info}}", { bg: "#fdf2f8", padding: 18, radius: 14 }),
      text("{{notes}}", { color: "#6b7280" }),
      text("{{from_name}} · {{from_email}} · {{from_website}}", { align: "center", size: 12, color: "#7c3aed" }),
    ],
  };
}

const BUILDERS: Record<string, (ctx: InvoiceTemplateContext) => Doc> = { emerald, midnight, minimal, royal, bangla, creative };

export const INVOICE_TEMPLATES: TemplateMeta[] = [
  { id: "emerald", name: { bn: "এমারেল্ড ক্লাসিক", en: "Emerald Classic" }, desc: { bn: "সবুজ লেটারহেড, পরিষ্কার আর ফরমাল", en: "Green letterhead, clean and formal" } },
  { id: "midnight", name: { bn: "মিডনাইট এক্সিকিউটিভ", en: "Midnight Executive" }, desc: { bn: "গাঢ় হেডার, সোনালি টাচ", en: "Dark header with gold accents" } },
  { id: "minimal", name: { bn: "মিনিমাল", en: "Minimal Mono" }, desc: { bn: "সাদা-কালো, অনেক ফাঁকা জায়গা", en: "Black and white, lots of space" } },
  { id: "royal", name: { bn: "রয়্যাল গোল্ড", en: "Royal Gold" }, desc: { bn: "ক্রিম কাগজ, সেরিফ ফন্ট", en: "Cream paper, serif type" } },
  { id: "bangla", name: { bn: "বাংলা বিল", en: "Bangla Bill" }, desc: { bn: "পুরোটা বাংলায় লেখা", en: "Written in Bangla" } },
  { id: "creative", name: { bn: "ক্রিয়েটিভ পপ", en: "Creative Pop" }, desc: { bn: "রঙিন, ডিজাইনারদের জন্য", en: "Colourful, for creators" } },
];

export function isInvoiceTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

export function buildInvoiceTemplate(id: string, ctx: InvoiceTemplateContext): Doc | null {
  return isInvoiceTemplateId(id) ? BUILDERS[id](ctx) : null;
}
