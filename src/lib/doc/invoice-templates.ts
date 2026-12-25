/**
 * Ready-made invoice designs. Each is an ordinary document the user can change
 * freely in the designer. {{fields}} are filled in from each invoice, so the
 * same design works for every invoice.
 *
 * What they share: the money and the last day are the first things you see, one
 * strong colour, and wide margins. The top right corner stays free, because the
 * PAID / OVERDUE stamp lands there.
 */
import type { Block, BlockStyle, Doc, FontId, LeafBlock } from "@/lib/doc/model";
import { columns, divider, footerBand, heading, items, logoChip, PALETTES, row, spacer, text, type Palette } from "@/lib/doc/kit";
import type { TemplateMeta } from "@/lib/doc/templates";

export interface InvoiceTemplateContext {
  logo: string | null;
}

const page = (p: Palette, size = 14, padding = 56) => ({ bg: p.paper, color: p.ink, font: p.body, size, padding });

/** Small spaced capitals above something bigger. */
const label = (t: string, color: string, style: BlockStyle = {}) => text(t, { size: 11, bold: true, uppercase: true, letterSpacing: 2, color, ...style });

/** Top left: the logo with the sender's name and contact line beside it. */
function brand(ctx: InvoiceTemplateContext, o: { color: string; muted: string; font: FontId; size?: number; style?: BlockStyle }): Block {
  const name: LeafBlock[] = [
    heading("{{from_name}}", { size: o.size ?? 19, font: o.font, color: o.color, lineHeight: 1.25 }),
    text("{{from_email}}  ·  {{from_phone}}", { size: 12, color: o.muted, lineHeight: 1.4 }),
  ];
  const cols = ctx.logo
    ? [
        { width: 11, blocks: [logoChip(ctx.logo)] },
        { width: 63, blocks: name },
      ]
    : [{ width: 74, blocks: name }];
  // The empty last column is where the stamp goes.
  return row([...cols, { width: 26, blocks: [] }], { gap: 16, valign: "center" }, { padding: 0, ...o.style });
}

/** Who, from whom and for what. The client's column is the widest, so an e-mail address fits on one line. */
const people = (accent: string): Block => {
  const cell = (title: string, value: string) => columns([[title, value]], accent, { padding: 0, radius: 0, size: 14, lineHeight: 1.55 });
  return row([
    { width: 40, blocks: [cell("Billed to", "{{client_name}}\n{{client_email}}")] },
    { width: 32, blocks: [cell("From", "{{from_name}}\n{{from_address}}\n{{from_website}}")] },
    { width: 28, blocks: [cell("Project", "{{title}}")] },
  ]);
};

/** How to pay on a quiet card, with the note under it. */
const payment = (p: Palette, style: BlockStyle = {}): Block[] => [
  columns([["How to pay", "{{payment_info}}"]], p.accent, { bg: p.soft, color: p.ink, padding: 22, radius: 14, size: 14, lineHeight: 1.6, ...style }),
  text("{{notes}}", { size: 13, color: p.muted }),
];

/** 1. Emerald: a deep green cover, gold figures. */
function emerald(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.emerald;
  const band = { bleed: true, bg: p.band } as const;
  const gold = "#e3c25a";
  const pale = "#b9d0c6";
  return {
    v: 1,
    page: page(p),
    blocks: [
      spacer(44, band),
      brand(ctx, { color: p.onBand, muted: pale, font: "inter", style: band }),
      spacer(44, band),
      row(
        [
          {
            width: 50,
            blocks: [
              heading("Invoice", { size: 68, font: p.display, color: p.onBand, bold: false, lineHeight: 1 }),
              text("{{invoice_no}}", { size: 14, color: pale }),
            ],
          },
          {
            width: 50,
            blocks: [
              label("Amount due", gold, { align: "right" }),
              heading("{{amount_due}}", { size: 42, color: gold, align: "right", lineHeight: 1 }),
              text("Due {{due_date}}", { size: 14, color: p.onBand, align: "right" }),
            ],
          },
        ],
        { valign: "bottom" },
        { ...band, padding: 0 },
      ),
      spacer(34, band),
      spacer(20),
      people("#8a6d12"),
      spacer(12),
      items(p.band, { total: "Total" }, { borderColor: p.line, padding: 14 }, "solid"),
      spacer(12),
      ...payment({ ...p, accent: "#8a6d12" }),
      ...footerBand(p, "Thank you for your business   ·   Issued {{issue_date}}"),
    ],
  };
}

