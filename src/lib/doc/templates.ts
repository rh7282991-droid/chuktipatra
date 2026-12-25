/**
 * Ready-made designed contracts, one for each common kind of work. Each is an
 * ordinary document the user can change freely in the designer. What the form
 * asked for is written in; [square brackets] mark what it did not know.
 */
import { art, checks, columns, divider, heading, label, lines, logoChip, PALETTES, row, spacer, text, type Palette } from "@/lib/doc/kit";
import { uid, type Block, type BlockStyle, type Doc, type FontId, type LeafBlock } from "@/lib/doc/model";
import { shortMoney } from "@/lib/format";

export interface TemplateContext {
  title: string;
  clientName: string;
  freelancerName: string;
  amount: number | null;
  currency: "BDT" | "USD";
  /** e.g. "10 December 2026" */
  date: string;
  logo: string | null;
  /** What will be delivered, one entry each. */
  work?: string[];
  /** The last day, e.g. "15 January 2027"; "" when it is still to be agreed. */
  delivery?: string;
  /** Percent paid before the work starts; 50 when not given. */
  advance?: number;
}

export interface TemplateMeta {
  id: string;
  name: { bn: string; en: string };
  desc: { bn: string; en: string };
  /** Contracts paid every month: no delivery day and no advance. */
  monthly?: true;
}

// ------------------------------------------------------------------ builders

const page = (p: Palette, size = 14, padding = 56) => ({ bg: p.paper, color: p.ink, font: p.body, size, padding });

const signatures = (leftLabel: string, rightLabel: string, style: BlockStyle = {}): Block => ({ id: uid(), type: "signatures", leftLabel, rightLabel, style });

const bnDigits = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
const BN_MONTHS: Record<string, string> = {
  January: "জানুয়ারি",
  February: "ফেব্রুয়ারি",
  March: "মার্চ",
  April: "এপ্রিল",
  May: "মে",
  June: "জুন",
  July: "জুলাই",
  August: "আগস্ট",
  September: "সেপ্টেম্বর",
  October: "অক্টোবর",
  November: "নভেম্বর",
  December: "ডিসেম্বর",
};
const bnDate = (s: string) => bnDigits(s.replace(/[A-Z][a-z]+/g, (m) => BN_MONTHS[m] ?? m));

/** A share of the price, e.g. "৳22,500". */
function money(ctx: TemplateContext, part = 1): string {
  if (!ctx.amount) return "[amount]";
  return shortMoney(Math.round(ctx.amount * part * 100) / 100, ctx.currency);
}
const advance = (ctx: TemplateContext) => Math.min(100, Math.max(0, ctx.advance ?? 50));

/** The form's list of work, or gaps to fill in. */
const workList = (ctx: TemplateContext, gaps: string[]) => (ctx.work?.length ? ctx.work : gaps);
const delivery = (ctx: TemplateContext) => (ctx.delivery === "" ? "To be agreed" : (ctx.delivery ?? "[delivery date]"));
const deliveredBy = (ctx: TemplateContext) =>
  ctx.delivery === "" ? "Both sides agree on the delivery date in writing before the work starts." : `The work is delivered by ${delivery(ctx)}.`;

/** When the money is due, as cards with the sums big. */
function payCards(
  ctx: TemplateContext,
  accent: string,
  style: BlockStyle,
  w = { first: "To start", last: "On delivery", all: "Before work starts", end: "On delivery" },
): LeafBlock {
  const a = advance(ctx);
  const cells: [string, string][] =
    a === 0
      ? [[`${w.end} (100%)`, money(ctx)]]
      : a === 100
        ? [[`${w.all} (100%)`, money(ctx)]]
        : [
            [`${w.first} (${a}%)`, money(ctx, a / 100)],
            [`${w.last} (${100 - a}%)`, money(ctx, 1 - a / 100)],
          ];
  return columns(cells, accent, { padding: 18, radius: 12, bold: true, size: 21, lineHeight: 1.35, ...style });
}

