/**
 * The document format Claude writes through the MCP tools: the same blocks as
 * the designer, but friendlier (no ids needed, table rows as objects, a `logo`
 * block, images by URL) and converted to/from the stored `Doc`.
 */
import { z } from "zod";
import {
  ART_PATTERNS,
  emptyDoc,
  flatBlocks,
  FONT_IDS,
  hasLiveData,
  ITEMS_LOOKS,
  LIST_LOOKS,
  newBlock,
  TABLE_LOOKS,
  uid,
  type Block,
  type BlockStyle,
  type Doc,
  type DocKind,
  type LeafBlock,
} from "@/lib/doc/model";
import { blockStyleSchema, validateDoc } from "@/lib/doc/schema";
import { imageUrlToDataUrl } from "@/lib/mcp/remote-image";

const fontIds = FONT_IDS as [string, ...string[]];
const color = z.string().regex(/^(#[0-9a-fA-F]{6}|transparent)$/, "use #rrggbb or transparent");
const id = z.string().regex(/^[a-z0-9]{4,24}$/).optional().describe("Keep the id from get_* when editing; omit for new blocks.");
const style = blockStyleSchema
  .optional()
  .describe(
    "Optional look of this block. font: a font id; size: px; bold/italic/underline/uppercase; align: left|center|right|justify; " +
      "color: text colour; bg: background colour; padding, radius, borderWidth (px); borderColor; " +
      "borderSide: all|left|top|bottom (left = callout bar, bottom = underline rule); lineHeight (e.g. 1.6); letterSpacing (px); " +
      "bleed: true = full page width, edge to edge (cover bands, footer bands, cover photos; on the first block it also reaches the top edge). " +
      "Colours are #rrggbb.",
  );

// Blocks that can also go inside a row's columns.
const leafInputs = [
  z.object({ type: z.literal("heading"), id, style, text: z.string().max(2000).describe("Use \\n for a line break.") }),
  z.object({ type: z.literal("text"), id, style, text: z.string().max(20000).describe("Paragraph text. Use \\n for line breaks.") }),
  z.object({
    type: z.literal("list"),
    id,
    style,
    items: z.array(z.string().max(2000)).min(1).max(200),
    ordered: z.boolean().optional().describe("true = 1. 2. 3., false = bullets (default)"),
    look: z.enum(LIST_LOOKS).optional().describe("check = a ticked circle before each point (a filled number when ordered); dot = plain (default)"),
    accent: color.optional().describe("Colour of the ticks and numbers"),
  }),
  z.object({
    type: z.literal("table"),
    id,
    style,
    rows: z
      .array(z.object({ label: z.string().max(500), value: z.string().max(4000) }))
      .min(1)
      .max(200)
      .describe("Two-column table: bold label on the left, value on the right (fees, milestones, dates, timeline)."),
    look: z.enum(TABLE_LOOKS).optional().describe("lines = only a hairline between rows (looks best); grid = a box around every cell (default)"),
  }),
  z.object({
    type: z.literal("art"),
    id,
    style,
    pattern: z.enum(ART_PATTERNS).describe("tiles = geometric shapes, rings = rising sun, pills = rounded bars, waves = flowing lines, dots = halftone, jamdani = woven Bangladeshi motif"),
    height: z.number().min(20).max(700).optional().describe("px, default 180"),
    accent: color.optional().describe("Second colour; style.color is the first, style.bg what lies behind. style.bleed = edge to edge."),
  }),
  z.object({
    type: z.literal("columns"),
    id,
    style,
    cells: z
      .array(z.object({ label: z.string().max(200), text: z.string().max(2000) }))
      .min(1)
      .max(4)
      .describe("1–4 cards side by side: a small coloured label over its text. For key facts, stats, packages, contact details."),
    accent: color.optional().describe("Colour of the small labels (default #006a4e)."),
  }),
  z.object({
    type: z.literal("image"),
    id,
    style,
    src: z.string().max(900_000).optional().describe('PNG/JPEG data URL, or "keep" to keep the existing image of this block id.'),
    url: z
      .string()
      .url()
      .max(2000)
      .optional()
      .describe("Or a public https link to a PNG/JPEG/WebP image; the server downloads and stores it. Use src or url."),
    width: z.number().min(5).max(100).optional().describe("Width in % of the page (default 40; 100 with style.bleed = full-width cover)."),
  }),
  z.object({
    type: z.literal("logo"),
    style,
    width: z.number().min(5).max(100).optional().describe("Width in % (default 22). Uses the logo from the user's Settings."),
  }),
  z.object({
    type: z.literal("divider"),
    id,
    style,
    line_style: z.enum(["solid", "dashed", "dotted"]).optional(),
    width: z.number().min(5).max(100).optional().describe("Width in % (default 100). style.color = line colour, style.borderWidth = thickness."),
  }),
  z.object({
    type: z.literal("spacer"),
    id,
    style: z
      .object({ bleed: z.boolean().optional(), bg: color.optional() })
      .optional()
      .describe("Optional: { bleed: true, bg } makes it part of a full-width colour band (top/bottom space of a cover band)."),
    height: z.number().min(2).max(600).optional().describe("px, default 32"),
  }),
] as const;
const leafInput = z.discriminatedUnion("type", [...leafInputs]);
type LeafInput = z.infer<typeof leafInput>;

export const blockInput = z.discriminatedUnion("type", [
  ...leafInputs,
  z.object({
    type: z.literal("row"),
    id,
    style,
    columns: z
      .array(
        z.object({
          width: z.number().min(1).max(100).optional().describe("Share of the row's width (used as a ratio), default equal"),
          blocks: z.array(leafInput).max(100).describe("This column's blocks, top to bottom (any block except row, signatures, items)"),
        }),
      )
      .min(1)
      .max(4)
      .describe("1–4 columns side by side, like an Elementor section."),
    gap: z.number().min(0).max(120).optional().describe("px between columns, default 24"),
    valign: z.enum(["top", "center", "bottom"]).optional().describe("Vertical alignment of the columns, default center"),
  }),
  z.object({
    type: z.literal("signatures"),
    id,
    style,
    left_label: z.string().max(80).optional().describe('Contracts only. Default "Freelancer"'),
    right_label: z.string().max(80).optional().describe('Default "Client"'),
  }),
  z.object({
    type: z.literal("items"),
    id,
    style,
    desc_label: z.string().max(80).optional().describe('Proposals and invoices only. Header of the description column, default "Description"'),
    amount_label: z.string().max(80).optional().describe('Default "Amount"'),
    total_label: z.string().max(80).optional().describe('Default "Total due" (invoice) / "Total investment" (proposal)'),
    accent: color.optional().describe("Colour of the header rule and the total box"),
    look: z.enum(ITEMS_LOOKS).optional().describe("box = tinted total box (default), solid = filled header and total, line = numbered lines and one big total under a rule"),
  }),
]);
export type BlockInput = z.infer<typeof blockInput>;

export const pageInput = z
  .object({
    bg: color.optional().describe("Page background colour, default #ffffff (try warm ivory #fbf8f2 or a soft tint for a premium feel)"),
    color: color.optional().describe("Default text colour, default #1f2937"),
    font: z.enum(fontIds).optional().describe("Default body font id, default noto-sans"),
    size: z.number().min(8).max(40).optional().describe("Default text size in px, default 15"),
    padding: z.number().min(0).max(150).optional().describe("Page margin in px, default 56"),
  })
  .optional();
export type PageInput = z.infer<typeof pageInput>;

/** Builds a valid stored document of this kind from Claude's input. */
export async function buildDoc(
  kind: DocKind,
  page: PageInput,
  blocks: BlockInput[],
  opts: { logo: string | null; previous?: Doc | null },
): Promise<{ doc: Doc } | { error: string }> {
  const live = hasLiveData(kind);
  const sigCount = blocks.filter((b) => b.type === "signatures").length;
  const itemsCount = blocks.filter((b) => b.type === "items").length;
  if (live && sigCount) return { error: `${kind}s have no signatures block (the client accepts or pays online).` };
  if (!live && itemsCount) return { error: "the items block (price lines and total) is for proposals and invoices, not contracts." };
  if (sigCount > 1) return { error: "Use at most one signatures block." };
  if (itemsCount > 1) return { error: "Use at most one items block." };

  const oldImages = new Map(
    flatBlocks(opts.previous?.blocks ?? [])
      .filter((b) => b.type === "image")
      .map((b) => [b.id, (b as { src: string }).src]),
  );
  const seen = new Set<string>();
  const newId = (want: string | undefined, fallback: string) => {
    let blockId = want && !seen.has(want) ? want : fallback;
    if (seen.has(blockId)) blockId = uid();
    seen.add(blockId);
    return blockId;
  };

  /** One block that can also sit in a column. */
  async function leaf(b: LeafInput, where: string): Promise<LeafBlock | { error: string }> {
    if (b.type === "logo") {
      if (!opts.logo) return { error: `${where}: the user has no logo yet (they can add one in Settings). Leave the logo out.` };
      const base = newBlock("image", opts.logo) as Extract<Block, { type: "image" }>;
      return { ...base, width: b.width ?? 22, style: { ...base.style, ...b.style } as BlockStyle };
    }
    const base = newBlock(b.type);
    const blockId = newId(b.id, base.id);
    // Checked again by validateDoc below.
    const st = { ...base.style, ...("style" in b ? b.style : undefined) } as BlockStyle;
    switch (b.type) {
      case "heading":
      case "text":
        return { id: blockId, type: b.type, text: b.text, style: st };
      case "list":
        return { id: blockId, type: "list", items: b.items, ordered: b.ordered ?? false, ...(b.look ? { look: b.look } : {}), ...(b.accent ? { accent: b.accent } : {}), style: st };
      case "table":
        return { id: blockId, type: "table", rows: b.rows.map((r) => [r.label, r.value] as [string, string]), ...(b.look ? { look: b.look } : {}), style: st };
      case "art":
        return { id: blockId, type: "art", pattern: b.pattern, height: b.height ?? 180, accent: b.accent ?? "#e3c25a", style: st };
      case "columns":
        return { id: blockId, type: "columns", cells: b.cells, accent: b.accent ?? "#006a4e", style: st };
      case "image": {
        let src: string | undefined;
        if (b.url) {
          try {
            src = await imageUrlToDataUrl(b.url);
          } catch (e) {
            return { error: `${where}: ${(e as Error).message}. Pick another image link or leave the image out.` };
          }
        } else if (b.src === "keep") {
          src = oldImages.get(b.id ?? "");
          if (!src) return { error: `${where}: "keep" needs the id of an existing image block.` };
        } else {
          src = b.src;
        }
        if (!src) return { error: `${where}: give the image a url (https link) or src.` };
        return { id: blockId, type: "image", src, width: b.width ?? 40, style: st };
      }
      case "divider":
        return { id: blockId, type: "divider", lineStyle: b.line_style ?? "solid", width: b.width ?? 100, style: st };
      case "spacer":
        return { id: blockId, type: "spacer", height: b.height ?? 32, style: b.style ?? {} };
    }
    return { error: `${where}: a ${(b as { type: string }).type} block cannot go inside a column.` };
  }

  const out: Block[] = [];
  for (const [i, b] of blocks.entries()) {
    if (b.type === "row") {
      const base = newBlock("row");
      const columns = [];
      for (const [c, col] of b.columns.entries()) {
        const list: LeafBlock[] = [];
        for (const [j, x] of col.blocks.entries()) {
          const made = await leaf(x, `blocks[${i}].columns[${c}].blocks[${j}]`);
          if ("error" in made) return made;
          list.push(made);
        }
        columns.push({ width: col.width ?? Math.round(100 / b.columns.length), blocks: list });
      }
      out.push({ id: newId(b.id, base.id), type: "row", columns, gap: b.gap ?? 24, valign: b.valign ?? "center", style: (b.style ?? {}) as BlockStyle });
    } else if (b.type === "signatures") {
      out.push({
        id: newId(b.id, uid()),
        type: "signatures",
        leftLabel: b.left_label ?? "Freelancer",
        rightLabel: b.right_label ?? "Client",
        style: (b.style ?? {}) as BlockStyle,
      });
    } else if (b.type === "items") {
      const def = newBlock("items") as Extract<Block, { type: "items" }>;
      out.push({
        id: newId(b.id, def.id),
        type: "items",
        descLabel: b.desc_label ?? def.descLabel,
        amountLabel: b.amount_label ?? def.amountLabel,
        totalLabel: b.total_label ?? (kind === "proposal" ? "Total investment" : def.totalLabel),
        accent: b.accent ?? def.accent,
        ...(b.look ? { look: b.look } : {}),
        style: (b.style ?? {}) as BlockStyle,
      });
    } else {
      const made = await leaf(b, `blocks[${i}]`);
      if ("error" in made) return made;
      out.push(made);
    }
  }
  if (!live && sigCount === 0) out.push(newBlock("signatures"));
  if (live && itemsCount === 0) out.push(newBlock("items"));

  const defaults = emptyDoc(kind).page;
  const doc = { v: 1 as const, page: { ...defaults, ...opts.previous?.page, ...page }, blocks: out };
  return validateDoc(JSON.parse(JSON.stringify(doc)), kind);
}

/** One stored block in the same shape Claude writes (images as "keep"). */
function blockToInput(b: Block): Record<string, unknown> {
  switch (b.type) {
    case "table":
      return { type: b.type, id: b.id, style: b.style, look: b.look, rows: b.rows.map(([label, value]) => ({ label, value })) };
    case "image":
      return { type: b.type, id: b.id, style: b.style, src: "keep", width: b.width };
    case "divider":
      return { type: b.type, id: b.id, style: b.style, line_style: b.lineStyle, width: b.width };
    case "signatures":
      return { type: b.type, id: b.id, style: b.style, left_label: b.leftLabel, right_label: b.rightLabel };
    case "items":
      return {
        type: b.type,
        id: b.id,
        style: b.style,
        desc_label: b.descLabel,
        amount_label: b.amountLabel,
        total_label: b.totalLabel,
        accent: b.accent,
        look: b.look,
      };
    case "row":
      return {
        type: b.type,
        id: b.id,
        style: b.style,
        gap: b.gap,
        valign: b.valign,
        columns: b.columns.map((c) => ({ width: c.width, blocks: c.blocks.map(blockToInput) })),
      };
    default:
      return b as unknown as Record<string, unknown>;
  }
}

/** The stored document in the same shape Claude writes (images as "keep"). */
export function docToInput(doc: Doc): { page: Doc["page"]; blocks: Record<string, unknown>[] } {
  return { page: doc.page, blocks: doc.blocks.map(blockToInput) };
}
