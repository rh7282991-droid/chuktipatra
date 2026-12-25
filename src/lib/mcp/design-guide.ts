/**
 * The design guide Claude reads (get_design_guide) before designing a
 * contract, proposal or invoice itself. It explains the blocks, gives premium
 * palettes and layout recipes, and shows one complete worked example.
 */
import { PALETTES } from "@/lib/doc/kit";
import { DOC_FONTS, type DocKind } from "@/lib/doc/model";
import { INVOICE_FIELDS } from "@/lib/doc/invoice-fields";
import { buildInvoiceTemplate } from "@/lib/doc/invoice-templates";
import { PROPOSAL_FIELDS } from "@/lib/doc/proposal-fields";
import { buildProposalTemplate } from "@/lib/doc/proposal-templates";
import { buildTemplate, sampleContext } from "@/lib/doc/templates";
import { docToInput } from "@/lib/mcp/doc-input";

const fonts = (script: "latin" | "bengali") =>
  DOC_FONTS.filter((f) => f.script === script)
    .map((f) => f.id)
    .join(", ");

const PALETTE_TEXT = Object.entries(PALETTES)
  .map(
    ([id, p]) =>
      `- ${id}: band ${p.band}, text-on-band ${p.onBand}, accent ${p.accent}, paper ${p.paper}, ink ${p.ink}, muted ${p.muted}, soft ${p.soft}, line ${p.line}; display font ${p.display}, body font ${p.body}`,
  )
  .join("\n");