type Clause = [title: string, blocks: LeafBlock[]];
/** Numbered clauses: the number and title on the left, the words on the right. */
const clauses = (list: Clause[], o: { accent: string; ink: string; font: FontId; line?: string; size?: number; num?: (i: number) => string }): Block[] =>
  list.flatMap(([title, blocks], i): Block[] => [
    ...(o.line ? [divider(o.line)] : [spacer(6)]),
    row([
      {
        width: 32,
        blocks: [
          text(o.num ? o.num(i + 1) : String(i + 1).padStart(2, "0"), { size: 13, bold: true, color: o.accent, lineHeight: 1.2 }),
          heading(title, { size: o.size ?? 17, font: o.font, color: o.ink, lineHeight: 1.3 }),
        ],
      },
      { width: 68, blocks },
    ]),
  ]);

/** The sender's logo and name on the left, the date on the right. */
function brand(ctx: TemplateContext, o: { color: string; muted: string; font?: FontId; right?: string; style?: BlockStyle }): Block {
  const name = heading(ctx.freelancerName, { size: 16, font: o.font, color: o.color, lineHeight: 1.3 });
  const date = text(o.right ?? ctx.date, { size: 13, color: o.muted, align: "right" });
  return row(
    ctx.logo
      ? [
          { width: 10, blocks: [logoChip(ctx.logo)] },
          { width: 56, blocks: [name] },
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

/** Who agrees with whom, in one sentence. */
const between = (ctx: TemplateContext, role: string) =>
  `This agreement is between ${ctx.freelancerName} (the "${role}") and ${ctx.clientName} (the "Client"), made on ${ctx.date} for the project "${ctx.title}".`;

const REVISIONS = "The price includes 2 rounds of changes. More rounds, or a change of direction, are priced and agreed in writing first.";
const PAY_TERMS = "Invoices are due within 7 days. If a payment is late, the work pauses until it arrives and the delivery date moves with it.";
const PRIVACY = "Both sides keep each other's private information private, during the project and after it ends.";
const ending = (role: string) =>
  `Either side can end this agreement with 7 days' written notice. The Client pays for the work done up to that day. The advance is not returned once the ${role} has started.`;

// ------------------------------------------------------------------ templates

/** 1. Emerald: a complete agreement for any freelance job. */
function emerald(ctx: TemplateContext): Doc {
  const p = PALETTES.emerald;
  const band = { bleed: true, bg: p.band } as const;
  const flat = { ...band, padding: 0 } as const;
  const gold = "#e3c25a";
  return {
    v: 1,
    page: page(p),
    blocks: [
      spacer(34, band),
      brand(ctx, { color: p.onBand, muted: "#b9d0c6", style: band }),
      art("waves", 130, { a: "#4f9079", b: gold, bg: p.band }),
      heading("Service Agreement", { ...flat, size: 54, font: p.display, bold: false, color: p.onBand, lineHeight: 1.1 }),
      text(ctx.title, { ...flat, size: 18, color: gold }),
      spacer(28, band),
      spacer(10),
      columns(
        [
          ["Client", ctx.clientName],
          ["Total price", money(ctx)],
          ["Delivery", delivery(ctx)],
        ],
        "#8a6d12",
        { bg: p.soft, padding: 18, radius: 12, size: 16, bold: true },
      ),
      text(between(ctx, "Freelancer"), { size: 15, lineHeight: 1.65 }),
      ...clauses(
        [
          [
            "What will be done",
            [
              checks(workList(ctx, ["[What you will deliver]", "[Second item]"]), p.band),
              text("Anything not listed here is extra work and gets its own price.", { color: p.muted }),
            ],
          ],
          ["Price and payment", [payCards(ctx, "#8a6d12", { bg: p.soft }), text(PAY_TERMS)]],
          ["Time", [text(`${deliveredBy(ctx)} If the Client is late with content or feedback, the date moves by the same number of days.`)]],
          ["Changes", [text(REVISIONS)]],
          [
            "Ownership",
            [
              text(
                "The finished work belongs to the Client once the full price is paid. The Freelancer may show it in a portfolio unless the Client asks in writing not to.",
              ),
            ],
          ],
          ["Privacy", [text(PRIVACY)]],
          ["Ending early", [text(ending("Freelancer"))]],
        ],
        { accent: "#8a6d12", ink: p.band, font: p.display, line: p.line, size: 19 },
      ),
      spacer(10),
      signatures("Freelancer", "Client", { bg: p.soft, padding: 26, radius: 14 }),
    ],
  };
}

/** 2. Midnight: websites and software, paid by milestone. */
function midnight(ctx: TemplateContext): Doc {
  const p: Palette = { ...PALETTES.midnight, accent: "#8d6b22" };
  const band = { bleed: true, bg: p.band } as const;
  const flat = { ...band, padding: 0 } as const;
  const sand = "#dfc07f";
  // The advance, then the rest in two halves. No advance or all of it up front leaves fewer stages.
  const first = ctx.advance === undefined ? 30 : advance(ctx);
  const half = Math.round((100 - first) / 2);
  const stages = (
    [
      ["Start", first, "before work starts"],
      ["Development", first === 100 ? 0 : 100 - first - half, "when the first working version is shown"],
      ["Launch", first === 100 ? 0 : half, "before it goes live"],
    ] as const
  )
    .filter(([, part]) => part > 0)
    .map(([name, part, when]): [string, string] => [name, `${money(ctx, part / 100)} (${part}%), ${when}`]);
  return {
    v: 1,
    page: page(p),
    blocks: [
      art("dots", 170, { a: "#4d6396", b: sand, bg: p.band }),
      label(`Agreement  ·  ${ctx.date}`, sand, flat),
      heading("Website and Software\nDevelopment", { ...flat, size: 46, font: p.display, bold: false, color: p.onBand, lineHeight: 1.15 }),
      text(`${ctx.title}, for ${ctx.clientName}`, { ...flat, size: 17, color: "#c3cbe0" }),
      spacer(26, band),
      columns(
        [
          ["Developer", ctx.freelancerName],
          ["Client", ctx.clientName],
          ["Total price", money(ctx)],
          ["Launch", delivery(ctx)],
        ],
        p.accent,
        { bleed: true, bg: p.soft, padding: 18, size: 15, bold: true },
      ),
      spacer(6),
      text(between(ctx, "Developer"), { size: 15, lineHeight: 1.65 }),
      ...clauses(
        [
          [
            "What will be built",
            [
              checks(workList(ctx, ["[Pages or features to build]", "[Second item]"]), p.band),
              text("New features asked for later are priced separately.", { color: p.muted }),
            ],
          ],
          ["Milestones", [lines(stages, p.line), text(PAY_TERMS)]],
          ["From the Client", [text("Text, images and logins arrive before development starts. Hosting, domain and paid services are bought by the Client.")]],
          ["Testing and fixes", [text("Bugs reported within 30 days of launch are fixed free of charge.")]],
          [
            "Code and design",
            [text("After full payment the Client owns the code and design made for this project. Open source parts keep their own licences.")],
          ],
          ["Privacy", [text(PRIVACY)]],
          [
            "Ending early",
            [
              text(
                "Either side can end this agreement with 14 days' written notice. Finished milestones are paid in full, and work in progress in proportion.",
              ),
            ],
          ],
        ],
        { accent: p.accent, ink: p.ink, font: p.display, line: p.line, size: 19 },
      ),
      spacer(10),
      signatures("Developer", "Client", { bg: p.soft, padding: 26, radius: 8 }),
    ],
  };
}

/** 3. Creative: logos and branding. */
function creative(ctx: TemplateContext): Doc {
  const p: Palette = { ...PALETTES.violet, band: "#4a1fa3", accent: "#6d28d9" };
  const lime = "#d8fb4b";
  const band = { bleed: true, bg: p.band } as const;
  const flat = { ...band, padding: 0 } as const;
  return {
    v: 1,
    page: page(p, 14, 54),
    blocks: [
      art("tiles", 190, { a: "#9a6cf0", b: lime, bg: p.band }),
      spacer(6, band),
      heading("Design Agreement", { ...flat, size: 56, font: p.display, color: p.onBand, lineHeight: 1.05, letterSpacing: -2 }),
      text(`${ctx.title}, for ${ctx.clientName}`, { ...flat, size: 18, color: "#d3c4f5" }),
      spacer(22, band),
      columns(
        [
          ["Designer", ctx.freelancerName],
          ["Total price", money(ctx)],
          ["Final files", delivery(ctx)],
        ],
        p.band,
        { bleed: true, bg: lime, color: "#1b1033", padding: 16, size: 16, bold: true },
      ),
      spacer(6),
      text(between(ctx, "Designer"), { size: 15, lineHeight: 1.65 }),
      ...clauses(
        [
          [
            "What you get",
            [
              checks(workList(ctx, ["[Logo, or what you will design]", "[Second item]"]), p.accent),
              text("Final files come ready for print and screen.", { color: p.muted }),
            ],
          ],
          [
            "How we work",
            [
              checks(
                ["A short call about the brand and what you like", "First ideas to choose from", "Changes to the idea you pick", "Final files"],
                p.band,
                true,
              ),
            ],
          ],
          ["Price and payment", [payCards(ctx, p.accent, { bg: p.soft, radius: 18 }), text(PAY_TERMS)]],
          ["Changes", [text("The price includes 2 rounds of changes to the chosen idea. More rounds are priced and agreed first.")]],
          [
            "Ownership",
            [
              text(
                "The chosen design belongs to the Client once the full price is paid. Ideas that were not chosen stay with the Designer, who may show the project in a portfolio after launch.",
              ),
            ],
          ],
          ["Stopping early", [text("If the Client stops the project, the advance is kept and every finished stage is paid in full.")]],
        ],
        { accent: p.accent, ink: p.band, font: p.display, size: 18 },
      ),
      spacer(12),
      signatures("Designer", "Client", { bg: p.soft, padding: 26, radius: 22 }),
    ],
  };
}

/** 4. Cobalt: digital marketing, month by month. */
function cobalt(ctx: TemplateContext): Doc {
  const p = PALETTES.cobalt;
  return {
    v: 1,
    page: page(p, 14, 54),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted }),
      spacer(8),
      heading("Marketing Agreement", { size: 52, font: p.display, color: p.accent, lineHeight: 1.05, letterSpacing: -2 }),
      text(`${ctx.title}, for ${ctx.clientName}`, { size: 18 }),
      spacer(4),
      art("pills", 170, { a: "#93a5ff", b: "#ffd35c", bg: p.band }, { bleed: undefined, radius: 24 }),
      columns(
        [
          ["Monthly fee", money(ctx)],
          ["Paid", "Start of each month"],
          ["Notice", "30 days"],
        ],
        p.accent,
        { bg: p.soft, padding: 18, radius: 16, size: 17, bold: true },
      ),
      text(between(ctx, "Marketer"), { size: 15, lineHeight: 1.65 }),
      ...clauses(
        [
          [
            "Every month",
            [
              checks(workList(ctx, ["[Posts, ads or pages you will manage]", "[Second item]"]), p.accent),
              text("Extra work in a month is priced separately.", { color: p.muted }),
            ],
          ],
          [
            "Fee",
            [
              text(
                `The fee is ${money(ctx)} a month, paid before the month starts. The money spent on ads is separate and is paid by the Client directly to the platform.`,
              ),
            ],
          ],
          ["Approval", [text("The Marketer shares the plan first. If there is no answer within 2 working days, it goes ahead as planned.")]],
          ["Accounts", [text("Pages, ad accounts and data always belong to the Client. The Client gives access and can take it back at any time.")]],
          ["Report", [text("A simple report every month shows what was done and what came of it. Sales or a number of followers cannot be promised.")]],
          ["Privacy", [text(PRIVACY)]],
          ["Ending", [text("Either side can end this agreement with 30 days' written notice. Months already paid for are completed.")]],
        ],
        { accent: p.accent, ink: p.ink, font: p.display, line: p.line, size: 17 },
      ),
      spacer(10),
      signatures("Marketer", "Client", { bg: p.soft, padding: 26, radius: 18 }),
    ],
  };
}

