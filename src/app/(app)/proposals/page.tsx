import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/crm-ui";
import { DocList, Sheet, Steps, type Tone } from "@/components/doc-list";
import { IconPlus, IconSend } from "@/components/icons";
import { StagePanel } from "@/components/stage-panel";
import { totalLine } from "@/lib/crm";
import { demoProposals, type ProposalRow } from "@/lib/demo-proposals";
import { shortDate, shortMoney } from "@/lib/format";
import { getDict, type Dict } from "@/lib/i18n";
import { daysBetween, todayISO } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import { createClient } from "@/lib/supabase/server";
import type { ProposalState } from "@/lib/types";

/** Turned down and run out share one stop: neither became a deal. */
const STAGES = ["draft", "sent", "accepted", "closed"] as const;
type Stage = (typeof STAGES)[number];
const stageOf = (s: ProposalState): Stage => (s === "declined" || s === "expired" ? "closed" : s);

const DOT: Record<Stage, string> = { draft: "bg-slate-400", sent: "bg-amber-500", accepted: "bg-brand-500", closed: "bg-slate-300" };
const TONE: Record<Stage, Tone> = { draft: "draft", sent: "wait", accepted: "done", closed: "closed" };

/** What the client has done with it so far, and how long it still stands. */
function note(r: ProposalRow, state: ProposalState, t: Dict, locale: string, today: string): string {
  const l = t.proposals.list;
  const on = (iso: string | null) => (iso ? l.on.replace("{date}", shortDate(iso, locale)) : "");
  if (state === "draft") return l.draft;
  if (state === "expired") return on(r.valid_until);
  if (state !== "sent") return on(r.responded_at);
  const seen = r.viewed_at ? l.seen : l.unseen;
  if (!r.valid_until) return seen;
  const days = daysBetween(today, r.valid_until);
  return `${seen}, ${days > 0 ? l.left.replace("{n}", days.toLocaleString(locale)) : l.today}`;
}

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { lang, t } = await getDict();
  const tp = t.proposals;
  const sp = await searchParams;
  const stage = STAGES.find((s) => s === sp.stage) ?? null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("proposals")
    .select("id, title, client_name, client_id, total, currency, status, valid_until, created_at, viewed_at, responded_at")
    .order("created_at", { ascending: false });
  const today = todayISO();
  // Nothing of their own yet: sample proposals show what the page will look like.
  const demo = !error && data.length === 0;
  const all = (demo ? demoProposals(today) : ((data ?? []) as ProposalRow[])).map((r) => ({ ...r, state: proposalState(r, today) }));
  const at = (s: Stage | null) => (s ? all.filter((r) => stageOf(r.state) === s) : all);
  const rows = at(stage);
  const locale = lang === "bn" ? "bn-BD" : "en-GB";

  const newButton = (
    <Link href="/proposals/new" className="btn-primary">
      <IconPlus size={16} />
      {tp.newProposal}
    </Link>
  );

  if (all.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader title={tp.title} />
        <div className="card p-0">
          <EmptyState icon={<IconSend />} text={tp.empty} action={newButton} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={tp.title} action={newButton} />
      {demo && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[13px] font-semibold text-amber-900">{tp.demo}</span>
          {tp.demoNote}
        </p>
      )}
      <StagePanel
        label={t.dashboard.status}
        cells={[null, ...STAGES].map((s) => ({
          key: s ?? "all",
          href: s ? `/proposals?stage=${s}` : "/proposals",
          label: s === null ? tp.all : s === "closed" ? tp.closed : tp.state[s],
          count: at(s).length.toLocaleString(locale),
          money: totalLine(at(s).map((r) => ({ value: r.total, currency: r.currency }))),
          dot: s ? DOT[s] : undefined,
          active: s === stage,
          next: s === "sent" || s === "accepted",
        }))}
      />
      {rows.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconSend />} text={stage ? tp.list.none[stage] : tp.empty} />
        </div>
      ) : (
        <DocList
          rows={rows.map((r) => {
            const tone = TONE[stageOf(r.state)];
            return {
              id: r.id,
              href: demo ? undefined : `/proposals/${r.id}`,
              title: r.title,
              client: { name: r.client_name, id: r.client_id },
              sheet: <Sheet kind="proposal" tone={tone} />,
              bars: <Steps at={r.state === "draft" ? 1 : r.state === "accepted" ? 3 : 2} tone={tone} />,
              tone,
              status: tp.state[r.state],
              note: note(r, r.state, t, locale, today),
              money: shortMoney(r.total, r.currency),
              date: shortDate(r.created_at, locale),
            };
          })}
        />
      )}
    </div>
  );
}