/** 2. Cobalt: white paper around one electric blue card that holds the money. */
function cobalt(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.cobalt;
  const pale = "#cfd8ff";
  return {
    v: 1,
    page: page(p, 14, 52),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted, font: p.display }),
      spacer(16),
      row(
        [
          {
            width: 60,
            blocks: [
              label("Amount due", pale),
              heading("{{amount_due}}", { size: 58, font: p.display, color: p.onBand, lineHeight: 1.05, letterSpacing: -1 }),
              text("Please pay by {{due_date}}", { size: 15, color: p.onBand }),
            ],
          },
          {
            width: 40,
            blocks: [
              columns([["Invoice", "{{invoice_no}}"]], pale, { padding: 0, radius: 0, bold: true, size: 15, color: p.onBand }),
              columns([["Issued", "{{issue_date}}"]], pale, { padding: 0, radius: 0, bold: true, size: 15, color: p.onBand }),
            ],
          },
        ],
        { valign: "center" },
        { bg: p.band, padding: 38, radius: 26 },
      ),
      spacer(18),
      people(p.accent),
      spacer(12),
      items(p.band, { total: "Total" }, { borderColor: p.line, padding: 14 }, "line"),
      spacer(12),
      ...payment(p, { radius: 18 }),
    ],
  };
}

/** 3. Midnight: the whole sheet is dark, details in champagne. */
function midnight(ctx: InvoiceTemplateContext): Doc {
  const p: Palette = { ...PALETTES.midnight, paper: "#10162a", ink: "#f4f0e6", muted: "#a5adc2", soft: "#1b2340", line: "#2c3555", accent: "#dfc07f" };
  return {
    v: 1,
    page: page(p, 14, 60),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted, font: "inter" }),
      spacer(36),
      heading("Invoice", { size: 92, font: p.display, bold: false, color: p.accent, lineHeight: 1 }),
      spacer(8),
      divider(p.accent),
      columns(
        [
          ["Number", "{{invoice_no}}"],
          ["Issued", "{{issue_date}}"],
          ["Due", "{{due_date}}"],
          ["Amount due", "{{amount_due}}"],
        ],
        p.accent,
        { padding: 0, radius: 0, size: 15, bold: true },
      ),
      spacer(16),
      people(p.accent),
      spacer(12),
      items(p.accent, { total: "Total" }, { borderColor: p.line, padding: 14 }, "solid"),
      spacer(12),
      ...payment(p, { radius: 6 }),
    ],
  };
}

/** 4. Minimal: black type on white, nothing else. */
function minimal(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.mono;
  const flat = { padding: 0, radius: 0 } as const;
  return {
    v: 1,
    page: page(p, 14, 60),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted, font: "inter", size: 16 }),
      spacer(28),
      heading("Invoice", { size: 118, font: "inter", color: p.ink, lineHeight: 0.95, letterSpacing: -6 }),
      spacer(14),
      divider(p.ink, 100, 2),
      columns(
        [
          ["Number", "{{invoice_no}}"],
          ["Issued", "{{issue_date}}"],
          ["Pay by", "{{due_date}}"],
        ],
        p.muted,
        { ...flat, size: 15, bold: true },
      ),
      spacer(4),
      divider("#c9c9ce"),
      people(p.muted),
      spacer(12),
      items(p.ink, { total: "Amount" }, { borderColor: p.line, padding: 14 }, "line"),
      spacer(12),
      divider(p.ink, 100, 2),
      columns([["How to pay", "{{payment_info}}"]], p.muted, { ...flat, size: 14, lineHeight: 1.6 }),
      text("{{notes}}", { size: 13, color: p.muted }),
    ],
  };
}