/** 5. Coral: video and content. */
function coral(ctx: TemplateContext): Doc {
  const p = PALETTES.coral;
  return {
    v: 1,
    page: page(p, 14, 56),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted }),
      spacer(10),
      row(
        [
          {
            width: 62,
            blocks: [
              heading("Video and Content Agreement", { size: 46, font: p.display, color: p.accent, lineHeight: 1.08, letterSpacing: -1.5 }),
              text(`${ctx.title}, for ${ctx.clientName}`, { size: 17 }),
            ],
          },
          { width: 38, blocks: [art("tiles", 200, { a: "#ff9d7a", b: "#ffe2b8", bg: p.band }, { bleed: undefined, radius: 22 })] },
        ],
        { gap: 28, valign: "center" },
      ),
      spacer(6),
      columns(
        [
          ["Creator", ctx.freelancerName],
          ["Total price", money(ctx)],
          ["Delivery", delivery(ctx)],
        ],
        p.accent,
        { bg: p.soft, padding: 18, radius: 16, size: 16, bold: true },
      ),
      text(between(ctx, "Creator"), { size: 15, lineHeight: 1.65 }),
      ...clauses(
        [
          ["What will be made", [checks(workList(ctx, ["[Videos or content you will make]", "[Second item]"]), p.accent)]],
          ["Before we start", [text("The Client sends footage, logos and any script. The Creator uses only music and clips that are allowed to be used.")]],
          ["Price and payment", [payCards(ctx, p.accent, { bg: p.soft, radius: 16 }), text(PAY_TERMS)]],
          ["Changes", [text("Each video includes 2 rounds of changes. New footage or a new script counts as new work.")]],
          [
            "Files and rights",
            [
              text(
                "The finished videos belong to the Client once the full price is paid. Project files are shared only if agreed. The Creator may show the work in a portfolio.",
              ),
            ],
          ],
          ["Keeping files", [text("Raw files are kept for 30 days after delivery, then deleted.")]],
          ["Ending early", [text(ending("Creator"))]],
        ],
        { accent: p.accent, ink: p.ink, font: p.display, line: p.line, size: 17 },
      ),
      spacer(10),
      signatures("Creator", "Client", { bg: p.soft, padding: 26, radius: 20 }),
    ],
  };
}

