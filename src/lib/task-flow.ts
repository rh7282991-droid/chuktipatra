import { balance, beforeCharges, daysBetween, dhakaDate, invoiceRef, received } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import type { Activity, ActivityKind, Contract, Currency, Invoice, Proposal, Task } from "@/lib/types";

/** What the flow reads from each table. */
export type FlowProposal = Pick<
  Proposal,
  "id" | "title" | "total" | "currency" | "status" | "valid_until" | "contract_id" | "invoice_id" | "created_at" | "sent_at" | "viewed_at" | "responded_at"
>;
export type FlowContract = Pick<Contract, "id" | "project_name" | "total_amount" | "currency" | "status" | "deadline" | "created_at" | "sent_at" | "signed_at">;
export type FlowInvoice = Pick<
  Invoice,
  | "id"
  | "number"
  | "title"
  | "total"
  | "paid_amount"
  | "discount"
  | "vat_percent"
  | "currency"
  | "status"
  | "due_date"
  | "contract_id"
  | "created_at"
  | "viewed_at"
  | "paid_at"
>;
export type FlowActivity = Pick<Activity, "id" | "kind" | "body" | "created_at">;
export type FlowTask = Pick<Task, "id" | "title" | "due_date" | "done" | "created_at">;

export interface FlowRows {
  proposals: FlowProposal[];
  contracts: FlowContract[];
  invoices: FlowInvoice[];
  activities: FlowActivity[];
  tasks: FlowTask[];
}

export type StepKey = "made" | "sent" | "seen" | "agreed" | "signed" | "paid" | "declined" | "expired";
/** `on`: the day it happened (YYYY-MM-DD), null while it has not. */
export interface FlowStep {
  key: StepKey;
  on: string | null;
}

export interface FlowCard {
  id: string;
  kind: "proposal" | "contract" | "invoice";
  /** Nothing is written yet: the paper that comes next. */
  blank: boolean;
  href: string | null;
  ref: string;
  amount: number;
  currency: Currency;
  steps: FlowStep[];
  /** done: finished. now: waiting for its next step. later: an earlier paper comes first. stopped: the client said no, or time ran out. */
  state: "done" | "now" | "later" | "stopped";
  /** Contract: the last day of the work. Invoice: the day to pay by. */
  day: string | null;
  lateDays: number;
  /** Invoice paid in part. */
  received: number;
  left: number;
}

export interface FlowJob {
  id: string;
  title: string;
  state: "open" | "done" | "stopped";
  cards: FlowCard[];
}

export interface FlowMoment {
  id: string;
  kind: ActivityKind | "task";
  text: string;
  on: string;
  /** Tasks only. */
  done?: boolean;
  /** An invoice reminder sent by email: the invoice's number. */
  reminder?: string;
}

export interface Flow {
  jobs: FlowJob[];
  moments: FlowMoment[];
}

const day = (stamp: string | null) => (stamp ? (stamp.length > 10 ? dhakaDate(stamp) : stamp) : null);

/** A step nobody recorded, with a later one done, is left out: an invoice can be paid without ever being opened. */
function track(steps: FlowStep[]) {
  const last = steps.findLastIndex((s) => s.on);
  return steps.filter((s, i) => s.on || i > last);
}

const EMPTY = { day: null, lateDays: 0, received: 0, left: 0 };

function proposalCard(p: FlowProposal, today: string): FlowCard {
  const state = proposalState(p, today);
  const end: FlowStep =
    state === "declined"
      ? { key: "declined", on: day(p.responded_at) ?? today }
      : state === "expired"
        ? { key: "expired", on: p.valid_until }
        : { key: "agreed", on: state === "accepted" ? (day(p.responded_at) ?? today) : null };
  return {
    ...EMPTY,
    id: p.id,
    kind: "proposal",
    blank: false,
    href: `/proposals/${p.id}`,
    ref: "",
    amount: Number(p.total),
    currency: p.currency,
    steps: track([{ key: "made", on: day(p.created_at) }, { key: "sent", on: day(p.sent_at) }, { key: "seen", on: day(p.viewed_at) }, end]),
    state: state === "accepted" ? "done" : state === "declined" || state === "expired" ? "stopped" : "now",
  };
}

function contractCard(c: FlowContract): FlowCard {
  return {
    ...EMPTY,
    id: c.id,
    kind: "contract",
    blank: false,
    href: `/contracts/${c.id}`,
    ref: "",
    amount: Number(c.total_amount),
    currency: c.currency,
    steps: track([
      { key: "made", on: day(c.created_at) },
      { key: "sent", on: day(c.sent_at) },
      { key: "signed", on: c.status === "signed" ? day(c.signed_at) : null },
    ]),
    state: c.status === "signed" ? "done" : "now",
    day: c.deadline,
  };
}

function invoiceCard(i: FlowInvoice, today: string): FlowCard {
  const paid = i.status === "paid";
  return {
    id: i.id,
    kind: "invoice",
    blank: false,
    href: `/invoices/${i.id}`,
    ref: invoiceRef(i.number),
    amount: Number(i.total),
    currency: i.currency,
    steps: track([
      { key: "made", on: day(i.created_at) },
      { key: "seen", on: day(i.viewed_at) },
      { key: "paid", on: paid ? day(i.paid_at) : null },
      // Someone who has paid a part does not have to open it first.
    ]).filter((s) => s.key !== "seen" || s.on || received(i) === 0),
    state: paid ? "done" : "now",
    day: i.due_date,
    lateDays: paid ? 0 : Math.max(0, daysBetween(i.due_date, today)),
    received: received(i),
    left: balance(i),
  };
}

