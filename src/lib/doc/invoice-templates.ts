/**
 * Ready-made invoice designs. Each is an ordinary document the user can change
 * freely in the designer. {{fields}} are filled in from each invoice, so the
 * same design works for every invoice.
 */
import type { Block, Doc } from "@/lib/doc/model";
import {
  callout,
  columns,
  coverBand,
  divider,
  facts,
  footerBand,
  heading,
  items,
  logoBlock,
  PALETTES,
  spacer,
  text,
  type Palette,
} from "@/lib/doc/kit";
import type { TemplateMeta } from "@/lib/doc/templates";

export interface InvoiceTemplateContext {
  logo: string | null;
}

const META: [string, string][] = [
  ["Invoice no.", "{{invoice_no}}"],
  ["Issued", "{{issue_date}}"],
  ["Due", "{{due_date}}"],
];
const page = (p: Palette, size = 14, padding = 52) => ({ bg: p.paper, color: p.ink, font: p.body, size, padding });

/** Bill-to / from cards, the lines, and how to pay — shared by the English designs. */
function body(p: Palette, opts: { total?: string } = {}): Block[] {
  return [
    columns(
      [
        ["Billed to", "{{client_name}}\n{{client_email}}"],
        ["From", "{{from_name}}\n{{from_email}}"],
        ["Project", "{{title}}"],
      ],
      p.accent,
      { padding: 0, size: 13, color: p.ink },
    ),
    divider(p.line),
    items(p.band, { total: opts.total ?? "Total due" }, { borderColor: p.line }),
    spacer(6),
    callout(p, "How to pay\n{{payment_info}}", { size: 13, color: p.ink }),
    text("{{notes}}", { size: 12, color: p.muted, italic: true }),
  ];
}

/** 1. Emerald & Gold — green cover band, gold labels. */
function emerald(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.emerald;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...coverBand(p, { overline: "{{from_name}}", title: "Invoice", subtitle: "{{invoice_no}}  ·  {{status}}", titleSize: 40 }),
      ...logoBlock(ctx.logo, 14, "right"),
      facts(p, META),
      ...body(p),
      ...footerBand(p, "Thank you for your business   ·   {{from_phone}}   ·   {{from_website}}"),
    ],
  };
}

/** 2. Midnight Executive — navy band, champagne details. */
function midnight(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.midnight;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...coverBand(p, { overline: "Invoice  ·  {{invoice_no}}", title: "{{from_name}}", subtitle: "{{from_email}}  ·  {{from_website}}", titleSize: 30 }),
      ...logoBlock(ctx.logo, 14, "right"),
      facts(p, [...META.slice(1), ["Amount due", "{{balance}}"]]),
      ...body(p, { total: "Amount due" }),
      ...footerBand(p, "Payment due {{due_date}}   ·   {{from_phone}}"),
    ],
  };
}

/** 3. Minimal Mono — lots of white space, black and grey only. */
function minimal(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.mono;
  return {
    v: 1,
    page: page(p, 14, 64),
    blocks: [
      ...logoBlock(ctx.logo, 12),
      heading("Invoice", { size: 52, font: "playfair-display", bold: false, color: p.ink, lineHeight: 1.05 }),
      text("{{invoice_no}}   —   {{status}}", { color: p.muted, size: 13, letterSpacing: 1 }),
      spacer(14),
      columns(META, p.muted, { padding: 0, size: 13, bold: true, borderWidth: 1, borderSide: "top", borderColor: "#111111" }),
      spacer(8),
      ...body(p, { total: "Total" }),
    ],
  };
}

/** 4. Royal Gold — warm ivory paper, serif type, gold rules. */
function royal(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.ivory;
  return {
    v: 1,
    page: page(p, 15, 56),
    blocks: [
      ...logoBlock(ctx.logo, 14, "center"),
      heading("{{from_name}}", { size: 28, align: "center", font: "playfair-display", color: p.ink }),
      text("{{from_address}}  ·  {{from_phone}}", { align: "center", size: 12, color: p.muted }),
      divider(p.accent, 40, 2),
      text("I N V O I C E", { align: "center", size: 13, bold: true, letterSpacing: 6, color: p.accent }),
      spacer(6),
      facts(p, META, { bg: "#ffffff", borderWidth: 1, borderColor: p.line }),
      ...body(p),
      text("With thanks.", { align: "center", italic: true, font: "playfair-display", size: 18, color: p.ink }),
    ],
  };
}

/** 5. Bangla — বাংলায় লেখা ইনভয়েস। */
function bangla(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.bangla;
  return {
    v: 1,
    page: page(p, 15),
    blocks: [
      ...coverBand(p, { overline: "{{from_name}}", title: "ইনভয়েস / বিল", subtitle: "{{invoice_no}}", titleSize: 34 }),
      ...logoBlock(ctx.logo, 14, "right"),
      facts(p, [["ইনভয়েস নং", "{{invoice_no}}"], ["তারিখ", "{{issue_date}}"], ["শেষ দিন", "{{due_date}}"]]),
      columns(
        [
          ["যাকে", "{{client_name}}\n{{client_email}}"],
          ["বিষয়", "{{title}}"],
        ],
        p.accent,
        { padding: 0, size: 14 },
      ),
      divider(p.line),
      items(p.band, { desc: "বিবরণ", amount: "টাকা", total: "মোট দেয়" }, { borderColor: p.line }),
      callout(p, "কীভাবে টাকা পাঠাবেন\n{{payment_info}}"),
      text("{{notes}}", { color: p.muted }),
      ...footerBand(p, "ধন্যবাদ!   ·   {{from_phone}}   ·   {{from_email}}"),
    ],
  };
}

/** 6. Creative Pop — violet band, pink details, friendly words. */
function creative(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.violet;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...coverBand(p, { overline: "{{invoice_no}}  ✦", title: "Hello {{client_name}},\nhere's your invoice", titleSize: 30 }),
      ...logoBlock(ctx.logo, 12, "right"),
      facts(p, META, { radius: 16 }),
      ...body(p, { total: "Total" }),
      ...footerBand(p, "{{from_name}}   ·   {{from_email}}   ·   {{from_website}}"),
    ],
  };
}

const BUILDERS: Record<string, (ctx: InvoiceTemplateContext) => Doc> = { emerald, midnight, minimal, royal, bangla, creative };

export const INVOICE_TEMPLATES: TemplateMeta[] = [
  { id: "emerald", name: { bn: "এমারেল্ড গোল্ড", en: "Emerald & Gold" }, desc: { bn: "সবুজ কভার, সোনালি টাচ", en: "Green cover, gold details" } },
  { id: "midnight", name: { bn: "মিডনাইট এক্সিকিউটিভ", en: "Midnight Executive" }, desc: { bn: "নেভি ব্যান্ড, শ্যাম্পেন রং", en: "Navy band, champagne details" } },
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