/** 6. Royal: weddings, events and photography, on ivory paper. */
function royal(ctx: TemplateContext): Doc {
  const p: Palette = { ...PALETTES.ivory, paper: "#fdfaf3", accent: "#94702b", display: "playfair-display" };
  const mid = { align: "center" } as const;
  const a = advance(ctx);
  const part = (title: string, blocks: Block[]): Block[] => [
    spacer(14),
    heading(title, { ...mid, size: 25, font: p.display, color: p.accent, bold: false }),
    ...blocks,
  ];
  return {
    v: 1,
    page: page(p, 15, 64),
    blocks: [
      art("rings", 150, { a: p.line, b: "#c4a05a", bg: "#f3ead6" }),
      spacer(12),
      ...(ctx.logo ? [logoChip(ctx.logo, 12, { align: "center", bg: undefined, padding: 0 })] : []),
      heading("Event Agreement", { ...mid, size: 58, font: p.display, bold: false, color: p.ink, lineHeight: 1.1 }),
      text(`${ctx.title}, for ${ctx.clientName}`, { ...mid, size: 19, italic: true, font: p.display, color: p.accent }),
      spacer(4),
      divider(p.accent, 100, 3),
      divider(p.accent, 100, 1),
      text(between(ctx, "Provider"), { ...mid, size: 16, lineHeight: 1.7 }),
      ...part("The day", [
        lines(
          [
            ["Event date", ctx.delivery || "[event date]"],
            ["Place", "Confirmed by the Client in writing"],
            ["Total price", money(ctx)],
          ],
          p.line,
        ),
      ]),
      ...part("What is included", [checks(workList(ctx, ["[Hours of coverage]", "[Photos, film or album]"]), p.accent)]),
      ...part("Payment", [
        payCards(
          ctx,
          p.accent,
          { ...mid, bg: p.soft, radius: 0 },
          { first: "To hold the date", last: "Before the event", all: "To hold the date", end: "Before the event" },
        ),
        text(
          a === 0
            ? "The full price is paid 7 days before the event."
            : a === 100
              ? "The payment holds the date and is not returned."
              : "The first payment holds the date and is not returned. The rest is paid 7 days before the event.",
          mid,
        ),
      ]),
      ...part("If plans change", [
        text(
          "The date can be moved once, free of charge, if the Provider is told 30 days ahead and is free on the new date. If the Provider cannot come, all money is returned.",
          mid,
        ),
      ]),
      ...part("Delivery and use", [
        text(
          "The finished work arrives within 21 days of the event. The Client may use it freely. The Provider keeps the copyright and may show selected work unless the Client asks otherwise.",
          mid,
        ),
      ]),
      spacer(16),
      signatures("Provider", "Client", { bg: p.soft, padding: 28 }),
    ],
  };
}

