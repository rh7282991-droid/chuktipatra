/**
 * Ready-made proposal designs. Each is an ordinary document the user can
 * change freely in the designer. {{fields}} are filled in from each proposal,
 * and nothing is left blank, so a proposal can be sent the moment it is made.
 *
 * What they share: a cover that belongs to the client, then what they get,
 * how it goes, what it costs and what to press, in that order.
 */
import type { Block, BlockStyle, Doc, FontId, LeafBlock } from "@/lib/doc/model";
import { art, checks, columns, divider, footerBand, heading, items, label, lines, logoChip, PALETTES, row, spacer, text, type Palette } from "@/lib/doc/kit";
import type { TemplateMeta } from "@/lib/doc/templates";

export interface ProposalTemplateContext {
  logo: string | null;
}

const page = (p: Palette, size = 15, padding = 60) => ({ bg: p.paper, color: p.ink, font: p.body, size, padding });

/** The words every English design starts from. */
const HELLO = "Thank you for the chance to work on this. Here is what you get, how it will go and what it costs. If anything is unclear, just ask.";
const STEPS: [string, string][] = [
  ["Start", "We agree on the details and you send me what I need."],
  ["First look", "You see the work early and tell me what to change."],
  ["Finish", "I make the changes and polish everything."],
  ["Handover", "You approve it and get all the final files."],
];
const ALWAYS = ["Two rounds of changes", "Regular updates while I work", "All final files, ready to use"];
const NEXT = "Press Accept below and we can begin. If you would like to change something first, just tell me.";
const CONTACT = "{{from_name}}   ·   {{from_email}}   ·   {{from_phone}}";

/** The sender on the left, the date on the right. */
function brand(ctx: ProposalTemplateContext, o: { color: string; muted: string; font?: FontId; right?: string; style?: BlockStyle }): Block {
  const name = heading("{{from_name}}", { size: 17, font: o.font, color: o.color, lineHeight: 1.3 });
  const date = text(o.right ?? "{{date}}", { size: 13, color: o.muted, align: "right" });
  return row(
    ctx.logo
      ? [
          { width: 11, blocks: [logoChip(ctx.logo)] },
          { width: 55, blocks: [name] },
          { width: 34, blocks: [date] },
        ]
      : [
          { width: 66, blocks: [name] },
          { width: 34, blocks: [date] },
        ],
    { gap: 16, valign: "center" },
    { padding: 0, ...o.style },
  );
}

/** A section: its title on the left, what it says on the right. */
const part = (p: Palette, title: string, blocks: LeafBlock[], o: { size?: number; font?: FontId; color?: string } = {}): Block[] => [
  spacer(14),
  row([
    { width: 32, blocks: [heading(title, { size: o.size ?? 24, font: o.font ?? p.display, color: o.color ?? p.ink })] },
    { width: 68, blocks },
  ]),
];

/** A section with its title above. */
const block = (p: Palette, title: string, blocks: Block[], o: { size?: number; color?: string } = {}): Block[] => [
  spacer(18),
  heading(title, { size: o.size ?? 28, font: p.display, color: o.color ?? p.ink }),
  ...blocks,
];

/** When each half of the money is due. */
const split = (accent: string, style: BlockStyle, words = { first: "To start ({{advance_percent}})", last: "On delivery" }): LeafBlock =>
  columns(
    [
      [words.first, "{{pay_first}}"],
      [words.last, "{{pay_last}}"],
    ],
    accent,
    { padding: 20, radius: 14, bold: true, size: 22, lineHeight: 1.3, ...style },
  );

/** The four steps as two rows of two. */
const steps = (accent: string, style: BlockStyle, list = STEPS): LeafBlock[] =>
  [0, 2].map((i) =>
    columns(
      list.slice(i, i + 2).map(([a, b], k) => [`${i + k + 1}. ${a}`, b]),
      accent,
      { padding: 20, radius: 14, size: 14, lineHeight: 1.55, ...style },
    ),
  );

