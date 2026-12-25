import { addDays } from "@/lib/invoices";
import { buildFlow, type Flow, type FlowRows } from "@/lib/task-flow";

/**
 * The flows behind the sample notes, by the note's id (see demo-tasks.ts).
 * They go through the same code as real ones, and lead nowhere.
 */
export function demoFlows(today: string): Record<string, Flow> {
  const day = (ago: number) => addDays(today, -ago);
  const at = (ago: number) => `${day(ago)}T06:00:00Z`;

  /** A proposal and its contract. Each number is how many days ago it happened; `workBy` is how many days are left. */
  const deal = (
    title: string,
    total: number,
    p: { made: number; sent: number; seen?: number; agreed?: number },
    c?: { sent: number; signed: number; workBy: number },
    currency: "BDT" | "USD" = "BDT",
  ): Pick<FlowRows, "proposals" | "contracts"> => ({
    proposals: [
      {
        id: `p-${title}`,
        title,
        total,
        currency,
        status: p.agreed === undefined ? "sent" : "accepted",
        valid_until: day(p.sent - 14),
        contract_id: `c-${title}`,
        invoice_id: null,
        created_at: at(p.made),
        sent_at: at(p.sent),
        viewed_at: p.seen === undefined ? null : at(p.seen),
        responded_at: p.agreed === undefined ? null : at(p.agreed),
      },
    ],
    contracts: [
      {
        id: `c-${title}`,
        project_name: title,
        total_amount: total,
        currency,
        status: c ? "signed" : "draft",
        deadline: day(-(c?.workBy ?? 30)),
        created_at: at(p.made),
        sent_at: c ? at(c.sent) : null,
        signed_at: c ? at(c.signed) : null,
      },
    ],
  });
  const bill = (
    title: string,
    number: number,
    total: number,
    made: number,
    due: number,
    more: { seen?: number; paid?: number; part?: number } = {},
  ): FlowRows["invoices"][number] => ({
    id: `i-${number}`,
    number,
    title,
    total,
    paid_amount: more.part ?? 0,
    discount: 0,
    vat_percent: 0,
    currency: "BDT",
    status: more.paid === undefined ? "unpaid" : "paid",
    due_date: day(due),
    contract_id: `c-${title}`,
    created_at: at(made),
    viewed_at: more.seen === undefined ? null : at(more.seen),
    paid_at: more.paid === undefined ? null : day(more.paid),
  });
  const talks = (rows: [kind: FlowRows["activities"][number]["kind"], ago: number, body: string][]) =>
    rows.map(([kind, ago, body], i) => ({ id: `a-${i}`, kind, body, created_at: at(ago) }));
  const tasks = (rows: [title: string, ago: number][]) =>
    rows.map(([title, ago], i) => ({ id: `t-${i}`, title, due_date: day(ago), done: true, created_at: at(ago + 1) }));

  const shop = "অনলাইন শপ, বিকাশ পেমেন্ট সহ";
  const logo = "লোগো ও ব্র্যান্ড গাইড";
  const site = "রেস্টুরেন্টের ওয়েবসাইট ও অনলাইন অর্ডার";

  const rows: Record<string, FlowRows> = {
    "demo-1": {
      ...deal(shop, 85000, { made: 41, sent: 40, seen: 39, agreed: 38 }, { sent: 38, signed: 36, workBy: -8 }),
      invoices: [bill(shop, 4, 42500, 36, 29, { seen: 36, paid: 34 }), bill(shop, 7, 42500, 9, 2, { seen: 8, part: 20000 })],
      activities: talks([
        ["call", 1, "বাকি টাকা এই সপ্তাহে বিকাশে পাঠাবেন বলেছেন।"],
        ["meeting", 10, "পুরো শপ দেখানো হয়েছে, পছন্দ করেছেন।"],
        ["note", 30, "প্রোডাক্টের ছবি ক্লায়েন্ট নিজে দেবেন।"],
      ]),
      tasks: tasks([["শপ চালু করে লিংক পাঠানো", 9]]),
    },
    "demo-2": {
      ...deal("Mobile app UI design", 650, { made: 4, sent: 3 }, undefined, "USD"),
      invoices: [],
      activities: talks([["call", 5, "৮টা স্ক্রিনের ডিজাইন লাগবে, এক মাসের মধ্যে।"]]),
      tasks: tasks([["আগের কাজের নমুনা পাঠানো", 4]]),
    },
    "demo-3": {
      ...deal(logo, 18000, { made: 9, sent: 9, seen: 8, agreed: 7 }, { sent: 7, signed: 6, workBy: 8 }),
      invoices: [bill(logo, 9, 9000, 6, -1, { seen: 6, paid: 5 })],
      activities: talks([
        ["meeting", 4, "মাটির রঙ আর হাতে আঁকা ধরনের লোগো চান।"],
        ["call", 10, "নতুন ব্র্যান্ড, লোগোর সাথে প্যাকেটের ডিজাইনও লাগতে পারে।"],
      ]),
      tasks: tasks([["লোগোর তিনটা আইডিয়া আঁকা", 2]]),
    },
  };
  const restaurant: FlowRows = {
    ...deal(site, 45000, { made: 13, sent: 12, seen: 12, agreed: 10 }, { sent: 9, signed: 4, workBy: 20 }),
    invoices: [bill(site, 10, 22500, 4, -3, { seen: 4, paid: 3 })],
    activities: talks([
      ["meeting", 2, "মেনু আর খাবারের ছবি পাওয়া গেছে।"],
      ["call", 11, "অনলাইন অর্ডারে ক্যাশ অন ডেলিভারি রাখতে হবে।"],
    ]),
    tasks: [],
  };
  rows["demo-4"] = restaurant;
  rows["demo-6"] = restaurant;

  const flows: Record<string, Flow> = {};
  for (const [id, r] of Object.entries(rows)) {
    const flow = buildFlow(r, today, { taskId: "", clientId: "" });
    flows[id] = { ...flow, jobs: flow.jobs.map((j) => ({ ...j, cards: j.cards.map((c) => ({ ...c, href: null })) })) };
  }
  return flows;
}
