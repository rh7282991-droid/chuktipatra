/**
 * Ready-made proposal designs. Each is an ordinary document the user can
 * change freely in the designer. {{fields}} are filled in from each proposal;
 * [square brackets] mark what the freelancer writes for this client.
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
  list,
  logoBlock,
  PALETTES,
  section,
  spacer,
  table,
  text,
  type Palette,
} from "@/lib/doc/kit";
import type { TemplateMeta } from "@/lib/doc/templates";

export interface ProposalTemplateContext {
  logo: string | null;
}

const SCOPE = ["[What you will deliver — first item]", "[Second deliverable]", "[Third deliverable]"];
const TIMELINE: [string, string][] = [
  ["Week 1", "[Kick-off, research and first ideas]"],
  ["Week 2–3", "[Design and build]"],
  ["Week 4", "[Revisions, final files and launch]"],
];
const PAYMENT = "{{advance_percent}} advance ({{advance}}) once the agreement is signed. The balance ({{balance}}) on delivery.";
const META: [string, string][] = [
  ["Prepared for", "{{client_name}}"],
  ["Prepared by", "{{from_name}}"],
  ["Valid until", "{{valid_until}}"],
];

/** The shared English proposal body, styled by the palette. */
function body(p: Palette, ctx: ProposalTemplateContext, opts: { tableStyle?: Block["style"] } = {}): Block[] {
  return [
    ...logoBlock(ctx.logo, 14, "left"),
    facts(p, META),
    ...section(p, "01 — Introduction", "Hello {{client_name}},"),
    text("Thank you for the chance to work on this project. Below is what I understand you need, how I will deliver it, and what it costs. [Add one or two sentences about the client's goal.]", { color: p.ink }),
    ...section(p, "02 — Scope", "What you will get"),
    list(SCOPE, false, { color: p.ink }),
    ...section(p, "03 — Timeline", "How we get there"),
    table(TIMELINE, { borderWidth: 1, borderSide: "bottom", borderColor: p.line, padding: 10, color: p.ink, ...opts.tableStyle }),
    ...section(p, "04 — Investment", "Your investment"),
    items(p.accent === "#111111" ? "#111111" : p.band, { desc: "What's included", amount: "Price", total: "Total investment" }, { borderColor: p.line }),
    callout(p, PAYMENT, { size: 13, color: p.ink }),
    ...section(p, "05 — Next step", "Ready when you are"),
    text("If this looks right, press Accept below. You will then sign a short agreement online, and I will start as soon as the advance arrives.", { color: p.ink }),
  ];
}

const page = (p: Palette, size = 14) => ({ bg: p.paper, color: p.ink, font: p.body, size, padding: 56 });

/** 1. Emerald & Gold — deep green cover, gold details. */
function emerald(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.emerald;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...coverBand(p, { overline: "Proposal  ·  {{date}}", title: "{{title}}", subtitle: "A proposal for {{client_name}}" }),
      ...body(p, ctx),
      ...footerBand(p, "{{from_name}}   ·   {{from_email}}   ·   {{from_phone}}"),
    ],
  };
}

/** 2. Midnight Executive — navy and champagne, for agencies and bigger projects. */
function midnight(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.midnight;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...coverBand(p, { overline: "Project proposal", title: "{{title}}", subtitle: "Prepared for {{client_name}}  ·  {{date}}", titleSize: 40, top: 56, bottom: 40 }),
      ...body(p, ctx),
      ...footerBand(p, "{{from_name}}   ·   {{from_email}}   ·   {{from_website}}"),
    ],
  };
}