/** 5. Royal: a centred letterhead on ivory paper with gold rules. */
function royal(ctx: InvoiceTemplateContext): Doc {
  const p: Palette = { ...PALETTES.ivory, paper: "#fdfaf3", accent: "#94702b", display: "playfair-display" };
  const mid = { align: "center" } as const;
  return {
    v: 1,
    page: page(p, 14, 64),
    blocks: [
      ...(ctx.logo ? [logoChip(ctx.logo, 13, { align: "center", bg: undefined, padding: 0 })] : []),
      heading("{{from_name}}", { ...mid, size: 34, font: p.display, color: p.ink }),
      text("{{from_address}}  ·  {{from_phone}}  ·  {{from_email}}", { ...mid, size: 12, color: p.muted }),
      divider(p.accent, 100, 3),
      divider(p.accent, 100, 1),
      spacer(14),
      text("Invoice {{invoice_no}}", { ...mid, size: 18, italic: true, font: p.display, color: p.accent }),
      heading("{{amount_due}}", { ...mid, size: 60, font: p.display, bold: false, color: p.ink, lineHeight: 1.05 }),
      text("Issued {{issue_date}}   ·   Due {{due_date}}", { ...mid, size: 14, color: p.muted }),
      spacer(18),
      columns(
        [
          ["Billed to", "{{client_name}}\n{{client_email}}"],
          ["For", "{{title}}"],
        ],
        p.accent,
        { ...mid, padding: 18, radius: 0, borderWidth: 1, borderColor: p.line, size: 14, lineHeight: 1.55 },
      ),
      spacer(12),
      items(p.accent, { total: "Total" }, { borderColor: p.line, padding: 14 }, "line"),
      spacer(12),
      columns([["How to pay", "{{payment_info}}"]], p.accent, { ...mid, bg: p.soft, padding: 22, radius: 0, size: 14, lineHeight: 1.6 }),
      text("{{notes}}", { ...mid, size: 15, italic: true, font: p.display, color: p.muted }),
    ],
  };
}

/** 6. Coral: a light page that ends in one bold band with the money and how to pay it. */
function coral(ctx: InvoiceTemplateContext): Doc {
  const p = PALETTES.coral;
  const pale = "#ffd9cc";
  return {
    v: 1,
    page: page(p, 14, 56),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted, font: p.display }),
      spacer(28),
      heading("Invoice", { size: 72, font: p.display, color: p.accent, lineHeight: 1, letterSpacing: -2 }),
      spacer(8),
      columns(
        [
          ["Number", "{{invoice_no}}"],
          ["Issued", "{{issue_date}}"],
          ["Due", "{{due_date}}"],
        ],
        p.accent,
        { bg: p.soft, padding: 18, radius: 14, size: 15, bold: true },
      ),
      spacer(12),
      people(p.accent),
      spacer(12),
      items(p.ink, { total: "Total" }, { borderColor: p.line, padding: 14 }, "line"),
      text("{{notes}}", { size: 13, color: p.muted }),
      spacer(20),
      row(
        [
          {
            width: 52,
            blocks: [label("Amount due", pale), heading("{{amount_due}}", { size: 50, font: p.display, color: p.onBand, lineHeight: 1.05, letterSpacing: -1 })],
          },
          { width: 48, blocks: [columns([["How to pay", "{{payment_info}}"]], pale, { padding: 0, radius: 0, size: 14, lineHeight: 1.6, color: p.onBand })] },
        ],
        { valign: "center", gap: 28 },
        { bleed: true, bg: p.band, padding: 40 },
      ),
    ],
  };
}

/** 7. Creative: violet and lime, and it greets the client by name. */
function creative(ctx: InvoiceTemplateContext): Doc {
  const p: Palette = { ...PALETTES.violet, band: "#4a1fa3", accent: "#6d28d9" };
  const lime = "#d8fb4b";
  const band = { bleed: true, bg: p.band } as const;
  return {
    v: 1,
    page: page(p),
    blocks: [
      spacer(40, band),
      brand(ctx, { color: p.onBand, muted: "#d3c4f5", font: p.display, style: band }),
      spacer(40, band),
      heading("Hello {{client_name}},\nhere’s your invoice", {
        ...band,
        padding: 0,
        size: 48,
        font: p.display,
        color: p.onBand,
        lineHeight: 1.15,
        letterSpacing: -1,
      }),
      spacer(30, band),
      spacer(8, { bleed: true, bg: lime }),
      columns(
        [
          ["Amount due", "{{amount_due}}"],
          ["Due", "{{due_date}}"],
          ["Issued", "{{issue_date}}"],
          ["Invoice", "{{invoice_no}}"],
        ],
        p.band,
        { bleed: true, bg: lime, color: "#1b1033", padding: 10, bold: true, size: 15 },
      ),
      spacer(20),
      people(p.accent),
      spacer(12),
      items(p.band, { total: "Total" }, { borderColor: p.line, padding: 14, radius: 14 }, "solid"),
      spacer(12),
      ...payment(p, { radius: 20 }),
    ],
  };
}

