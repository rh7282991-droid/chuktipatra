/**
 * Ready-made designed contracts. Each one is an ordinary document the user
 * can change freely in the designer; [square brackets] mark what to fill in.
 */
import { coverBand, facts, PALETTES } from "@/lib/doc/kit";
import { uid, type Block, type BlockStyle, type Doc, type PageStyle } from "@/lib/doc/model";

export interface TemplateContext {
  title: string;
  clientName: string;
  freelancerName: string;
  amount: number | null;
  currency: "BDT" | "USD";
  /** e.g. "10 December 2026" */
  date: string;
  logo: string | null;
}

export interface TemplateMeta {
  id: string;
  name: { bn: string; en: string };
  desc: { bn: string; en: string };
}

// ------------------------------------------------------------------ builders

const heading = (text: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "heading", text, style: { bold: true, lineHeight: 1.25, ...style } });
const text = (t: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "text", text: t, style: { lineHeight: 1.65, ...style } });
const list = (items: string[], ordered = false, style: BlockStyle = {}): Block => ({ id: uid(), type: "list", items, ordered, style: { lineHeight: 1.6, ...style } });
const table = (rows: [string, string][], style: BlockStyle = {}): Block => ({
  id: uid(),
  type: "table",
  rows,
  style: { borderWidth: 1, borderColor: "#d1d5db", padding: 10, ...style },
});
const divider = (color = "#d1d5db", width = 100, lineStyle: "solid" | "dashed" | "dotted" = "solid", thickness = 1): Block => ({
  id: uid(),
  type: "divider",
  lineStyle,
  width,
  style: { color, borderWidth: thickness },
});
const spacer = (height = 16): Block => ({ id: uid(), type: "spacer", height, style: {} });
const signatures = (leftLabel = "Freelancer", rightLabel = "Client", style: BlockStyle = {}): Block => ({
  id: uid(),
  type: "signatures",
  leftLabel,
  rightLabel,
  style,
});
const logo = (ctx: TemplateContext, width: number, align: "left" | "center" | "right" = "left"): Block[] =>
  ctx.logo ? [{ id: uid(), type: "image", src: ctx.logo, width, style: { align } }] : [];

function money(ctx: TemplateContext, part = 1) {
  if (!ctx.amount) return "[amount]";
  const n = Math.round(ctx.amount * part * 100) / 100;
  return `${ctx.currency} ${n.toLocaleString("en-US")}`;
}
const bnDigits = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
const BN_MONTHS: Record<string, string> = {
  January: "জানুয়ারি", February: "ফেব্রুয়ারি", March: "মার্চ", April: "এপ্রিল", May: "মে", June: "জুন",
  July: "জুলাই", August: "আগস্ট", September: "সেপ্টেম্বর", October: "অক্টোবর", November: "নভেম্বর", December: "ডিসেম্বর",
};
const bnDate = (s: string) => bnDigits(s.replace(/[A-Z][a-z]+/g, (m) => BN_MONTHS[m] ?? m));

// ------------------------------------------------------------------ templates

/** 1. Emerald Classic — a complete general freelance agreement. */
function emerald(ctx: TemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "source-serif", size: 15, padding: 56 };
  const sec = (n: number, t: string) => [
    spacer(6),
    heading(`${n}. ${t}`, { size: 17, color: "#006a4e", font: "montserrat" }),
    divider("#a7d7c5"),
  ];
  return {
    v: 1,
    page,
    blocks: [
      ...coverBand(PALETTES.emerald, { overline: `Agreement  ·  ${ctx.date}`, title: "Freelance Service Agreement", subtitle: ctx.title, titleSize: 34 }),
      ...logo(ctx, 14, "right"),
      facts(PALETTES.emerald, [
        ["Client", ctx.clientName],
        ["Total fee", money(ctx)],
        ["Delivery", "[delivery date]"],
      ]),
      text(`This agreement is made on ${ctx.date} between ${ctx.freelancerName} (the "Freelancer") and ${ctx.clientName} (the "Client").`, {
        color: "#4b5563", italic: true,
      }),
      ...sec(1, "Scope of work"),
      text("The Freelancer will provide the following services: [describe the work in a few clear sentences]. Anything not listed here is outside the scope and will be quoted separately."),
      ...sec(2, "Deliverables"),
      list(["[Deliverable 1]", "[Deliverable 2]", "[Deliverable 3]"]),
      ...sec(3, "Payment"),
      list(
        [
          `Advance: ${money(ctx, 0.5)} (50%) before work starts.`,
          `Balance: ${money(ctx, 0.5)} (50%) on delivery of the final files.`,
          "Payment method: [bank transfer / bKash / Payoneer / Wise].",
          "Invoices are due within 7 days. Late payments may pause the work.",
        ],
        true,
      ),
      ...sec(4, "Revisions"),
      text("The fee includes [2] rounds of revisions. Further revisions or changes in direction will be charged at [rate] per round, agreed in writing first."),
      ...sec(5, "Ownership and use"),
      text("Ownership of the final deliverables passes to the Client once the full fee is paid. The Freelancer may show the work in a portfolio unless the Client asks otherwise in writing."),
      ...sec(6, "Confidentiality"),
      text("Both parties will keep each other's private information confidential, during the project and after it ends."),
      ...sec(7, "Ending the agreement"),
      text("Either party may end this agreement with 7 days' written notice. The Client pays for all work completed up to that date; the advance is not refundable once work has started."),
      spacer(20),
      signatures(),
    ],
  };
}