/** 1. Emerald: gold lines flowing over a deep green cover. */
function emerald(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.emerald;
  const band = { bleed: true, bg: p.band } as const;
  const flat = { ...band, padding: 0 } as const;
  const gold = "#e3c25a";
  const pale = "#b9d0c6";
  return {
    v: 1,
    page: page(p),
    blocks: [
      spacer(40, band),
      brand(ctx, { color: p.onBand, muted: pale, style: band }),
      art("waves", 230, { a: "#4f9079", b: gold, bg: p.band }),
      label("Proposal for {{client_name}}", gold, flat),
      heading("{{title}}", { ...flat, size: 56, font: p.display, bold: false, color: p.onBand, lineHeight: 1.1 }),
      spacer(18, band),
      columns(
        [
          ["Total price", "{{price}}"],
          ["Prepared by", "{{from_name}}"],
          ["Valid until", "{{valid_until}}"],
        ],
        gold,
        { ...flat, color: p.onBand, bold: true, size: 16 },
      ),
      spacer(34, band),
      spacer(20),
      ...part(p, "Hello", [text(HELLO, { size: 17, lineHeight: 1.65 })]),
      ...part(p, "How it goes", [
        checks(
          STEPS.map(([a, b]) => `${a}: ${b}`),
          p.band,
          true,
        ),
      ]),
      ...block(p, "What you get", [items(p.band, { desc: "Included", amount: "Price", total: "Total" }, { borderColor: p.line, padding: 14 }, "solid")]),
      split("#8a6d12", { bg: p.soft }),
      ...part(p, "Always included", [checks(ALWAYS, p.accent)]),
      ...part(p, "Next step", [text(NEXT)]),
      ...footerBand(p, CONTACT),
    ],
  };
}

/** 2. Cobalt: huge blue type over a card of rounded bars. */
function cobalt(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.cobalt;
  const pale = "#cfd8ff";
  return {
    v: 1,
    page: page(p, 15, 54),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted }),
      spacer(18),
      heading("{{title}}", { size: 62, font: p.display, color: p.accent, lineHeight: 1.05, letterSpacing: -2 }),
      text("A proposal for {{client_name}}", { size: 19, color: p.ink }),
      spacer(8),
      art("pills", 250, { a: "#93a5ff", b: "#ffd35c", bg: p.band }, { bleed: undefined, radius: 28 }),
      columns(
        [
          ["Total price", "{{price}}"],
          ["To start", "{{pay_first}}"],
          ["Valid until", "{{valid_until}}"],
        ],
        p.accent,
        { bg: p.soft, padding: 20, radius: 18, bold: true, size: 18 },
      ),
      spacer(8),
      text(HELLO, { size: 18, lineHeight: 1.6 }),
      ...block(p, "What you get", [items(p.band, { desc: "Included", amount: "Price", total: "Total" }, { borderColor: p.line, padding: 14 }, "line")]),
      ...block(p, "How it goes", steps(p.accent, { bg: p.soft, radius: 18 })),
      ...block(p, "Always included", [checks(ALWAYS, p.accent)]),
      spacer(16),
      row(
        [
          { width: 60, blocks: [heading("Ready to start?", { size: 30, font: p.display, color: p.onBand }), text(NEXT, { color: p.onBand, size: 15 })] },
          { width: 40, blocks: [label("Contact", pale), text("{{from_name}}\n{{from_email}}\n{{from_phone}}", { color: p.onBand, size: 14 })] },
        ],
        { gap: 32, valign: "center" },
        { bg: p.band, padding: 36, radius: 26 },
      ),
    ],
  };
}

/** 3. Midnight: a dark sheet with a champagne sun coming up. */
function midnight(ctx: ProposalTemplateContext): Doc {
  const p: Palette = { ...PALETTES.midnight, paper: "#10162a", ink: "#f4f0e6", muted: "#a5adc2", soft: "#1b2340", line: "#2c3555", accent: "#dfc07f" };
  return {
    v: 1,
    page: page(p),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted }),
      spacer(34),
      label("Proposal for {{client_name}}", p.accent),
      heading("{{title}}", { size: 64, font: p.display, bold: false, color: p.ink, lineHeight: 1.08 }),
      art("rings", 300, { a: p.line, b: p.accent, bg: p.paper }),
      columns(
        [
          ["Total price", "{{price}}"],
          ["Prepared by", "{{from_name}}"],
          ["Valid until", "{{valid_until}}"],
        ],
        p.accent,
        { bleed: true, bg: p.soft, padding: 22, bold: true, size: 17 },
      ),
      spacer(16),
      ...part(p, "Hello", [text(HELLO, { size: 17, lineHeight: 1.65 })], { color: p.accent }),
      ...part(p, "How it goes", [lines(STEPS, p.line)], { color: p.accent }),
      ...block(p, "What you get", [items(p.accent, { desc: "Included", amount: "Price", total: "Total" }, { borderColor: p.line, padding: 14 }, "solid")], {
        color: p.accent,
      }),
      split(p.accent, { bg: p.soft }),
      ...part(p, "Always included", [checks(ALWAYS, p.accent)], { color: p.accent }),
      ...part(p, "Next step", [text(NEXT)], { color: p.accent }),
      spacer(16),
      divider(p.line),
      text(CONTACT, { size: 13, color: p.muted, align: "center" }),
    ],
  };
}