/** 8. Bangla: বাংলায় লেখা বিল। */
function bangla(ctx: InvoiceTemplateContext): Doc {
  const p: Palette = { ...PALETTES.bangla, band: "#8a1526", accent: "#a3172c", soft: "#fdf4ec", line: "#f0dfd6", ink: "#2a1517", muted: "#7d6163" };
  const band = { bleed: true, bg: p.band } as const;
  const gold = "#ffc857";
  const pale = "#f3cfd2";
  return {
    v: 1,
    page: page(p, 15),
    blocks: [
      spacer(40, band),
      brand(ctx, { color: p.onBand, muted: pale, font: p.body, style: band }),
      spacer(36, band),
      row(
        [
          {
            width: 50,
            blocks: [
              heading("ইনভয়েস", { size: 60, font: p.display, bold: false, color: p.onBand, lineHeight: 1.2 }),
              text("{{invoice_no}}", { size: 15, color: pale }),
            ],
          },
          {
            width: 50,
            blocks: [
              text("দিতে হবে", { size: 15, bold: true, color: gold, align: "right" }),
              heading("{{amount_due}}", { size: 42, color: gold, align: "right", lineHeight: 1 }),
              text("শেষ দিন: {{due_date}}", { size: 15, color: p.onBand, align: "right" }),
            ],
          },
        ],
        { valign: "bottom" },
        { ...band, padding: 0 },
      ),
      spacer(30, band),
      spacer(18),
      columns(
        [
          ["যাকে", "{{client_name}}\n{{client_email}}"],
          ["কাজ", "{{title}}"],
          ["তারিখ", "{{issue_date}}"],
        ],
        p.accent,
        { padding: 0, radius: 0, size: 16, lineHeight: 1.55 },
      ),
      spacer(12),
      items(p.band, { desc: "বিবরণ", amount: "টাকা", total: "মোট" }, { borderColor: p.line, padding: 14 }, "solid"),
      spacer(12),
      text("কীভাবে টাকা পাঠাবেন\n{{payment_info}}", { bg: p.soft, padding: 22, radius: 14 }),
      text("{{notes}}", { size: 14, color: p.muted }),
      ...footerBand(p, "ধন্যবাদ!   ·   {{from_name}}"),
    ],
  };
}

const BUILDERS: Record<string, (ctx: InvoiceTemplateContext) => Doc> = { emerald, cobalt, midnight, minimal, royal, coral, creative, bangla };

export const INVOICE_TEMPLATES: TemplateMeta[] = [
  { id: "emerald", name: { bn: "এমারেল্ড", en: "Emerald" }, desc: { bn: "গাঢ় সবুজ, সোনালি টাকা", en: "Deep green, gold figures" } },
  { id: "cobalt", name: { bn: "কোবাল্ট", en: "Cobalt" }, desc: { bn: "নীল কার্ডে বড় করে টাকা", en: "The money on one blue card" } },
  { id: "midnight", name: { bn: "মিডনাইট", en: "Midnight" }, desc: { bn: "পুরো কালচে কাগজ, শ্যাম্পেন", en: "A dark sheet with champagne" } },
  { id: "minimal", name: { bn: "মিনিমাল", en: "Minimal" }, desc: { bn: "সাদা-কালো, বিশাল হরফ", en: "Black and white, huge type" } },
  { id: "royal", name: { bn: "রয়্যাল", en: "Royal" }, desc: { bn: "আইভরি কাগজ, মাঝখানে লেখা", en: "Ivory paper, centred" } },
  { id: "coral", name: { bn: "কোরাল", en: "Coral" }, desc: { bn: "নিচে রঙিন পেমেন্ট ব্যান্ড", en: "Ends in a bold payment band" } },
  { id: "creative", name: { bn: "ক্রিয়েটিভ", en: "Creative" }, desc: { bn: "বেগুনি-লেবু, নাম ধরে সম্ভাষণ", en: "Violet and lime, says hello" } },
  { id: "bangla", name: { bn: "বাংলা বিল", en: "Bangla bill" }, desc: { bn: "পুরোটা বাংলায় লেখা", en: "Written in Bangla" } },
];

export function isInvoiceTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

export function buildInvoiceTemplate(id: string, ctx: InvoiceTemplateContext): Doc | null {
  return isInvoiceTemplateId(id) ? BUILDERS[id](ctx) : null;
}
