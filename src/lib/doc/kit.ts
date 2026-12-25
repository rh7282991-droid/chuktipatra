/**
 * Building blocks for premium-looking documents, shared by the ready-made
 * templates and by the design guide Claude reads through MCP. Everything here
 * is ordinary blocks, so the result stays fully editable in the designer.
 */
import { uid, type ArtBlock, type ArtPattern, type Block, type BlockStyle, type FontId, type ImageBlock, type ItemsBlock, type LeafBlock, type RowBlock, type VAlign } from "@/lib/doc/model";

export const heading = (text: string, style: BlockStyle = {}): LeafBlock => ({ id: uid(), type: "heading", text, style: { bold: true, lineHeight: 1.2, ...style } });
export const text = (t: string, style: BlockStyle = {}): LeafBlock => ({ id: uid(), type: "text", text: t, style: { lineHeight: 1.6, ...style } });
export const list = (items: string[], ordered = false, style: BlockStyle = {}): LeafBlock => ({
  id: uid(),
  type: "list",
  items,
  ordered,
  style: { lineHeight: 1.6, ...style },
});
/** Points with a tick (or a filled number) in the accent colour. */
export const checks = (items: string[], accent: string, ordered = false, style: BlockStyle = {}): LeafBlock => ({
  id: uid(),
  type: "list",
  items,
  ordered,
  look: "check",
  accent,
  style: { lineHeight: 1.6, ...style },
});
/** Rows with only a hairline between them. */
export const lines = (rows: [string, string][], line: string, style: BlockStyle = {}): LeafBlock => ({
  id: uid(),
  type: "table",
  rows,
  look: "lines",
  style: { borderColor: line, padding: 12, lineHeight: 1.5, ...style },
});
/** A strip of cover art across the page. */
export const art = (pattern: ArtPattern, height: number, colors: { a: string; b: string; bg: string }, style: BlockStyle = {}): ArtBlock => ({
  id: uid(),
  type: "art",
  pattern,
  height,
  accent: colors.b,
  style: { bleed: true, color: colors.a, bg: colors.bg, ...style },
});
/** Small spaced capitals above something bigger. */
export const label = (t: string, color: string, style: BlockStyle = {}) => text(t, { size: 11, bold: true, uppercase: true, letterSpacing: 2, color, ...style });
export const table = (rows: [string, string][], style: BlockStyle = {}): Block => ({
  id: uid(),
  type: "table",
  rows,
  style: { borderWidth: 0, padding: 8, ...style },
});
export const divider = (color = "#e5e7eb", width = 100, thickness = 1, lineStyle: "solid" | "dashed" | "dotted" = "solid"): LeafBlock => ({
  id: uid(),
  type: "divider",
  lineStyle,
  width,
  style: { color, borderWidth: thickness },
});
export const spacer = (height = 16, style: BlockStyle = {}): LeafBlock => ({ id: uid(), type: "spacer", height, style });
export const columns = (cells: [string, string][], accent: string, style: BlockStyle = {}): LeafBlock => ({
  id: uid(),
  type: "columns",
  cells: cells.map(([label, t]) => ({ label, text: t })),
  accent,
  style: { padding: 16, radius: 12, lineHeight: 1.45, ...style },
});
export const items = (accent: string, labels: { desc?: string; amount?: string; total?: string } = {}, style: BlockStyle = {}, look?: ItemsBlock["look"]): Block => ({
  id: uid(),
  type: "items",
  descLabel: labels.desc ?? "Description",
  amountLabel: labels.amount ?? "Amount",
  totalLabel: labels.total ?? "Total due",
  accent,
  ...(look ? { look } : {}),
  style,
});
export const logoBlock = (logo: string | null, width: number, align: "left" | "center" | "right" = "left", style: BlockStyle = {}): Block[] =>
  logo ? [{ id: uid(), type: "image", src: logo, width, style: { align, ...style } }] : [];

/** A logo on a white chip, so it shows on a coloured band whatever its own colours are. */
export const logoChip = (logo: string, width = 100, style: BlockStyle = {}): ImageBlock => ({
  id: uid(),
  type: "image",
  src: logo,
  width,
  style: { bg: "#ffffff", padding: 6, radius: 12, ...style },
});
/** Columns side by side, each holding its own blocks. */
export const row = (columns: RowBlock["columns"], opts: { gap?: number; valign?: VAlign } = {}, style: BlockStyle = {}): RowBlock => ({
  id: uid(),
  type: "row",
  columns,
  gap: opts.gap ?? 24,
  valign: opts.valign ?? "top",
  style,
});

export interface Palette {
  /** Cover / footer band */
  band: string;
  /** Text on the band */
  onBand: string;
  /** Small labels, rules, totals */
  accent: string;
  /** Page background */
  paper: string;
  /** Body text */
  ink: string;
  /** Muted text */
  muted: string;
  /** Soft tint for cards and callouts */
  soft: string;
  /** Hairlines */
  line: string;
  display: FontId;
  body: FontId;
}