/** 2. Midnight Executive — software / website development with milestones. */
function midnight(ctx: TemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "inter", size: 14, padding: 56 };
  const sec = (t: string) => [
    spacer(8),
    heading(t.toUpperCase(), { size: 13, letterSpacing: 2.5, color: "#111827", borderWidth: 0, padding: 0 }),
    divider("#c9a227", 12, "solid", 3),
  ];
  return {
    v: 1,
    page,
    blocks: [
      ...coverBand(PALETTES.midnight, {
        overline: `Development agreement  ·  ${ctx.date}`,
        title: "Website & Software\nDevelopment Agreement",
        subtitle: `${ctx.title}  ·  Prepared for ${ctx.clientName}`,
        titleSize: 32,
        top: 52,
        bottom: 36,
      }),
      ...logo(ctx, 14, "right"),
      facts(PALETTES.midnight, [
        ["Developer", ctx.freelancerName],
        ["Client", ctx.clientName],
        ["Total", money(ctx)],
      ]),
      ...sec("Project overview"),
      text(`${ctx.freelancerName} (the "Developer") will design and build [what is being built] for ${ctx.clientName} (the "Client"), as described in this agreement.`),
      ...sec("Milestones and payments"),
      table(
        [
          ["1. Kick-off & design", `${money(ctx, 0.3)}  ·  due on signing`],
          ["2. Development", `${money(ctx, 0.4)}  ·  due [date]`],
          ["3. Launch & handover", `${money(ctx, 0.3)}  ·  due on launch`],
          ["Total", money(ctx)],
        ],
        { borderColor: "#e5e7eb", padding: 12 },
      ),
      ...sec("Technical terms"),
      list([
        "Hosting, domain and paid third-party services are paid by the Client unless listed above.",
        "The Client provides content (text, images, logins) by [date]; delays move the timeline.",
        "Bugs reported within 30 days of launch are fixed free of charge.",
        "New features after sign-off are quoted separately.",
      ]),
      ...sec("Intellectual property"),
      text("After full payment the Client owns the final code and design made for this project. Open-source libraries keep their own licences. The Developer may reuse general, non-confidential know-how."),
      ...sec("Support"),
      text("After the free 30-day period, support is available at [rate] per hour or through a separate monthly plan."),
      ...sec("Termination"),
      text("Either party may end the agreement with 14 days' written notice. Completed milestones are paid in full; work in progress is paid in proportion."),
      spacer(24),
      signatures("Developer", "Client"),
    ],
  };
}