/** 7. Minimal: consulting or a monthly retainer, in black and white. */
function minimal(ctx: TemplateContext): Doc {
  const p = PALETTES.mono;
  return {
    v: 1,
    page: page(p, 14, 60),
    blocks: [
      brand(ctx, { color: p.ink, muted: p.muted }),
      spacer(20),
      heading("Monthly\nRetainer", { size: 92, font: "inter", color: p.ink, lineHeight: 0.95, letterSpacing: -5 }),
      text(`${ctx.title}, for ${ctx.clientName}`, { size: 18 }),
      spacer(10),
      divider(p.ink, 100, 2),
      columns(
        [
          ["Monthly fee", money(ctx)],
          ["Paid", "1st of the month"],
          ["Notice", "30 days"],
        ],
        p.muted,
        { padding: 0, radius: 0, size: 17, bold: true },
      ),
      divider("#c9c9ce"),
      spacer(4),
      text(between(ctx, "Consultant"), { size: 15, lineHeight: 1.65 }),
      ...clauses(
        [
          ["Every month", [checks(workList(ctx, ["[What you will do each month]", "[Second item]"]), p.ink)]],
          ["Fee", [text(`${money(ctx)} a month, invoiced on the 1st and due by the 7th. Work outside this list is agreed and priced first.`)]],
          ["Working together", [text("Requests are answered within 1 working day. A short summary of the work is shared at the end of each month.")]],
          ["Ownership", [text("Work paid for under this agreement belongs to the Client.")]],
          ["Privacy", [text(PRIVACY)]],
          ["Ending", [text("Either side can end this agreement with 30 days' written notice. The last month is billed for the days worked.")]],
        ],
        { accent: p.muted, ink: p.ink, font: "inter", line: "#c9c9ce", size: 17 },
      ),
      spacer(10),
      divider(p.ink, 100, 2),
      signatures("Consultant", "Client"),
    ],
  };
}