/** 4. Ivory: set like the opening of a magazine story. */
function ivory(ctx: ProposalTemplateContext): Doc {
  const p: Palette = { ...PALETTES.ivory, accent: "#94702b", display: "playfair-display" };
  const mid = { align: "center" } as const;
  return {
    v: 1,
    page: page(p, 15, 64),
    blocks: [
      ...(ctx.logo ? [logoChip(ctx.logo, 12, { align: "center", bg: undefined, padding: 0 })] : []),
      text("{{from_name}}", { ...mid, size: 16, bold: true }),
      divider(p.accent, 100, 3),
      divider(p.accent, 100, 1),
      spacer(30),
      text("A proposal for {{client_name}}", { ...mid, size: 20, italic: true, font: p.display, color: p.accent }),
      heading("{{title}}", { ...mid, size: 66, font: p.display, bold: false, color: p.ink, lineHeight: 1.06 }),
      text("{{date}}   ·   Valid until {{valid_until}}", { ...mid, size: 14, color: p.muted }),
      spacer(26),
      divider(p.accent, 12, 2),
      spacer(20),
      text(HELLO, { ...mid, size: 21, font: p.display, lineHeight: 1.6 }),
      ...part(p, "What happens", [lines(STEPS, p.line)], { size: 26 }),
      ...block(p, "What you get", [items(p.accent, { desc: "Included", amount: "Price", total: "Total" }, { borderColor: p.line, padding: 14 }, "line")], {
        size: 32,
      }),
      split(p.accent, { bg: p.soft, radius: 0 }),
      ...part(p, "Always included", [checks(ALWAYS, p.accent)], { size: 26 }),
      ...part(p, "To say yes", [text(NEXT)], { size: 26 }),
      ...footerBand(p, CONTACT),
    ],
  };
}

/** 5. Swiss: black, white and one red, cut from circles and squares. */
function mono(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.mono;
  const red = "#e5341f";
  return {
    v: 1,
    page: page(p, 15, 56),
    blocks: [
      art("tiles", 300, { a: "#ffffff", b: red, bg: "#111111" }),
      spacer(10),
      heading("{{title}}", { size: 70, font: "inter", color: p.ink, lineHeight: 1, letterSpacing: -3 }),
      text("Proposal for {{client_name}}", { size: 20, color: red, bold: true }),
      spacer(12),
      divider(p.ink, 100, 2),
      columns(
        [
          ["Total price", "{{price}}"],
          ["From", "{{from_name}}"],
          ["Date", "{{date}}"],
          ["Valid until", "{{valid_until}}"],
        ],
        p.muted,
        { padding: 0, radius: 0, bold: true, size: 15 },
      ),
      spacer(18),
      text(HELLO, { size: 24, lineHeight: 1.45, letterSpacing: -0.5, bold: true }),
      ...part(p, "How it goes", [lines(STEPS, "#c9c9ce")], { font: "inter" }),
      spacer(18),
      items(p.ink, { desc: "What you get", amount: "Price", total: "Total" }, { borderColor: "#c9c9ce", padding: 14 }, "line"),
      split(p.muted, { padding: 20, radius: 0, borderWidth: 2, borderColor: p.ink }),
      ...part(p, "Always included", [checks(ALWAYS, red)], { font: "inter" }),
      ...part(p, "Next step", [text(NEXT)], { font: "inter" }),
      ...footerBand(p, CONTACT),
    ],
  };
}