/** 3. Minimal Mono — consulting / monthly retainer. */
function minimal(ctx: TemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#111827", font: "inter", size: 14, padding: 72 };
  const sec = (t: string) => [spacer(10), heading(t.toUpperCase(), { size: 11, letterSpacing: 3, color: "#6b7280" })];
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 14, "left"),
      heading("Retainer Agreement", { size: 38, letterSpacing: -0.5 }),
      text(`${ctx.freelancerName} — ${ctx.clientName}\n${ctx.date}`, { color: "#6b7280" }),
      divider("#111827", 100, "solid", 2),
      ...sec("Services"),
      text(`Ongoing [consulting / design / development / marketing] support for ${ctx.clientName}, on a monthly basis, for the project "${ctx.title}".`),
      ...sec("Terms"),
      table(
        [
          ["Monthly fee", `${money(ctx)} per month`],
          ["Hours included", "[20] hours per month"],
          ["Extra hours", "[rate] per hour, approved in advance"],
          ["Billing", "Invoiced on the 1st, due by the 7th"],
          ["Response time", "Within 1 working day"],
          ["Notice period", "30 days, in writing"],
        ],
        { borderWidth: 0, padding: 9, lineHeight: 1.5 },
      ),
      divider("#e5e7eb"),
      ...sec("How it works"),
      list(
        [
          "Requests are sent by [email / Slack / WhatsApp].",
          "Unused hours do not carry over to the next month.",
          "A short report of hours used is shared every month.",
        ],
        true,
      ),
      ...sec("Ownership & confidentiality"),
      text("Work paid for under this retainer belongs to the Client. Both parties keep each other's information confidential."),
      ...sec("Ending"),
      text("Either party can end the retainer with 30 days' notice. The final month is billed in proportion to the days worked."),
      spacer(28),
      signatures("Consultant", "Client", { size: 13 }),
    ],
  };
}

/** 4. Royal Gold — premium event / photography services. */
function royal(ctx: TemplateContext): Doc {
  const page: PageStyle = { bg: "#fffbeb", color: "#3f3422", font: "lora", size: 15, padding: 64 };
  const sec = (t: string) => [spacer(8), heading(t, { size: 20, color: "#7c5e10", font: "playfair-display", align: "center" }), divider("#c9a227", 18, "solid", 2)];
  return {
    v: 1,
    page,
    blocks: [
      ...logo(ctx, 18, "center"),
      heading("Service Agreement", { size: 40, color: "#7c5e10", font: "playfair-display", align: "center", italic: true }),
      text(ctx.title.toUpperCase(), { align: "center", letterSpacing: 3, size: 12, bold: true, color: "#a16207" }),
      divider("#c9a227", 60, "dotted", 2),
      text(`Between ${ctx.freelancerName} (the "Provider") and ${ctx.clientName} (the "Client"), dated ${ctx.date}.`, { align: "center", italic: true }),
      ...sec("Event details"),
      table(
        [
          ["Event", "[wedding / corporate event / product shoot]"],
          ["Date & time", "[date], [start] – [end]"],
          ["Venue", "[venue and address]"],
          ["Coverage", "[number] hours"],
        ],
        { borderColor: "#e8d8a8", bg: "#fffdf5", padding: 11 },
      ),
      ...sec("Package"),
      list(["[number] edited high-resolution photos / a [length] highlight film", "Private online gallery for download", "Delivery within [21] days of the event"]),
      ...sec("Fees"),
      table(
        [
          ["Package fee", money(ctx)],
          ["Booking deposit", `${money(ctx, 0.3)} to reserve the date (non-refundable)`],
          ["Balance", `${money(ctx, 0.7)} due [7] days before the event`],
          ["Travel", "[included / charged at cost]"],
        ],
        { borderColor: "#e8d8a8", bg: "#fffdf5", padding: 11 },
      ),
      ...sec("Cancellation"),
      text("If the Client cancels, the deposit is kept. One change of date is free if requested at least [30] days ahead and the Provider is available."),
      ...sec("Usage"),
      text("The Client may use the final work for personal and promotional purposes. The Provider keeps copyright and may show selected work in a portfolio unless agreed otherwise."),
      spacer(24),
      divider("#c9a227", 100, "solid", 1),
      signatures("Provider", "Client"),
    ],
  };
}