/** 8. Bangla: জামদানি কভার, পুরো চুক্তি বাংলায়। */
function bangla(ctx: TemplateContext): Doc {
  const p: Palette = { ...PALETTES.bangla, band: "#8a1526", accent: "#a3172c", soft: "#fdf4ec", line: "#f0dfd6", ink: "#2a1517", muted: "#7d6163" };
  const band = { bleed: true, bg: p.band } as const;
  const flat = { ...band, padding: 0 } as const;
  const gold = "#ffc857";
  const price = (part = 1) => (ctx.amount ? bnDigits(money(ctx, part)) : "[কত টাকা]");
  const day =
    ctx.delivery === ""
      ? "কাজ কবে জমা হবে, সেটা কাজ শুরুর আগে দুজনে মিলে লিখে ঠিক করে নেবেন।"
      : `কাজ জমা দেওয়ার শেষ দিন ${ctx.delivery ? bnDate(ctx.delivery) : "[জমার তারিখ]"}।`;
  const a = advance(ctx);
  const pay: [string, string][] =
    a === 0 || a === 100
      ? [[a ? "কাজ শুরুর আগে (১০০%)" : "কাজ বুঝে পেয়ে (১০০%)", price()]]
      : [
          [`শুরুতে (${bnDigits(String(a))}%)`, price(a / 100)],
          [`কাজ শেষে (${bnDigits(String(100 - a))}%)`, price(1 - a / 100)],
        ];
  return {
    v: 1,
    page: page(p, 16, 56),
    blocks: [
      art("jamdani", 150, { a: "#e58a8f", b: gold, bg: p.band }),
      heading("চুক্তিপত্র", { ...flat, size: 62, font: p.display, bold: false, color: p.onBand, align: "center", lineHeight: 1.3 }),
      text(ctx.title, { ...flat, size: 20, bold: true, color: gold, align: "center" }),
      spacer(24, band),
      spacer(10),
      columns(
        [
          ["কাজ করবেন", ctx.freelancerName],
          ["ক্লায়েন্ট", ctx.clientName],
          ["মোট দাম", price()],
        ],
        p.accent,
        { bg: p.soft, padding: 18, radius: 14, bold: true, size: 17 },
      ),
      text(`আজ ${bnDate(ctx.date)} তারিখে ${ctx.freelancerName} (যিনি কাজ করবেন) আর ${ctx.clientName} (ক্লায়েন্ট) নিচের শর্তগুলোতে রাজি হয়ে এই চুক্তি করছেন।`, {
        size: 17,
        lineHeight: 1.7,
      }),
      ...clauses(
        [
          [
            "কী কাজ হবে",
            [checks(workList(ctx, ["[কী কাজ করবেন]", "[দ্বিতীয় কাজ]"]), p.band), text("এখানে যে কাজ লেখা নেই, তার দাম আলাদা করে ঠিক হবে।", { color: p.muted })],
          ],
          [
            "দাম আর টাকা দেওয়া",
            [
              columns(pay, p.accent, { bg: p.soft, padding: 18, radius: 14, bold: true, size: 21, lineHeight: 1.35 }),
              text("ইনভয়েস পাওয়ার ৭ দিনের মধ্যে টাকা দিতে হবে। টাকা আসতে দেরি হলে কাজ বন্ধ থাকবে, জমার তারিখও পিছিয়ে যাবে।"),
            ],
          ],
          ["সময়", [text(`${day} ক্লায়েন্ট কোনো তথ্য বা মতামত দিতে যত দিন দেরি করবেন, তারিখও তত দিন পিছিয়ে যাবে।`)]],
          ["রিভিশন", [text("এই দামের মধ্যে ২ বার রিভিশন আছে। এর বেশি লাগলে আগে দাম ঠিক করে নিতে হবে।")]],
          [
            "কাজের মালিক কে",
            [
              text(
                `পুরো টাকা দেওয়া হয়ে গেলে কাজের মালিক ক্লায়েন্ট। ${ctx.freelancerName} নিজের পোর্টফোলিওতে কাজটা দেখাতে পারবেন, তবে ক্লায়েন্ট লিখে মানা করলে পারবেন না।`,
              ),
            ],
          ],
          ["গোপন তথ্য", [text("কেউ কারও গোপন তথ্য বাইরের কাউকে জানাবেন না, কাজ শেষ হওয়ার পরেও না।")]],
          [
            "চুক্তি বাতিল",
            [
              text(
                "দুজনের যে কেউ ৭ দিন আগে লিখে জানিয়ে চুক্তি শেষ করতে পারবেন। সেই দিন পর্যন্ত যতটুকু কাজ হয়েছে, তার টাকা ক্লায়েন্ট দেবেন। কাজ শুরু হয়ে গেলে অ্যাডভান্স ফেরত দেওয়া হবে না।",
              ),
            ],
          ],
          ["ঝামেলা হলে", [text("কোনো ঝামেলা হলে আগে দুজনে কথা বলে মেটানোর চেষ্টা করবেন। এই চুক্তি বাংলাদেশের আইন অনুযায়ী চলবে।")]],
        ],
        { accent: p.accent, ink: p.band, font: p.body, line: p.line, size: 20, num: (i) => bnDigits(String(i).padStart(2, "0")) },
      ),
      spacer(10),
      signatures("যিনি কাজ করবেন", "ক্লায়েন্ট", { bg: p.soft, padding: 26, radius: 16 }),
    ],
  };
}

