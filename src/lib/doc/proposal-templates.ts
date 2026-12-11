/**
 * Ready-made proposal designs. Each is an ordinary document the user can
 * change freely in the designer. {{fields}} are filled in from each proposal;
 * [square brackets] mark what the freelancer writes for this client.
 */
import { uid, type Block, type BlockStyle, type Doc, type PageStyle } from "@/lib/doc/model";
import type { TemplateMeta } from "@/lib/doc/templates";

export interface ProposalTemplateContext {
  logo: string | null;
}

const heading = (text: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "heading", text, style: { bold: true, lineHeight: 1.25, ...style } });
const text = (t: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "text", text: t, style: { lineHeight: 1.65, ...style } });
const list = (items: string[], ordered = false, style: BlockStyle = {}): Block => ({ id: uid(), type: "list", items, ordered, style: { lineHeight: 1.6, ...style } });
const table = (rows: [string, string][], style: BlockStyle = {}): Block => ({ id: uid(), type: "table", rows, style: { borderWidth: 0, padding: 7, ...style } });
const divider = (color = "#d1d5db", width = 100, thickness = 1): Block => ({
  id: uid(),
  type: "divider",
  lineStyle: "solid",
  width,
  style: { color, borderWidth: thickness },
});
const spacer = (height = 16): Block => ({ id: uid(), type: "spacer", height, style: {} });
const items = (accent: string, labels: { desc?: string; amount?: string; total?: string } = {}, style: BlockStyle = {}): Block => ({
  id: uid(),
  type: "items",
  descLabel: labels.desc ?? "What's included",
  amountLabel: labels.amount ?? "Price",
  totalLabel: labels.total ?? "Total investment",
  accent,
  style,
});
const logo = (ctx: ProposalTemplateContext, width: number, align: "left" | "center" | "right" = "left"): Block[] =>
  ctx.logo ? [{ id: uid(), type: "image", src: ctx.logo, width, style: { align } }] : [];

const SCOPE = ["[What you will deliver — first item]", "[Second deliverable]", "[Third deliverable]"];
const TIMELINE: [string, string][] = [
  ["Week 1", "[Kick-off, research and first ideas]"],
  ["Week 2–3", "[Design and build]"],
  ["Week 4", "[Revisions, final files and launch]"],
];
const PAYMENT = "{{advance_percent}} advance ({{advance}}) once the agreement is signed. The balance ({{balance}}) on delivery.";

/** 1. Emerald Classic — green cover band, clear sections. */
function emerald(ctx: ProposalTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "inter", size: 15, padding: 52 };
  const h = (t: string) => heading(t, { size: 18, color: "#006a4e", font: "montserrat" });
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 16),
      heading("PROPOSAL\n{{title}}", { bg: "#0b5240", color: "#ffffff", padding: 30, radius: 12, size: 26, font: "montserrat", letterSpacing: 1 }),
      table([["Prepared for", "{{client_name}}"], ["Prepared by", "{{from_name}}"], ["Date", "{{date}}"], ["Valid until", "{{valid_until}}"]], {
        bg: "#f7fcfa",
        borderWidth: 1,
        borderColor: "#cfe8df",
        padding: 9,
      }),
      spacer(6),
      h("Hello {{client_name}},"),
      text("Thank you for the chance to work on this project. Below is what I understand you need, how I will deliver it, and what it costs. [Add one or two sentences about the client's goal.]"),
      h("What you will get"),
      divider("#a7d7c5"),
      list(SCOPE),
      h("Timeline"),
      divider("#a7d7c5"),
      table(TIMELINE, { borderWidth: 1, borderColor: "#e5e7eb" }),
      h("Investment"),
      divider("#a7d7c5"),
      items("#006a4e"),
      text(PAYMENT, { size: 14, bg: "#ecfdf5", padding: 14, radius: 10 }),
      h("Next step"),
      text("If this looks right, press Accept below. You will then sign a short agreement online, and I will start as soon as the advance arrives."),
      spacer(8),
      text("{{from_name}}  ·  {{from_email}}  ·  {{from_phone}}", { align: "center", size: 12, color: "#6b7280" }),
    ],
  };
}

/** 2. Midnight Executive — dark and gold, for agencies and bigger projects. */
function midnight(ctx: ProposalTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "inter", size: 14, padding: 48 };
  const h = (t: string) => heading(t, { size: 13, color: "#111827", letterSpacing: 2.5, uppercase: true });
  return {
    v: 1,
    page,
    blocks: [
      heading("{{title}}", { bg: "#111827", color: "#ffffff", padding: 34, radius: 8, size: 30, font: "playfair-display" }),
      ...logo(ctx, 14, "right"),
      text("A proposal for {{client_name}}  ·  {{date}}", { color: "#c9a227", uppercase: true, letterSpacing: 1.2, size: 11, bold: true }),
      divider("#c9a227", 14, 3),
      h("The goal"),
      text("[Describe the client's problem and what success looks like for them.]"),
      h("Our approach"),
      list(["[Phase 1 — discovery]", "[Phase 2 — design]", "[Phase 3 — build and launch]"], true),
      h("Timeline"),
      table(TIMELINE, { borderWidth: 1, borderColor: "#e5e7eb", padding: 10 }),
      h("Investment"),
      items("#111827", { total: "Total" }),
      text(PAYMENT, { size: 13, color: "#4b5563" }),
      text("This proposal is valid until {{valid_until}}.", { size: 12, color: "#9ca3af" }),
      divider("#c9a227", 10, 2),
      text("{{from_name}}  ·  {{from_email}}  ·  {{from_website}}", { size: 12, color: "#6b7280" }),
    ],
  };
}