/** 5. বাংলা চুক্তিপত্র — সম্পূর্ণ বাংলায় সেবা চুক্তি। */
function bangla(ctx: TemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1f2937", font: "hind-siliguri", size: 16, padding: 56 };
  const sec = (n: number, t: string) => [
    spacer(4),
    heading(`${bnDigits(String(n))}. ${t}`, { size: 18, color: "#006a4e", font: "noto-serif-bengali", bg: "#ecfdf5", padding: 10, radius: 8 }),
  ];
  const amount = ctx.amount ? bnDigits(money(ctx).replace("BDT", "৳").replace("USD", "$")) : "[টাকার পরিমাণ]";
  return {
    v: 1,
    page,
    blocks: [
      ...coverBand(PALETTES.bangla, { overline: `চুক্তিপত্র  ·  ${bnDate(ctx.date)}`, title: "সেবা প্রদান চুক্তিপত্র", subtitle: ctx.title, align: "center", titleSize: 34 }),
      ...logo(ctx, 16, "center"),
      facts(PALETTES.bangla, [
        ["সেবাদাতা", ctx.freelancerName],
        ["ক্লায়েন্ট", ctx.clientName],
        ["মোট মূল্য", amount],
      ]),
      text(`আজ ${bnDate(ctx.date)} তারিখে ${ctx.freelancerName} (এরপর "সেবাদাতা") এবং ${ctx.clientName} (এরপর "ক্লায়েন্ট")-এর মধ্যে নিচের শর্তে এই চুক্তি সম্পাদিত হলো।`, { align: "center", color: "#4b5563" }),
      ...sec(1, "কাজের বিবরণ"),
      text(`প্রকল্প: ${ctx.title}। সেবাদাতা ক্লায়েন্টের জন্য [কাজের বিস্তারিত বিবরণ] সম্পন্ন করবেন। এখানে উল্লেখ নেই এমন কাজ আলাদা চুক্তি বা মূল্যে করা হবে।`),
      ...sec(2, "মূল্য ও পরিশোধ"),
      table(
        [
          ["মোট মূল্য", amount],
          ["অগ্রিম", "কাজ শুরুর আগে ৫০%"],
          ["বাকি টাকা", "কাজ বুঝিয়ে দেওয়ার সময় ৫০%"],
          ["পরিশোধের মাধ্যম", "[ব্যাংক / বিকাশ / নগদ]"],
        ],
        { borderColor: "#a7d7c5", padding: 10 },
      ),
      ...sec(3, "সময়সীমা"),
      text("কাজ শুরু: [তারিখ]। কাজ জমা: [তারিখ]। ক্লায়েন্টের কাছ থেকে তথ্য বা অনুমোদন আসতে দেরি হলে সময়সীমা সেই অনুযায়ী বাড়বে।"),
      ...sec(4, "সংশোধন"),
      text("এই মূল্যের মধ্যে [২] বার সংশোধন অন্তর্ভুক্ত। এর বেশি সংশোধনের জন্য আগে থেকে আলোচনা করে আলাদা মূল্য নির্ধারণ হবে।"),
      ...sec(5, "মালিকানা ও গোপনীয়তা"),
      list([
        "সম্পূর্ণ মূল্য পরিশোধের পর চূড়ান্ত কাজের মালিকানা ক্লায়েন্টের।",
        "সেবাদাতা নিজের পোর্টফোলিওতে কাজটি দেখাতে পারবেন, যদি না ক্লায়েন্ট লিখিতভাবে নিষেধ করেন।",
        "দুই পক্ষই একে অপরের গোপন তথ্য গোপন রাখবেন।",
      ]),
      ...sec(6, "চুক্তি বাতিল"),
      text("যেকোনো পক্ষ ৭ দিনের লিখিত নোটিশ দিয়ে চুক্তি বাতিল করতে পারবেন। বাতিলের দিন পর্যন্ত করা কাজের মূল্য ক্লায়েন্ট পরিশোধ করবেন; কাজ শুরু হয়ে গেলে অগ্রিম ফেরতযোগ্য নয়।"),
      ...sec(7, "বিরোধ নিষ্পত্তি"),
      text("কোনো মতবিরোধ হলে দুই পক্ষ প্রথমে আলোচনার মাধ্যমে সমাধানের চেষ্টা করবেন। এই চুক্তি বাংলাদেশের প্রচলিত আইন অনুযায়ী পরিচালিত হবে।"),
      spacer(20),
      signatures("সেবাদাতা", "ক্লায়েন্ট"),
    ],
  };
}

