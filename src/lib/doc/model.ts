/**
 * Free-form contract document made by the freelancer in the designer.
 * Stored as JSON in contracts.doc and rendered the same way on the web
 * (src/components/doc/doc-view.tsx) and in the PDF (src/lib/pdf/doc-pdf.tsx).
 * Sizes are CSS pixels on an A4 page 794 px wide.
 */

export const DOC_FONTS = [
  { id: "noto-sans", label: "Noto Sans", script: "latin" },
  { id: "inter", label: "Inter", script: "latin" },
  { id: "poppins", label: "Poppins", script: "latin" },
  { id: "montserrat", label: "Montserrat", script: "latin" },
  { id: "playfair-display", label: "Playfair Display", script: "latin" },
  { id: "merriweather", label: "Merriweather", script: "latin" },
  { id: "lora", label: "Lora", script: "latin" },
  { id: "source-serif", label: "Source Serif", script: "latin" },
  { id: "roboto-slab", label: "Roboto Slab", script: "latin" },
  { id: "dancing-script", label: "Dancing Script", script: "latin" },
  // Bengali fonts are only those the PDF engine shapes correctly (conjuncts
  // such as ক্ত, স্প, ক্ষ). Noto Sans Bengali is left out: its PDF output breaks.
  { id: "hind-siliguri", label: "হিন্দ শিলিগুড়ি", script: "bengali" },
  { id: "noto-serif-bengali", label: "নোটো সেরিফ বাংলা", script: "bengali" },
  { id: "tiro-bangla", label: "তিরো বাংলা", script: "bengali" },
  { id: "baloo-da-2", label: "বালু দা", script: "bengali" },
] as const;

export type FontId = (typeof DOC_FONTS)[number]["id"];
export const FONT_IDS = DOC_FONTS.map((f) => f.id) as FontId[];

/** Font for Bengali letters inside a Latin font, and for Latin letters inside a Bengali one. */
export const BENGALI_FALLBACK: FontId = "hind-siliguri";
export const LATIN_FALLBACK: FontId = "noto-sans";

export function docFont(id: string | undefined) {
  return DOC_FONTS.find((x) => x.id === id) ?? DOC_FONTS[0];
}

/** CSS font stack: the chosen font, then a font for the other script. */
export function fontStack(id: FontId): string {
  const f = docFont(id);
  const fallback = f.script === "bengali" ? LATIN_FALLBACK : BENGALI_FALLBACK;
  return `"doc-${f.id}", "doc-${fallback}", sans-serif`;
}

export type Align = "left" | "center" | "right" | "justify";

export interface BlockStyle {
  font?: FontId;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  align?: Align;
  color?: string;
  bg?: string;
  padding?: number;
  radius?: number;
  borderWidth?: number;
  borderColor?: string;
  lineHeight?: number;
  letterSpacing?: number;
  /** Full page width, edge to edge (a colour band or a cover image). On the first block it also reaches the top edge. */
  bleed?: boolean;
  /** Which sides get the border (default all): "left" makes a callout bar, "bottom" an underline rule. */
  borderSide?: BorderSide;
}

export type BorderSide = "all" | "left" | "top" | "bottom";

interface Base {
  id: string;
  style: BlockStyle;
}
export type HeadingBlock = Base & { type: "heading"; text: string };
export type TextBlock = Base & { type: "text"; text: string };
/** dot: bullets or plain numbers. check: a ticked circle before each point (a filled number when ordered). */
export const LIST_LOOKS = ["dot", "check"] as const;
export type ListLook = (typeof LIST_LOOKS)[number];
export type ListBlock = Base & {
  type: "list";
  items: string[];
  ordered: boolean;
  /** "dot" when not set. */
  look?: ListLook;
  /** Colour of the ticks and numbers. */
  accent?: string;
};
/** grid: a line around every cell. lines: only a hairline between the rows. */
export const TABLE_LOOKS = ["grid", "lines"] as const;
export type TableLook = (typeof TABLE_LOOKS)[number];
export type TableBlock = Base & {
  type: "table";
  rows: [string, string][];
  /** "grid" when not set. */
  look?: TableLook;
};
/** Drawn cover patterns (src/lib/doc/art.ts). */
export const ART_PATTERNS = ["tiles", "rings", "pills", "waves", "dots", "jamdani"] as const;
export type ArtPattern = (typeof ART_PATTERNS)[number];
/** A strip of cover art: `style.color` and `accent` on `style.bg`. */
export type ArtBlock = Base & { type: "art"; pattern: ArtPattern; height: number; accent: string };
export type ImageBlock = Base & { type: "image"; src: string; width: number };
export type DividerBlock = Base & { type: "divider"; lineStyle: "solid" | "dashed" | "dotted"; width: number };
export type SpacerBlock = Base & { type: "spacer"; height: number };
export type SignaturesBlock = Base & { type: "signatures"; leftLabel: string; rightLabel: string };
/** 1–4 cards side by side, each a small label over its text (key facts, stats, contact details). */
export type ColumnsBlock = Base & {
  type: "columns";
  cells: { label: string; text: string }[];
  /** Colour of the small labels. */
  accent: string;
};
/** box: a tinted total box. solid: filled header and total. line: numbered lines, a big total under a rule. */
export const ITEMS_LOOKS = ["box", "solid", "line"] as const;
export type ItemsLook = (typeof ITEMS_LOOKS)[number];
/** Invoices only: the invoice's lines and total, filled in from the invoice's data. */
export type ItemsBlock = Base & {
  type: "items";
  descLabel: string;
  amountLabel: string;
  totalLabel: string;
  /** Colour of the header rule and the total box. */
  accent: string;
  /** How the lines and the total are drawn; "box" when not set. */
  look?: ItemsLook;
};