/** 3. Ivory Editorial — warm paper, serif titles, magazine feel. */
function ivory(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.ivory;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...logoBlock(ctx.logo, 12, "left"),
      text("Proposal  ·  {{date}}", { color: p.accent, size: 11, bold: true, letterSpacing: 3, uppercase: true }),
      heading("{{title}}", { size: 44, font: p.display, color: p.ink, lineHeight: 1.1 }),
      text("Prepared for {{client_name}} by {{from_name}}", { color: p.muted, size: 15, italic: true, font: p.display }),
      divider(p.accent, 12, 3),
      columns(META, p.accent, { padding: 0, size: 13, bold: true, color: p.ink }),
      divider(p.line),
      ...section(p, "I.", "The goal"),
      text("[Describe the client's problem and what success looks like for them.]", { color: p.ink, size: 15, font: p.display, lineHeight: 1.7 }),
      ...section(p, "II.", "What you will get"),
      list(SCOPE, false, { color: p.ink }),
      ...section(p, "III.", "Timeline"),
      table(TIMELINE, { borderWidth: 1, borderSide: "bottom", borderColor: p.line, padding: 10, color: p.ink }),
      ...section(p, "IV.", "Investment"),
      items(p.band, { desc: "What's included", amount: "Price", total: "Total investment" }, { borderColor: p.line }),
      callout(p, PAYMENT, { size: 13, color: p.ink }),
      spacer(10),
      text("Valid until {{valid_until}}  —  press Accept below to begin.", { align: "center", color: p.muted, italic: true, font: p.display }),
      ...footerBand(p, "{{from_name}}   ·   {{from_email}}   ·   {{from_website}}"),
    ],
  };
}

/** 4. Bangla — বাংলায় লেখা প্রস্তাব। */
function bangla(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.bangla;
  return {
    v: 1,
    page: page(p, 15),
    blocks: [
      ...coverBand(p, { overline: "কাজের প্রস্তাব  ·  {{date}}", title: "{{title}}", subtitle: "{{client_name}}-এর জন্য" }),
      ...logoBlock(ctx.logo, 14, "left"),
      facts(p, [["যার জন্য", "{{client_name}}"], ["যে পাঠাচ্ছে", "{{from_name}}"], ["বৈধ থাকবে", "{{valid_until}} পর্যন্ত"]]),
      ...section(p, "০১", "প্রিয় {{client_name}},"),
      text("আপনার প্রজেক্ট নিয়ে কাজ করার সুযোগ দেওয়ার জন্য ধন্যবাদ। নিচে কী কী কাজ করব, কত দিনে করব আর খরচ কত, সব লেখা আছে। [ক্লায়েন্টের লক্ষ্য নিয়ে এক-দুই লাইন লিখুন।]"),
      ...section(p, "০২", "যা যা পাবেন"),
      list(["[প্রথম কাজ]", "[দ্বিতীয় কাজ]", "[তৃতীয় কাজ]"]),
      ...section(p, "০৩", "সময়সূচি"),
      table(
        [
          ["১ম সপ্তাহ", "[শুরু আর রিসার্চ]"],
          ["২য়–৩য় সপ্তাহ", "[ডিজাইন ও কাজ]"],
          ["৪র্থ সপ্তাহ", "[সংশোধন আর ফাইল হস্তান্তর]"],
        ],
        { borderWidth: 1, borderSide: "bottom", borderColor: p.line, padding: 10 },
      ),
      ...section(p, "০৪", "খরচ"),
      items(p.band, { desc: "বিবরণ", amount: "টাকা", total: "মোট" }, { borderColor: p.line }),
      callout(p, "চুক্তি সাইনের পর {{advance_percent}} অগ্রিম ({{advance}}), বাকি {{balance}} কাজ বুঝিয়ে দেওয়ার পর।"),
      ...section(p, "০৫", "পরের ধাপ"),
      text("সব ঠিক থাকলে নিচের Accept বাটন চাপুন। তারপর অনলাইনে একটা ছোট চুক্তি সাইন করবেন, আর অগ্রিম পেলেই কাজ শুরু।"),
      ...footerBand(p, "{{from_name}}   ·   {{from_phone}}   ·   {{from_email}}"),
    ],
  };
}