/** 3. Bangla — বাংলায় লেখা প্রস্তাব। */
function bangla(ctx: ProposalTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "hind-siliguri", size: 16, padding: 52 };
  const h = (t: string) => heading(t, { size: 19, color: "#006a4e" });
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 16),
      heading("কাজের প্রস্তাব", { bg: "#006a4e", color: "#ffffff", padding: 20, radius: 10, align: "center", size: 26 }),
      table([["প্রজেক্ট", "{{title}}"], ["যার জন্য", "{{client_name}}"], ["তারিখ", "{{date}}"], ["বৈধ থাকবে", "{{valid_until}} পর্যন্ত"]], {
        borderWidth: 1,
        borderColor: "#d1fae5",
        padding: 9,
      }),
      h("প্রিয় {{client_name}},"),
      text("আপনার প্রজেক্ট নিয়ে কাজ করার সুযোগ দেওয়ার জন্য ধন্যবাদ। নিচে কী কী কাজ করব, কত দিনে করব আর খরচ কত, সব লেখা আছে। [ক্লায়েন্টের লক্ষ্য নিয়ে এক-দুই লাইন লিখুন।]"),
      h("যা যা পাবেন"),
      list(["[প্রথম কাজ]", "[দ্বিতীয় কাজ]", "[তৃতীয় কাজ]"]),
      h("সময়সূচি"),
      table([["১ম সপ্তাহ", "[শুরু আর রিসার্চ]"], ["২য়–৩য় সপ্তাহ", "[ডিজাইন ও কাজ]"], ["৪র্থ সপ্তাহ", "[সংশোধন আর ফাইল হস্তান্তর]"]], {
        borderWidth: 1,
        borderColor: "#e5e7eb",
      }),
      h("খরচ"),
      items("#006a4e", { desc: "বিবরণ", amount: "টাকা", total: "মোট" }),
      text("চুক্তি সাইনের পর {{advance_percent}} অগ্রিম ({{advance}}), বাকি {{balance}} কাজ বুঝিয়ে দেওয়ার পর।", { bg: "#ecfdf5", padding: 14, radius: 10 }),
      h("পরের ধাপ"),
      text("সব ঠিক থাকলে নিচের Accept বাটন চাপুন। তারপর অনলাইনে একটা ছোট চুক্তি সাইন করবেন, আর অগ্রিম পেলেই কাজ শুরু।"),
      text("{{from_name}}  ·  {{from_phone}}  ·  {{from_email}}", { align: "center", size: 13, color: "#6b7280" }),
    ],
  };
}

/** 4. Creative Pop — bright and friendly, for designers and creators. */
function creative(ctx: ProposalTemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1e1b4b", font: "poppins", size: 14, padding: 48 };
  const h = (t: string) => heading(t, { size: 20, color: "#7c3aed" });
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 14, "right"),
      heading("Hi {{client_name}} 👋\nlet's make {{title}} happen", { size: 30, color: "#7c3aed" }),
      text("Proposal from {{from_name}}  ·  {{date}}", { color: "#db2777", bold: true }),
      spacer(4),
      h("The idea"),
      text("[In a few sentences: what you'll create and why it will work for them.]", { bg: "#f5f3ff", padding: 18, radius: 14 }),
      h("You'll get"),
      list(SCOPE),
      h("The plan"),
      table(TIMELINE, { bg: "#fdf2f8", radius: 12, padding: 10 }),
      h("Investment"),
      items("#7c3aed", { total: "Total" }, { borderColor: "#ede9fe" }),
      text(PAYMENT, { color: "#6b7280" }),
      text("Valid until {{valid_until}} — press Accept below to get started ✦", { align: "center", bold: true, color: "#7c3aed" }),
    ],
  };
}

const BUILDERS: Record<string, (ctx: ProposalTemplateContext) => Doc> = { emerald, midnight, bangla, creative };

export const PROPOSAL_TEMPLATES: TemplateMeta[] = [
  { id: "emerald", name: { bn: "এমারেল্ড ক্লাসিক", en: "Emerald Classic" }, desc: { bn: "পরিষ্কার সেকশন, যেকোনো কাজের জন্য", en: "Clear sections, for any job" } },
  { id: "midnight", name: { bn: "মিডনাইট এক্সিকিউটিভ", en: "Midnight Executive" }, desc: { bn: "এজেন্সি আর বড় প্রজেক্টের জন্য", en: "For agencies and bigger projects" } },
  { id: "bangla", name: { bn: "বাংলা প্রস্তাব", en: "Bangla Proposal" }, desc: { bn: "পুরোটা বাংলায় লেখা", en: "Written in Bangla" } },
  { id: "creative", name: { bn: "ক্রিয়েটিভ পপ", en: "Creative Pop" }, desc: { bn: "রঙিন, ডিজাইনারদের জন্য", en: "Colourful, for creators" } },
];

export function isProposalTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

export function buildProposalTemplate(id: string, ctx: ProposalTemplateContext): Doc | null {
  return isProposalTemplateId(id) ? BUILDERS[id](ctx) : null;
}