/** Blocks that can go inside a row's columns. */
export type LeafBlock = HeadingBlock | TextBlock | ListBlock | TableBlock | ImageBlock | DividerBlock | SpacerBlock | ColumnsBlock | ArtBlock;
export type VAlign = "top" | "center" | "bottom";
/** One column of a row: its share of the width (any numbers; they are used as ratios) and its blocks. */
export interface RowColumn {
  width: number;
  blocks: LeafBlock[];
}
/** A section with 1–4 columns side by side, each holding its own blocks (a logo beside a title, text beside a photo). */
export type RowBlock = Base & { type: "row"; columns: RowColumn[]; gap: number; valign: VAlign };

export type Block = LeafBlock | SignaturesBlock | ItemsBlock | RowBlock;
export type BlockType = Block["type"];

export const LEAF_TYPES: readonly BlockType[] = ["heading", "text", "list", "table", "image", "divider", "spacer", "columns", "art"];
export const isLeaf = (b: Block): b is LeafBlock => LEAF_TYPES.includes(b.type);

/** Ready-made column widths for each column count. */
export const ROW_LAYOUTS: Record<number, number[][]> = {
  1: [[100]],
  2: [[50, 50], [33, 67], [67, 33], [25, 75], [75, 25], [20, 80], [80, 20]],
  3: [[33, 34, 33], [25, 50, 25], [50, 25, 25], [25, 25, 50]],
  4: [[25, 25, 25, 25]],
};

/** Every block, row children included (top-level order, children right after their row). */
export function flatBlocks(blocks: Block[]): Block[] {
  return blocks.flatMap((b): Block[] => (b.type === "row" ? [b, ...b.columns.flatMap((c) => c.blocks)] : [b]));
}

/** How many "[write this yourself]" gaps from the ready designs are still in the text. */
export function countBlanks(doc: Doc | null | undefined): number {
  const texts = flatBlocks(doc?.blocks ?? []).flatMap((b) => {
    if (b.type === "heading" || b.type === "text") return [b.text];
    if (b.type === "list") return b.items;
    if (b.type === "table") return b.rows.flat();
    if (b.type === "columns") return b.cells.flatMap((c) => [c.label, c.text]);
    return [];
  });
  return texts.reduce((n, s) => n + (s.match(/\[[^[\]]{3,}\]/g)?.length ?? 0), 0);
}

/** What a document is for: contracts are signed; invoices and proposals carry live data
 *  (price lines and {{fields}}). */
export type DocKind = "contract" | "invoice" | "proposal";

/** Invoices and proposals have an items block and {{fields}}; contracts have signatures. */
export const hasLiveData = (kind: DocKind) => kind !== "contract";

/** Live values for an invoice or proposal document: its lines, and the {{field}} placeholders. */
export interface InvoiceData {
  items: { description: string; amount: number }[];
  currency: "BDT" | "USD";
  total: number;
  /** Invoices: discount, VAT and part payments, shown around the total. */
  charges?: { subtotal: number; discount: number; vatPercent: number; vat: number; paid: number; balance: number };
  /** Invoices paid in full: the day the last of the money came in. */
  paidOn?: string;
  fields: Record<string, string>;
}

/** What the ready designs say while money is due, and once it has come in. */
const PAID_WORDS: [string, string][] = [
  ["How to pay\n{{payment_info}}", "Payment received\nPaid in full on {{paid_on}}"],
  ["কীভাবে টাকা পাঠাবেন\n{{payment_info}}", "পেমেন্ট পেয়েছি\nপুরো টাকা পরিশোধ হয়েছে: {{paid_on}}"],
  ["How to pay", "Payment received"],
  ["{{payment_info}}", "Paid in full on {{paid_on}}"],
  ["দিতে হবে", "পরিশোধ হয়েছে"],
  ["Total due", "Total paid"],
  ["Amount due", "Total paid"],
  ["মোট দেয়", "মোট পরিশোধ"],
];