/** 5. Creative Pop — violet cover with a pink accent, for designers and creators. */
function creative(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.violet;
  return {
    v: 1,
    page: page(p),
    blocks: [
      ...coverBand(p, { overline: "Hi {{client_name}} ✦", title: "Let's make {{title}} happen", subtitle: "A proposal from {{from_name}}  ·  {{date}}", titleSize: 34 }),
      ...logoBlock(ctx.logo, 12, "right"),
      columns(META, p.accent, { bg: p.soft, radius: 16, size: 13, bold: true }),
      ...section(p, "The idea", "Why this will work"),
      callout(p, "[In a few sentences: what you'll create and why it will work for them.]", { borderColor: p.accent, radius: 12 }),
      ...section(p, "You'll get", "Deliverables"),
      list(SCOPE),
      ...section(p, "The plan", "Timeline"),
      table(TIMELINE, { bg: "#fdf2f8", radius: 12, padding: 10 }),
      ...section(p, "Investment", "What it costs"),
      items(p.band, { desc: "What's included", amount: "Price", total: "Total" }, { borderColor: p.line }),
      text(PAYMENT, { color: p.muted, size: 13 }),
      text("Valid until {{valid_until}} — press Accept below to get started ✦", { align: "center", bold: true, color: p.band }),
      ...footerBand(p, "{{from_name}}   ·   {{from_email}}   ·   {{from_website}}"),
    ],
  };
}

/** 6. Mono Luxe — black and white, big type, lots of air. */
function mono(ctx: ProposalTemplateContext): Doc {
  const p = PALETTES.mono;
  return {
    v: 1,
    page: { ...page(p), padding: 64 },
    blocks: [
      ...coverBand(p, { overline: "Proposal — {{date}}", title: "{{title}}", subtitle: "For {{client_name}}", titleSize: 42, top: 64, bottom: 44 }),
      ...logoBlock(ctx.logo, 12, "left"),
      columns(META, "#6b7280", { padding: 0, size: 13, bold: true, borderWidth: 1, borderSide: "top", borderColor: "#111111" }),
      spacer(10),
      ...body(p, { logo: null }).slice(1),
    ],
  };
}

const BUILDERS: Record<string, (ctx: ProposalTemplateContext) => Doc> = { emerald, midnight, ivory, bangla, creative, mono };

export const PROPOSAL_TEMPLATES: TemplateMeta[] = [
  { id: "emerald", name: { bn: "এমারেল্ড গোল্ড", en: "Emerald & Gold" }, desc: { bn: "গাঢ় সবুজ কভার, সোনালি টাচ", en: "Deep green cover, gold details" } },
  { id: "midnight", name: { bn: "মিডনাইট এক্সিকিউটিভ", en: "Midnight Executive" }, desc: { bn: "এজেন্সি আর বড় প্রজেক্টের জন্য", en: "For agencies and bigger projects" } },
  { id: "ivory", name: { bn: "আইভরি এডিটোরিয়াল", en: "Ivory Editorial" }, desc: { bn: "ক্রিম কাগজ, ম্যাগাজিনের মতো", en: "Warm paper, magazine feel" } },
  { id: "bangla", name: { bn: "বাংলা প্রস্তাব", en: "Bangla Proposal" }, desc: { bn: "পুরোটা বাংলায় লেখা", en: "Written in Bangla" } },
  { id: "creative", name: { bn: "ক্রিয়েটিভ পপ", en: "Creative Pop" }, desc: { bn: "রঙিন, ডিজাইনারদের জন্য", en: "Colourful, for creators" } },
  { id: "mono", name: { bn: "মনো লাক্স", en: "Mono Luxe" }, desc: { bn: "সাদা-কালো, বড় লেখা", en: "Black and white, big type" } },
];

export function isProposalTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

export function buildProposalTemplate(id: string, ctx: ProposalTemplateContext): Doc | null {
  return isProposalTemplateId(id) ? BUILDERS[id](ctx) : null;
}