/** 6. Coral: warm and friendly, with the price in one bold band. */
function coral(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.coral;
  const cream = "#ffe2b8";
  return {
    v: 1,
    page: page(p, 15, 56),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted }),
      spacer(22),
      row(
        [
          {
            width: 62,
            blocks: [
              text("Hi {{client_name}},", { size: 22, bold: true, color: p.accent }),
              heading("{{title}}", { size: 50, font: p.display, color: p.ink, lineHeight: 1.1, letterSpacing: -1.5 }),
              text("Here is my plan for it, with the price and what you get.", { size: 17, color: p.muted }),
            ],
          },
          { width: 38, blocks: [art("tiles", 300, { a: "#ff9d7a", b: cream, bg: p.band }, { bleed: undefined, radius: 24 })] },
        ],
        { gap: 28, valign: "center" },
      ),
      spacer(16),
      columns(
        [
          ["Total price", "{{price}}"],
          ["To start", "{{pay_first}}"],
          ["Valid until", "{{valid_until}}"],
        ],
        p.accent,
        { bg: p.soft, padding: 20, radius: 18, bold: true, size: 18 },
      ),
      ...block(p, "How it goes", steps(p.accent, { padding: 18, radius: 18, borderWidth: 1, borderColor: p.line })),
      ...block(p, "What you get", [
        items(p.accent, { desc: "Included", amount: "Price", total: "Total" }, { borderColor: p.line, padding: 14, radius: 14 }, "solid"),
      ]),
      ...block(p, "Always included", [checks(ALWAYS, p.accent)]),
      spacer(22),
      row(
        [
          {
            width: 58,
            blocks: [heading("Shall we start?", { size: 38, font: p.display, color: p.onBand, letterSpacing: -1 }), text(NEXT, { color: p.onBand })],
          },
          { width: 42, blocks: [label("Contact", cream), text("{{from_name}}\n{{from_email}}\n{{from_phone}}", { color: p.onBand, size: 14 })] },
        ],
        { gap: 32, valign: "center" },
        { bleed: true, bg: p.band, padding: 40 },
      ),
    ],
  };
}

/** 7. Creative: violet and lime, loud on purpose. */
function creative(ctx: ProposalTemplateContext): Doc {
  const p: Palette = { ...PALETTES.violet, band: "#4a1fa3", accent: "#6d28d9" };
  const lime = "#d8fb4b";
  const band = { bleed: true, bg: p.band } as const;
  return {
    v: 1,
    page: page(p, 15, 56),
    blocks: [
      spacer(38, band),
      brand(ctx, { color: p.onBand, muted: "#d3c4f5", style: band }),
      spacer(26, band),
      heading("Let’s make\n{{title}}", { ...band, padding: 0, size: 60, font: p.display, color: p.onBand, lineHeight: 1.08, letterSpacing: -2 }),
      spacer(16, band),
      art("tiles", 200, { a: "#9a6cf0", b: lime, bg: p.band }),
      columns(
        [
          ["For", "{{client_name}}"],
          ["Total price", "{{price}}"],
          ["Valid until", "{{valid_until}}"],
        ],
        p.band,
        { bleed: true, bg: lime, color: "#1b1033", padding: 16, bold: true, size: 18 },
      ),
      spacer(16),
      text(HELLO, { size: 20, lineHeight: 1.6 }),
      ...block(p, "The plan", steps(p.accent, { bg: p.soft, radius: 20 }), { size: 32, color: p.band }),
      ...block(
        p,
        "What you get",
        [items(p.band, { desc: "Included", amount: "Price", total: "Total" }, { borderColor: p.line, padding: 14, radius: 16 }, "solid")],
        { size: 32, color: p.band },
      ),
      split(p.accent, { bg: p.soft, radius: 20 }),
      ...block(p, "Always included", [checks(ALWAYS, p.accent)], { size: 32, color: p.band }),
      spacer(14),
      heading("Like it? Press Accept.", { size: 32, font: p.display, color: p.band, letterSpacing: -1 }),
      text("Then we can begin. If you would like to change something first, just tell me."),
      ...footerBand(p, CONTACT),
    ],
  };
}