/** Everything invoiced, or the paper for what still has to be. */
function nextInvoice(total: number, currency: Currency, invoices: FlowInvoice[], href: string | null): FlowCard | null {
  // Billed in another currency: what is left cannot be told.
  if (invoices.some((i) => i.currency !== currency)) return null;
  const billed = invoices.reduce((s, i) => s + beforeCharges(i), 0);
  const left = Math.round((total - billed) * 100) / 100;
  // Rounding a discount or VAT back out can leave a few paisa.
  if (left < 1) return null;
  return {
    ...EMPTY,
    id: "next",
    kind: "invoice",
    blank: true,
    href,
    ref: "",
    amount: left,
    currency,
    steps: [
      { key: "made", on: null },
      { key: "seen", on: null },
      { key: "paid", on: null },
    ],
    state: "now",
  };
}

function job(id: string, title: string, cards: FlowCard[]): FlowJob {
  const onlyWritten = (c: FlowCard) => c.blank || (c.kind === "contract" && !c.steps.some((s) => s.key === "sent" && s.on));
  // An offer that ran out does not matter once the work went ahead without it.
  const stopped = cards.some((c) => c.state === "stopped") && !cards.some((c) => c.state !== "stopped" && !onlyWritten(c));
  // The client agrees first, then signs, then pays. What was already sent waits for nobody.
  let open = stopped;
  const placed = cards.map((c) => {
    if (c.state !== "now") return c;
    if (open && onlyWritten(c)) return { ...c, state: "later" as const };
    if (c.kind !== "invoice") open = true;
    return c;
  });
  const state = stopped ? "stopped" : placed.every((c) => c.state === "done" || c.state === "stopped") ? "done" : "open";
  // Nothing more is coming once the client has said no.
  return { id, title, state, cards: stopped ? placed.filter((c) => !c.blank) : placed };
}

/** The app writes these lines itself; the papers in the flow already say the same. */
const AUTO = /^(Proposal (drafted|sent|accepted|declined)|Deal (added|won|lost)[: ])/;
const REMINDER = /^Reminder email: (INV-\d+)/;

/**
 * Everything done for one client, sorted into jobs. A job is a proposal, the
 * contract signed after it and the invoices of that contract. The newest comes
 * first. `from` is the task the flow was opened from, and its client.
 */
export function buildFlow(rows: FlowRows, today: string, from: { taskId: string; clientId: string }): Flow {
  const byAge = <T extends { created_at: string }>(list: T[]) => [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const contracts = new Map(rows.contracts.map((c) => [c.id, c]));
  const invoices = byAge(rows.invoices);
  const used = new Set<string>();
  const jobs: { at: string; job: FlowJob }[] = [];

  const add = (id: string, title: string, p: FlowProposal | null, c: FlowContract | null, own: FlowInvoice[]) => {
    [p, c, ...own].forEach((x) => x && used.add(x.id));
    const cards = [p && proposalCard(p, today), c && contractCard(c), ...own.map((i) => invoiceCard(i, today))].filter((x) => x !== null);
    const price = c ? { total: Number(c.total_amount), currency: c.currency } : p ? { total: Number(p.total), currency: p.currency } : null;
    const next =
      price &&
      nextInvoice(price.total, price.currency, own, c?.status === "signed" ? `/invoices/new?contract=${c.id}` : `/invoices/new?client=${from.clientId}`);
    if (next) cards.push(next);
    const at = [p?.created_at, c?.created_at, ...own.map((i) => i.created_at)].reduce<string>((a, b) => (b && b > a ? b : a), "");
    jobs.push({ at, job: job(id, title, cards) });
  };

  for (const p of byAge(rows.proposals)) {
    const c = (p.contract_id && contracts.get(p.contract_id)) || null;
    add(
      p.id,
      p.title,
      p,
      c,
      invoices.filter((i) => !used.has(i.id) && (i.id === p.invoice_id || (c && i.contract_id === c.id))),
    );
  }
  for (const c of byAge(rows.contracts)) {
    if (!used.has(c.id))
      add(
        c.id,
        c.project_name,
        null,
        c,
        invoices.filter((i) => !used.has(i.id) && i.contract_id === c.id),
      );
  }
  for (const i of invoices) {
    if (!used.has(i.id)) add(i.id, i.title, null, null, [i]);
  }

  const moments: FlowMoment[] = [
    ...rows.activities
      .filter((a) => a.kind !== "contract" && a.kind !== "payment" && !AUTO.test(a.body))
      .map((a) => ({ id: a.id, kind: a.kind, text: a.body, on: dhakaDate(a.created_at), at: a.created_at, reminder: REMINDER.exec(a.body)?.[1] })),
    ...rows.tasks
      .filter((x) => x.id !== from.taskId)
      .map((x) => ({ id: x.id, kind: "task" as const, text: x.title, on: x.due_date ?? dhakaDate(x.created_at), at: x.created_at, done: x.done })),
  ]
    .sort((a, b) => b.on.localeCompare(a.on) || b.at.localeCompare(a.at))
    .map(({ at: _, ...m }) => m);

  const order = { open: 0, stopped: 1, done: 1 };
  return { jobs: jobs.sort((a, b) => order[a.job.state] - order[b.job.state] || b.at.localeCompare(a.at)).map((x) => x.job), moments };
}