/** 6. Creative Studio — design & branding projects. */
function creative(ctx: TemplateContext): Doc {
  const page: PageStyle = { bg: "#ffffff", color: "#1e1b4b", font: "poppins", size: 14, padding: 52 };
  const sec = (t: string) => [spacer(6), heading(t, { size: 15, color: "#5b21b6", bg: "#ede9fe", padding: 10, radius: 10 })];
  return {
    v: 1,
    page,
    blocks: [
      ...coverBand(PALETTES.violet, { overline: `${ctx.title}  ✦`, title: "Design & Branding Agreement", subtitle: `For ${ctx.clientName}`, titleSize: 32 }),
      ...logo(ctx, 14, "right"),
      text(`Made on ${ctx.date} between ${ctx.freelancerName} (the "Designer") and ${ctx.clientName} (the "Client").`, { align: "center", color: "#6b7280", size: 13 }),
      ...sec("The brief"),
      text("[Describe the brand, the audience and the goal of the project in a few sentences.]"),
      ...sec("What you get"),
      list(["[Logo — primary and secondary versions]", "[Colour palette and typography]", "[Brand guide PDF]", "Source files (AI / Figma) and exports (PNG, SVG, PDF)"]),
      ...sec("Process & timeline"),
      list(["Discovery call and moodboard — [date]", "First concepts — [date]", "Revisions and refinement — [date]", "Final files delivered — [date]"], true),
      ...sec("Fees"),
      table(
        [
          ["Project fee", money(ctx)],
          ["To start", `${money(ctx, 0.5)} (50%)`],
          ["On final delivery", `${money(ctx, 0.5)} (50%)`],
        ],
        { borderColor: "#ddd6fe", padding: 11, radius: 10 },
      ),
      ...sec("Revisions"),
      text("Includes [3] concepts and [2] rounds of revisions on the chosen concept. Extra rounds are [rate] each."),
      ...sec("Usage & credit"),
      text("After full payment, the Client owns the final chosen design. Unused concepts stay with the Designer. The Designer may show the project in a portfolio after launch."),
      ...sec("Kill fee"),
      text("If the Client stops the project after work has started, the advance is kept and any completed stage is paid in full."),
      spacer(20),
      signatures("Designer", "Client"),
    ],
  };
}

const BUILDERS: Record<string, (ctx: TemplateContext) => Doc> = { emerald, midnight, minimal, royal, bangla, creative };

export const TEMPLATES: TemplateMeta[] = [
  {
    id: "emerald",
    name: { bn: "এমেরাল্ড ক্লাসিক", en: "Emerald Classic" },
    desc: { bn: "যেকোনো ফ্রিল্যান্স কাজের জন্য পূর্ণাঙ্গ চুক্তি", en: "A complete agreement for any freelance job" },
  },
  {
    id: "midnight",
    name: { bn: "মিডনাইট এক্সিকিউটিভ", en: "Midnight Executive" },
    desc: { bn: "ওয়েবসাইট ও সফটওয়্যার, মাইলস্টোন সহ", en: "Websites & software, with milestones" },
  },
  {
    id: "minimal",
    name: { bn: "মিনিমাল মনো", en: "Minimal Mono" },
    desc: { bn: "কনসাল্টিং বা মাসিক রিটেইনার", en: "Consulting or a monthly retainer" },
  },
  {
    id: "royal",
    name: { bn: "রয়্যাল গোল্ড", en: "Royal Gold" },
    desc: { bn: "ইভেন্ট, ফটোগ্রাফি ও প্রিমিয়াম সার্ভিস", en: "Events, photography & premium services" },
  },
  {
    id: "bangla",
    name: { bn: "বাংলা চুক্তিপত্র", en: "Bangla Agreement" },
    desc: { bn: "সম্পূর্ণ বাংলায় লেখা সেবা চুক্তি", en: "A service agreement written fully in Bangla" },
  },
  {
    id: "creative",
    name: { bn: "ক্রিয়েটিভ স্টুডিও", en: "Creative Studio" },
    desc: { bn: "ডিজাইন ও ব্র্যান্ডিং প্রজেক্ট", en: "Design & branding projects" },
  },
];

export function isTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

/** The template's document for these details (the blank page if unknown). */
export function buildTemplate(id: string, ctx: TemplateContext): Doc | null {
  return isTemplateId(id) ? BUILDERS[id](ctx) : null;
}

/** Placeholder details for gallery previews. */
export function sampleContext(lang: "bn" | "en"): TemplateContext {
  return {
    title: lang === "bn" ? "লোগো ডিজাইন" : "Logo design",
    clientName: "Nova Studio",
    freelancerName: lang === "bn" ? "আপনার নাম" : "Your Name",
    amount: 500,
    currency: "USD",
    date: "10 December 2026",
    logo: null,
  };
}