/** 8. Bangla: জামদানি কভার, পুরোটা বাংলায়। */
function bangla(ctx: ProposalTemplateContext): Doc {
  const p: Palette = { ...PALETTES.bangla, band: "#8a1526", accent: "#a3172c", soft: "#fdf4ec", line: "#f0dfd6", ink: "#2a1517", muted: "#7d6163" };
  const band = { bleed: true, bg: p.band } as const;
  const flat = { ...band, padding: 0 } as const;
  const gold = "#ffc857";
  const plan: [string, string][] = [
    ["শুরু", "কী কী লাগবে, দুজনে মিলে ঠিক করব। দরকারি জিনিসগুলো আপনি পাঠাবেন।"],
    ["প্রথম ড্রাফট", "কিছুটা কাজ করে দেখাব, আপনি বলবেন কী বদলাতে হবে।"],
    ["শেষ করা", "আপনি যা বলবেন সেভাবে বদলে কাজটা শেষ করব।"],
    ["ফাইল দেওয়া", "আপনি পছন্দ করলে সব ফাইল বুঝিয়ে দেব।"],
  ];
  return {
    v: 1,
    page: page(p, 16, 56),
    blocks: [
      art("jamdani", 190, { a: "#e58a8f", b: gold, bg: p.band }),
      spacer(10, band),
      brand(ctx, { color: p.onBand, muted: "#f3cfd2", font: p.body, style: band }),
      spacer(16, band),
      text("{{client_name}}-এর জন্য প্রপোজাল", { ...flat, size: 19, bold: true, color: gold }),
      heading("{{title}}", { ...flat, size: 54, font: p.display, bold: false, color: p.onBand, lineHeight: 1.25 }),
      spacer(26, band),
      spacer(12),
      columns(
        [
          ["মোট খরচ", "{{price}}"],
          ["কাজ শুরু করতে", "{{pay_first}}"],
          ["মেয়াদ", "{{valid_until}}"],
        ],
        p.accent,
        { bg: p.soft, padding: 20, radius: 14, bold: true, size: 18 },
      ),
      ...part(p, "প্রিয় {{client_name}},", [
        text("আপনার কাজটা করার সুযোগ দেওয়ার জন্য ধন্যবাদ। কী কী পাবেন, কাজ কীভাবে হবে আর খরচ কত, সব নিচে লেখা আছে। কিছু না বুঝলে জিজ্ঞেস করবেন।", {
          size: 17,
          lineHeight: 1.7,
        }),
      ]),
      ...part(p, "কাজ যেভাবে হবে", [
        checks(
          plan.map(([a, b]) => `${a}: ${b}`),
          p.band,
          true,
        ),
      ]),
      ...block(p, "যা যা পাবেন", [items(p.band, { desc: "বিবরণ", amount: "টাকা", total: "মোট" }, { borderColor: p.line, padding: 14 }, "solid")]),
      split(p.accent, { bg: p.soft }, { first: "শুরুতে ({{advance_percent}})", last: "কাজ বুঝে পেয়ে" }),
      ...part(p, "সাথে থাকছে", [checks(["দুইবার রিভিশন", "কাজ কতদূর হলো, নিয়মিত জানাব", "সব ফাইনাল ফাইল"], p.band)]),
      ...part(p, "এরপর কী করবেন", [text("পছন্দ হলে নিচের Accept বাটনে চাপ দিন, তাহলেই কাজ শুরু করা যাবে। তার আগে কিছু বদলাতে চাইলে জানাবেন।")]),
      ...footerBand(p, "{{from_name}}   ·   {{from_phone}}   ·   {{from_email}}"),
    ],
  };
}

const BUILDERS: Record<string, (ctx: ProposalTemplateContext) => Doc> = { emerald, cobalt, midnight, ivory, mono, coral, creative, bangla };

export const PROPOSAL_TEMPLATES: TemplateMeta[] = [
  { id: "emerald", name: { bn: "এমারেল্ড", en: "Emerald" }, desc: { bn: "সবুজ কভারে গোল্ডেন ঢেউ", en: "Gold lines on deep green" } },
  { id: "cobalt", name: { bn: "কোবাল্ট", en: "Cobalt" }, desc: { bn: "বড় নীল হেডিং, মডার্ন", en: "Huge blue type, modern" } },
  { id: "midnight", name: { bn: "মিডনাইট", en: "Midnight" }, desc: { bn: "কালো পেজ, বড় প্রজেক্টের জন্য", en: "A dark sheet for big projects" } },
  { id: "ivory", name: { bn: "আইভরি", en: "Ivory" }, desc: { bn: "ক্রিম কালার, ম্যাগাজিনের মতো", en: "Warm paper, like a magazine" } },
  { id: "mono", name: { bn: "সুইস", en: "Swiss" }, desc: { bn: "সাদা-কালো-লাল, অনেক বড় লেখা", en: "Black, white and one red" } },
  { id: "coral", name: { bn: "কোরাল", en: "Coral" }, desc: { bn: "কোরাল কালার, ক্লায়েন্টের নাম দিয়ে শুরু", en: "Warm, greets the client" } },
  { id: "creative", name: { bn: "ক্রিয়েটিভ", en: "Creative" }, desc: { bn: "বেগুনি আর লেমন, ডিজাইনারদের জন্য", en: "Violet and lime, for creators" } },
  { id: "bangla", name: { bn: "বাংলা প্রপোজাল", en: "Bangla proposal" }, desc: { bn: "জামদানি ডিজাইন, পুরোটা বাংলায়", en: "Jamdani cover, all in Bangla" } },
];

export function isProposalTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

export function buildProposalTemplate(id: string, ctx: ProposalTemplateContext): Doc | null {
  return isProposalTemplateId(id) ? BUILDERS[id](ctx) : null;
}
