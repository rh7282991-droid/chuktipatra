import { z } from "zod";
import { ART_PATTERNS, FONT_IDS, ITEMS_LOOKS, LIST_LOOKS, TABLE_LOOKS, type Doc, type DocKind } from "@/lib/doc/model";

const color = z.string().regex(/^(#[0-9a-fA-F]{6}|transparent)$/);
const text = (max: number) => z.string().max(max);
const num = (min: number, max: number) => z.number().finite().min(min).max(max);

const style = z
  .object({
    font: z.enum(FONT_IDS as [string, ...string[]]).optional(),
    size: num(6, 120).optional(),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    uppercase: z.boolean().optional(),
    align: z.enum(["left", "center", "right", "justify"]).optional(),
    color: color.optional(),
    bg: color.optional(),
    padding: num(0, 120).optional(),
    radius: num(0, 200).optional(),
    borderWidth: num(0, 12).optional(),
    borderColor: color.optional(),
    lineHeight: num(0.8, 3).optional(),
    letterSpacing: num(-10, 30).optional(),
    bleed: z.boolean().optional(),
    borderSide: z.enum(["all", "left", "top", "bottom"]).optional(),
  })
  .strict();

const id = z.string().regex(/^[a-z0-9]{4,24}$/);
// PNG/JPEG data URLs only (the PDF renderer cannot draw other formats).
const image = z
  .string()
  .max(900_000)
  .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/);

// Blocks that can also sit inside a row's columns.
const leafBlocks = [
  z.object({ id, style, type: z.literal("heading"), text: text(2000) }).strict(),
  z.object({ id, style, type: z.literal("text"), text: text(20000) }).strict(),
  z
    .object({
      id,
      style,
      type: z.literal("list"),
      items: z.array(text(2000)).max(200),
      ordered: z.boolean(),
      look: z.enum(LIST_LOOKS).optional(),
      accent: color.optional(),
    })
    .strict(),
  z.object({ id, style, type: z.literal("table"), rows: z.array(z.tuple([text(500), text(4000)])).max(200), look: z.enum(TABLE_LOOKS).optional() }).strict(),
  z.object({ id, style, type: z.literal("art"), pattern: z.enum(ART_PATTERNS), height: num(20, 700), accent: color }).strict(),
  z.object({ id, style, type: z.literal("image"), src: image, width: num(5, 100) }).strict(),
  z
    .object({ id, style, type: z.literal("divider"), lineStyle: z.enum(["solid", "dashed", "dotted"]), width: num(5, 100) })
    .strict(),
  z.object({ id, style, type: z.literal("spacer"), height: num(2, 600) }).strict(),
  z
    .object({
      id,
      style,
      type: z.literal("columns"),
      cells: z.array(z.object({ label: text(200), text: text(2000) }).strict()).min(1).max(4),
      accent: color,
    })
    .strict(),
] as const;
const leafBlock = z.discriminatedUnion("type", [...leafBlocks]);

const block = z.discriminatedUnion("type", [
  ...leafBlocks,
  z.object({ id, style, type: z.literal("signatures"), leftLabel: text(80), rightLabel: text(80) }).strict(),
  z
    .object({
      id,
      style,
      type: z.literal("row"),
      columns: z
        .array(z.object({ width: num(1, 100), blocks: z.array(leafBlock).max(100) }).strict())
        .min(1)
        .max(4),
      gap: num(0, 120),
      valign: z.enum(["top", "center", "bottom"]),
    })
    .strict(),
  z
    .object({
      id,
      style,
      type: z.literal("items"),
      descLabel: text(80),
      amountLabel: text(80),
      totalLabel: text(80),
      accent: color,
      look: z.enum(ITEMS_LOOKS).optional(),
    })
    .strict(),
]);

const doc = z
  .object({
    v: z.literal(1),
    page: z
      .object({
        bg: color,
        color,
        font: z.enum(FONT_IDS as [string, ...string[]]),
        size: num(8, 40),
        padding: num(0, 150),
      })
      .strict(),
    blocks: z.array(block).max(400),
  })
  .strict();

export const MAX_DOC_BYTES = 3_500_000;

export const blockStyleSchema = style;
export const imageDataUrlSchema = image;

/** Validates a document; on failure says what is wrong (for API callers). */
export function validateDoc(value: unknown, kind: DocKind = "contract"): { doc: Doc } | { error: string } {
  const result = doc.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    return { error: `${issue.path.join(".") || "document"}: ${issue.message}` };
  }
  const d = result.data as Doc;
  const count = (type: string) => d.blocks.filter((b) => b.type === type).length;
  if (kind === "contract") {
    // Exactly one signature block: the client signs there.
    if (count("signatures") !== 1) return { error: "the document needs exactly one signatures block" };
    if (count("items")) return { error: "invoice items belong in invoices, not contracts" };
  } else {
    // Invoices and proposals are not signed here; the items block (lines and total) is required.
    if (count("signatures")) return { error: `${kind}s have no signatures block` };
    if (count("items") !== 1) return { error: `the ${kind} needs exactly one items block` };
  }
  if (JSON.stringify(d).length > MAX_DOC_BYTES) return { error: "the document is too large (images too big?)" };
  return { doc: d };
}

/** Validates a document sent by the designer. Returns null when invalid. */
export function parseDoc(raw: string, kind: DocKind = "contract"): Doc | null {
  if (raw.length > MAX_DOC_BYTES) return null;
  try {
    const result = validateDoc(JSON.parse(raw), kind);
    return "doc" in result ? result.doc : null;
  } catch {
    return null;
  }
}