const COMMON = `# Chuktipatra design guide

You are designing a document that a Bangladeshi freelancer sends to a real client. It must look premium — like a studio or agency made it — not like a plain form.
Design it yourself with blocks. Only use a ready-made template when the freelancer asks for a template or says "quick".

## The page
A4, 794 px wide. page = { bg, color, font, size, padding }. padding 52–64 gives an elegant margin. A warm ivory paper (#fbf8f2) or pure white both work.

## Blocks (top to bottom)
- heading { text } — titles. Use \\n for a second line.
- text { text } — paragraphs, overlines, captions, notes.
- list { items, ordered, look, accent } — deliverables, terms. look: "check" puts a ticked circle in the accent colour before each point (a filled number when ordered).
- table { rows: [{label, value}], look } — two columns, bold label left (timeline, milestones, terms). look: "lines" draws only hairlines between the rows and looks best.
- art { pattern, height, accent } — a strip of drawn cover art: tiles | rings | pills | waves | dots | jamdani. style.bg = what lies behind, style.color = first colour, accent = second. With style.bleed it runs edge to edge; next to a cover band give it the same bg.
- columns { cells: [{label, text}] (1–4), accent } — cards side by side: small coloured label over its text. Use for key facts (Prepared for / Date / Total), stats, packages, contact details.
- image { url | src, width } — url = any public https PNG/JPEG/WebP; the server downloads it. A cover photo: width 100 + style.bleed.
- logo { width } — the freelancer's own logo from Settings (errors if they have none: then leave it out).
- divider { line_style, width } — style.color + style.borderWidth. A short thick accent rule (width 10–14, borderWidth 3) looks refined.
- spacer { height, style? } — breathing room. With style { bleed: true, bg } it becomes part of a colour band.
- row { columns: [{ width, blocks: [...] }] (1–4), gap, valign, style } — an Elementor-style section: columns side by side, each with its own blocks (any block above, including logo and image; not row, signatures or items). width values are ratios (e.g. 70 + 30). valign top|center|bottom. The row's style (bg, padding, radius, border, bleed) boxes the whole row.
- signatures (contracts only, exactly one, near the end) / items (proposals and invoices only, exactly one: the price lines and total, filled in from the data).
  The items block has look: "box" (tinted total box), "solid" (filled header and total bar) or "line" (numbered lines, one big total under a rule).

## Block style (any block)
font, size, bold, italic, underline, uppercase, align, color, bg, padding, radius, borderWidth, borderColor, lineHeight, letterSpacing,
borderSide: all | left | top | bottom (left = callout bar, bottom/top = hairline rule),
bleed: true = the block spans the full page width, edge to edge. Back-to-back bleed blocks with the same bg join into one band. On the very first block the band also touches the top edge. Bleed text keeps its left edge in line with the page.

## Fonts
Latin: ${fonts("latin")}.
Bangla: ${fonts("bengali")} (Latin fonts fall back to Hind Siliguri for Bangla letters automatically; for a Bangla document use hind-siliguri as body and tiro-bangla or noto-serif-bengali for titles).
Pair one display font (titles) with one body font. Good pairs: playfair-display + inter, lora + inter, montserrat + inter, poppins + poppins, merriweather + source-serif.

## Premium palettes (pick one, or make your own in the same spirit — match the client's industry or brand colours if you know them)
${PALETTE_TEXT}

## Recipes that make it look premium
1. Cover band (start of the document): spacer {height 44, style {bleed, bg: band}}, text overline {bleed, bg: band, padding 0, color: accent, size 11, bold, uppercase, letterSpacing 3}, heading title {bleed, bg: band, padding 0, color: onBand, size 34–44, font: display, lineHeight 1.15}, text subtitle {bleed, bg: band, padding 0, color: onBand, size 13}, spacer {height 30, style {bleed, bg: band}}.
2. Key facts right under the cover: columns with 3 cells on a soft tint {bg: soft, padding 16, radius 12, size 13, bold}, accent = palette accent.
3. Numbered sections: spacer 14, text "01 — Scope" {color: accent, size 11, bold, uppercase, letterSpacing 3}, heading {font: display, size 22, color: ink}.
4. Callout for payment terms or a promise: text {bg: soft, padding 18, borderWidth 4, borderSide: left, borderColor: accent, radius 6}.
5. Clean tables: look "lines" with { borderColor: line, padding 12 } instead of boxed grids.
5b. Contract clauses: a row with 32 + 68 columns: a small number and the clause title on the left, the words on the right, a thin divider above each.
6. Footer band (last block): text {bleed, bg: band, color: onBand, padding 18, align center, size 11, letterSpacing 1} with contact details.
7. Header row: row { valign: center, columns: [{ width: 78, blocks: [overline text, title heading] }, { width: 22, blocks: [logo {width: 70, style {align: right}}] }] } — title on the left, logo on the right (also inside a cover band: give the row style { bleed: true, bg: band, padding: 0 }). Also good: photo beside a paragraph, two-column "About us / Why us", contact details in 3 columns.
8. Editorial variant (no band): overline text, very large serif heading (size 44+), italic subtitle, a short accent divider, facts as columns with padding 0.
9. Images: only when they add something (a project photo, the client's logo they gave you). Free photos: Unsplash links like https://images.unsplash.com/photo-…?w=1400&fm=jpg. Never use another company's logo unless the freelancer provided it or it is the client's own brand for their own document.

## Rules of taste
- One accent colour, one band colour, 2 fonts. Consistent sizes: body 14–15, section titles 20–24, cover title 34–44, labels 11.
- Generous space: spacer 14–24 before each section. Never cram.
- Small uppercase labels with letterSpacing 2–3 + big display titles = the premium contrast.
- Keep text in the language the freelancer asked for. Do not invent prices, dates or names — use what you were told, or a clear [placeholder].
`;

function fieldsText(kind: DocKind): string {
  if (kind === "contract") return "";
  const list = kind === "invoice" ? INVOICE_FIELDS : PROPOSAL_FIELDS;
  return `
## Live fields (${kind}s)
Write these anywhere in heading/text/list/table/columns text; they are filled with this ${kind}'s real values everywhere it is shown, so the design also works as a reusable template:
${list.map((f) => `{{${f.key}}} — ${f.en}`).join("\n")}
A line whose field is empty (e.g. no phone) is dropped automatically.
`;
}

function example(kind: DocKind): string {
  const doc =
    kind === "proposal"
      ? buildProposalTemplate("emerald", { logo: null })
      : kind === "invoice"
        ? buildInvoiceTemplate("emerald", { logo: null })
        : buildTemplate("midnight", { ...sampleContext("en"), logo: null });
  if (!doc) return "";
  const input = docToInput(doc);
  const blocks = input.blocks.map((b) => {
    const { id: _id, ...rest } = b as Record<string, unknown>;
    return rest;
  });
  return `
## Worked example (${kind}) — shows the technique; compose your own layout, palette and words for this client, don't copy it
${JSON.stringify({ page: input.page, blocks })}
`;
}

export function designGuide(kind: DocKind): string {
  return `${COMMON}${fieldsText(kind)}${example(kind)}`;
}