const FIELD_RE = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** Replaces {{field}} placeholders with the invoice's values; unknown ones stay as typed. */
export function fillFields(text: string, data?: InvoiceData | null): string {
  if (!data) return text;
  if (data.paidOn) text = PAID_WORDS.find(([due]) => due === text.trim())?.[1].replace("{{paid_on}}", data.paidOn) ?? text;
  if (!text.includes("{{")) return text;
  return text
    .split("\n")
    .flatMap((line) => {
      if (!line.includes("{{")) return [line];
      let emptied = false;
      const filled = line.replace(FIELD_RE, (m, key: string) => {
        const v = data.fields[key];
        if (v === undefined) return m;
        if (!v.trim()) emptied = true;
        return v;
      });
      if (!emptied) return [filled];
      // A field was empty (e.g. no phone number): drop the separators it leaves behind,
      // and the whole line if nothing is left on it.
      const tidy = filled
        .replace(/(\s*[·|•,]\s*){2,}/g, "  ·  ")
        .replace(/^[\s·|•,]+|[\s·|•,:]+$/g, "");
      return tidy ? [tidy] : [];
    })
    .join("\n");
}

export interface PageStyle {
  bg: string;
  color: string;
  font: FontId;
  size: number;
  padding: number;
}

export interface Doc {
  v: 1;
  page: PageStyle;
  blocks: Block[];
}

export const PAGE_WIDTH = 794;

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function emptyDoc(kind: DocKind = "contract"): Doc {
  return {
    v: 1,
    page: { bg: "#ffffff", color: "#1f2937", font: "noto-sans", size: 15, padding: 56 },
    blocks: [newBlock(hasLiveData(kind) ? "items" : "signatures")],
  };
}

export function newBlock(type: BlockType, src = ""): Block {
  const id = uid();
  switch (type) {
    case "heading":
      return { id, type, text: "", style: { size: 28, bold: true, lineHeight: 1.25 } };
    case "text":
      return { id, type, text: "", style: { lineHeight: 1.6 } };
    case "list":
      return { id, type, items: [""], ordered: false, style: { lineHeight: 1.6 } };
    case "table":
      return { id, type, rows: [["", ""], ["", ""]], style: { borderWidth: 1, borderColor: "#d1d5db", padding: 8 } };
    case "image":
      return { id, type, src, width: 40, style: { align: "left", radius: 0 } };
    case "divider":
      return { id, type, lineStyle: "solid", width: 100, style: { color: "#d1d5db", borderWidth: 1 } };
    case "spacer":
      return { id, type, height: 32, style: {} };
    case "art":
      return { id, type, pattern: "tiles", height: 180, accent: "#e3c25a", style: { color: "#2f7d62", bg: "#0b3d2e", bleed: true } };
    case "signatures":
      return { id, type, leftLabel: "Freelancer", rightLabel: "Client", style: {} };
    case "columns":
      return {
        id,
        type,
        cells: [
          { label: "Label", text: "" },
          { label: "Label", text: "" },
          { label: "Label", text: "" },
        ],
        accent: "#006a4e",
        style: { bg: "#f8fafc", padding: 16, radius: 12, lineHeight: 1.45 },
      };
    case "row":
      return {
        id,
        type,
        columns: [
          { width: 50, blocks: [] },
          { width: 50, blocks: [] },
        ],
        gap: 24,
        valign: "center",
        style: {},
      };
    case "items":
      return {
        id,
        type,
        descLabel: "Description",
        amountLabel: "Amount",
        totalLabel: "Total due",
        accent: "#006a4e",
        style: {},
      };
  }
}

/** Plain text of the document (search, e-mail previews, fallback). */
export function docPlainText(doc: Doc): string {
  const out: string[] = [];
  for (const b of flatBlocks(doc.blocks)) {
    if (b.type === "heading" || b.type === "text") out.push(b.text);
    else if (b.type === "list") b.items.forEach((it, i) => out.push(`${b.ordered ? `${i + 1}.` : "-"} ${it}`));
    else if (b.type === "table") b.rows.forEach(([k, v]) => out.push(`${k}: ${v}`));
    else if (b.type === "columns") b.cells.forEach((c) => out.push(`${c.label}: ${c.text}`));
    else if (b.type === "signatures") out.push(`[Signatures: ${b.leftLabel} / ${b.rightLabel}]`);
    else if (b.type === "items") out.push("[Invoice items]");
  }
  return out.join("\n").trim();
}

/** JSON with sorted keys, so the same document always hashes the same. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export const SWATCHES = [
  "#111827", "#374151", "#6b7280", "#ffffff",
  "#006a4e", "#0b5240", "#c9a227", "#cc2539",
  "#1d4ed8", "#7c3aed", "#db2777", "#ea580c",
  "#fef3c7", "#ecfdf5", "#eff6ff", "#fdf2f8",
];