export const PALETTES = {
  emerald: { band: "#0b3d2e", onBand: "#ffffff", accent: "#c9a227", paper: "#ffffff", ink: "#1c2a24", muted: "#5f6f68", soft: "#f2f7f4", line: "#dfe9e4", display: "playfair-display", body: "inter" },
  midnight: { band: "#0f172a", onBand: "#ffffff", accent: "#d4b26a", paper: "#ffffff", ink: "#111827", muted: "#64748b", soft: "#f7f5ef", line: "#e7e2d6", display: "playfair-display", body: "inter" },
  ivory: { band: "#1f1a14", onBand: "#f6efe3", accent: "#b08d57", paper: "#fbf8f2", ink: "#2b2620", muted: "#7a6f60", soft: "#f3ede2", line: "#e6dccb", display: "lora", body: "inter" },
  royal: { band: "#1e1b4b", onBand: "#ffffff", accent: "#e0b84f", paper: "#ffffff", ink: "#1e1b4b", muted: "#6b6a8a", soft: "#f5f3ff", line: "#e4e1f5", display: "montserrat", body: "inter" },
  terracotta: { band: "#7c2d12", onBand: "#fff7ed", accent: "#ea8a5b", paper: "#fffaf5", ink: "#3b1d10", muted: "#8a6a5a", soft: "#fdeee4", line: "#f2dccd", display: "poppins", body: "poppins" },
  mono: { band: "#111111", onBand: "#ffffff", accent: "#111111", paper: "#ffffff", ink: "#111111", muted: "#6b7280", soft: "#f4f4f5", line: "#e4e4e7", display: "montserrat", body: "inter" },
  violet: { band: "#4c1d95", onBand: "#ffffff", accent: "#db2777", paper: "#ffffff", ink: "#1e1b4b", muted: "#6b6a8a", soft: "#f5f3ff", line: "#ede9fe", display: "poppins", body: "poppins" },
  cobalt: { band: "#1d3df5", onBand: "#ffffff", accent: "#1d3df5", paper: "#ffffff", ink: "#0b1130", muted: "#5d6480", soft: "#f0f3ff", line: "#dde2f6", display: "montserrat", body: "inter" },
  coral: { band: "#c93c17", onBand: "#ffffff", accent: "#c93c17", paper: "#ffffff", ink: "#23130d", muted: "#77625a", soft: "#fff1eb", line: "#f3ddd3", display: "poppins", body: "poppins" },
  bangla: { band: "#0b3d2e", onBand: "#ffffff", accent: "#c9a227", paper: "#ffffff", ink: "#1c2a24", muted: "#5f6f68", soft: "#f2f7f4", line: "#dfe9e4", display: "tiro-bangla", body: "hind-siliguri" },
} satisfies Record<string, Palette>;
export type PaletteId = keyof typeof PALETTES;

/**
 * A full-width cover band at the top of the page: small overline, big title,
 * an optional subtitle. Made of back-to-back bleed blocks with the same colour.
 */
export function coverBand(
  p: Palette,
  opts: { overline?: string; title: string; subtitle?: string; titleSize?: number; align?: "left" | "center"; top?: number; bottom?: number },
): Block[] {
  const band = { bleed: true, bg: p.band, padding: 0 } as const;
  const align = opts.align ?? "left";
  return [
    spacer(opts.top ?? 44, { bleed: true, bg: p.band }),
    ...(opts.overline
      ? [text(opts.overline, { ...band, align, color: p.accent, size: 11, bold: true, letterSpacing: 3, uppercase: true })]
      : []),
    heading(opts.title, { ...band, align, color: p.onBand, size: opts.titleSize ?? 36, font: p.display, lineHeight: 1.15 }),
    ...(opts.subtitle ? [text(opts.subtitle, { ...band, align, color: p.onBand, size: 13, lineHeight: 1.5 })] : []),
    spacer(opts.bottom ?? 30, { bleed: true, bg: p.band }),
  ];
}

/** Numbered section title: a small accent overline and a display heading. */
export function section(p: Palette, n: string, title: string, opts: { size?: number } = {}): Block[] {
  return [
    spacer(14),
    text(n, { color: p.accent, size: 11, bold: true, letterSpacing: 3, uppercase: true }),
    heading(title, { color: p.ink, size: opts.size ?? 22, font: p.display }),
  ];
}

/** Tinted note with an accent bar on the left. */
export const callout = (p: Palette, t: string, style: BlockStyle = {}): Block =>
  text(t, { bg: p.soft, padding: 18, radius: 6, borderWidth: 4, borderSide: "left", borderColor: p.accent, lineHeight: 1.6, ...style });

/** Key facts as cards on a soft tint. */
export const facts = (p: Palette, cells: [string, string][], style: BlockStyle = {}): Block =>
  columns(cells, p.accent, { bg: p.soft, color: p.ink, size: 13, bold: true, ...style });

/** A full-width band at the end of the page for contact details. */
export function footerBand(p: Palette, t: string): Block[] {
  return [spacer(10), text(t, { bleed: true, bg: p.band, color: p.onBand, padding: 18, align: "center", size: 11, letterSpacing: 1 })];
}