const BUILDERS: Record<string, (ctx: TemplateContext) => Doc> = { emerald, midnight, creative, cobalt, coral, royal, minimal, bangla };

export const TEMPLATES: TemplateMeta[] = [
  {
    id: "emerald",
    name: { bn: "যেকোনো কাজ", en: "Any job" },
    desc: { bn: "সব ধরনের ফ্রিল্যান্স কাজের পুরো চুক্তি", en: "A complete agreement for any freelance job" },
  },
  {
    id: "midnight",
    name: { bn: "ওয়েবসাইট ও সফটওয়্যার", en: "Websites & software" },
    desc: { bn: "তিন ধাপে টাকা, ফ্রি বাগ ফিক্স", en: "Paid in three milestones" },
  },
  { id: "creative", name: { bn: "লোগো ও ব্র্যান্ডিং", en: "Logo & branding" }, desc: { bn: "ডিজাইনারদের জন্য", en: "For designers" } },
  {
    id: "cobalt",
    name: { bn: "ডিজিটাল মার্কেটিং", en: "Digital marketing" },
    desc: { bn: "মাসে মাসে ফি, অ্যাডের খরচ আলাদা", en: "A monthly fee, ad money separate" },
    monthly: true,
  },
  { id: "coral", name: { bn: "ভিডিও ও কনটেন্ট", en: "Video & content" }, desc: { bn: "এডিটিং, রিল, কনটেন্ট", en: "Editing, reels, content" } },
  {
    id: "royal",
    name: { bn: "ইভেন্ট ও ফটোগ্রাফি", en: "Events & photography" },
    desc: { bn: "বুকিং মানি আর তারিখ বদলের নিয়ম", en: "Booking money and changes of date" },
  },
  {
    id: "minimal",
    name: { bn: "মাসিক কাজ", en: "Monthly retainer" },
    desc: { bn: "কনসাল্টিং বা মাসে মাসে কাজ", en: "Consulting, month by month" },
    monthly: true,
  },
  { id: "bangla", name: { bn: "বাংলা চুক্তিপত্র", en: "Bangla agreement" }, desc: { bn: "জামদানি ডিজাইন, পুরোটা বাংলায়", en: "Jamdani cover, all in Bangla" } },
];

export function isTemplateId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(BUILDERS, id);
}

/** The template's document for these details (the blank page if unknown). */
export function buildTemplate(id: string, ctx: TemplateContext): Doc | null {
  return isTemplateId(id) ? BUILDERS[id](ctx) : null;
}

/** Details for the gallery where the user has not typed any yet. */
export function sampleContext(lang: "bn" | "en"): TemplateContext {
  return {
    title: "New website",
    clientName: "Nova Studio",
    freelancerName: lang === "bn" ? "আপনার নাম" : "Your Name",
    amount: 45000,
    currency: "BDT",
    date: "10 December 2026",
    logo: null,
    work: ["Design of five pages", "Phone and desktop versions", "Setup on your own domain"],
    delivery: "15 January 2027",
  };
}
