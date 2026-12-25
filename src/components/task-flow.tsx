"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { readTaskFlow, setTaskClient } from "@/app/actions/crm";
import { EmptyState, kindTone } from "@/components/crm-ui";
import {
  IconArrowRight,
  IconChat,
  IconCheck,
  IconCheckCircle,
  IconClose,
  IconFile,
  IconMail,
  IconPhone,
  IconReceipt,
  IconSend,
  IconUsers,
  IconWallet,
} from "@/components/icons";
import type { TaskRow } from "@/components/tasks";
import { shortMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import type { Flow, FlowCard, FlowJob, FlowMoment, FlowStep } from "@/lib/task-flow";

type Texts = Dict["crm"]["tasks"]["flow"];
/** Texts, and how to write a day and a number. */
interface Say {
  t: Texts;
  day: (iso: string) => string;
  days: (n: number) => string;
}

const KIND_ICON = { proposal: IconSend, contract: IconFile, invoice: IconReceipt };
const MOMENT_ICON: Record<FlowMoment["kind"], typeof IconChat> = {
  note: IconChat,
  call: IconPhone,
  email: IconMail,
  meeting: IconUsers,
  contract: IconFile,
  payment: IconWallet,
  task: IconCheckCircle,
};
const MOMENTS_SHOWN = 8;

const wrong = (s: FlowStep) => s.key === "declined" || s.key === "expired";
const delay = (i: number) => ({ "--delay": `${i * 0.07}s` }) as CSSProperties;

/** The steps of one paper in a row: a tick for what is done, a ring for what is not. */
function Steps({ card, say: { t, day } }: { card: FlowCard; say: Say }) {
  const next = card.state === "now" ? card.steps.findIndex((s) => !s.on) : -1;
  return (
    <ol className="mt-4 flex">
      {card.steps.map((s, i) => {
        const bad = wrong(s);
        return (
          <li key={s.key} className="relative min-w-0 flex-1 text-center">
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute top-3 right-1/2 left-[-50%] mx-4 h-0.5 -translate-y-1/2 rounded-full ${s.on ? (bad ? "bg-seal-500" : "bg-brand-600") : "bg-line"}`}
              />
            )}
            <span
              aria-hidden
              className={`relative mx-auto grid size-6 place-items-center rounded-full ${
                s.on
                  ? bad
                    ? "bg-seal-600 text-white"
                    : "bg-brand-600 text-white"
                  : i === next
                    ? "bg-white ring-2 ring-amber-500 ring-inset"
                    : "bg-white ring-[1.5px] ring-slate-300 ring-inset"
              }`}
            >
              {s.on ? (
                bad ? (
                  <IconClose size={13} strokeWidth={3} />
                ) : (
                  <IconCheck size={13} strokeWidth={3} />
                )
              ) : (
                i === next && <span className="size-2 rounded-full bg-amber-500" />
              )}
            </span>
            <span
              className={`mt-1.5 block text-[13px] leading-snug font-semibold ${bad ? "text-seal-700" : s.on || i === next ? "text-ink" : "text-slate-500"}`}
            >
              {t.step[s.key]}
              {!bad && <span className="sr-only">: {s.on ? t.done : t.todo}</span>}
            </span>
            {s.on && <span className="block text-[13px] leading-snug text-slate-500">{day(s.on)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

const waitsFor = (card: FlowCard, t: Texts) => t.next[card.steps.find((s) => !s.on)?.key as keyof Texts["next"]];

/** What this paper waits for, or what to know about it. */
function Status({ card, say: { t, day, days } }: { card: FlowCard; say: Say }) {
  const part = card.received > 0 && card.left > 0;
  const facts = [
    part && t.part.replace("{paid}", shortMoney(card.received, card.currency)).replace("{left}", shortMoney(card.left, card.currency)),
    card.day &&
      card.state !== "later" &&
      (card.kind === "contract"
        ? card.state === "done" && t.workBy.replace("{date}", day(card.day))
        : card.state === "now" && !card.lateDays && t.dueOn.replace("{date}", day(card.day))),
  ].filter(Boolean);
  if (card.state !== "now" && facts.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line pt-3 text-sm">
      {card.state === "now" && (
        <span className="flex items-center gap-2 font-semibold text-amber-800">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-amber-500" />
          {waitsFor(card, t)}
        </span>
      )}
      {card.lateDays > 0 && <span className="rounded-full bg-seal-700 px-2.5 py-0.5 text-[13px] font-semibold text-white">{days(card.lateDays)}</span>}
      {facts.map((f) => (
        <span key={String(f)} className="text-slate-600">
          {f}
        </span>
      ))}
    </div>
  );
}

function Paper({ card, index, last, say }: { card: FlowCard; index: number; last: boolean; say: Say }) {
  const { t } = say;
  const Icon = KIND_ICON[card.kind];
  const seal = {
    done: "bg-brand-700 text-white",
    now: "bg-amber-400 text-ink",
    later: "bg-white text-slate-500 ring-[1.5px] ring-slate-300 ring-inset",
    stopped: "bg-seal-600 text-white",
  }[card.state];
  const sheet = {
    done: "border-line bg-white",
    now: "border-amber-400 bg-white shadow-[0_0_0_3px_rgb(251_191_36/0.22)]",
    later: "border-dashed border-slate-300",
    stopped: "border-seal-100 bg-white",
  }[card.state];
  return (
    <li data-now={card.state === "now" || undefined} className="animate-rise relative flex scroll-m-6 gap-3 pb-4 sm:gap-4" style={delay(index)}>
      {!last && (
        <span
          aria-hidden
          className={`absolute top-10 bottom-0 left-5 w-0.5 -translate-x-1/2 ${card.state === "done" ? "bg-brand-600" : "bg-[repeating-linear-gradient(to_bottom,var(--color-slate-300)_0_5px,transparent_5px_10px)]"}`}
        />
      )}
      <span aria-hidden className={`relative grid size-10 shrink-0 place-items-center rounded-full ${seal}`}>
        <Icon size={19} />
      </span>
      <div className={`min-w-0 flex-1 rounded-xl border px-4 py-3.5 ${sheet}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h4 className="flex items-baseline gap-2 text-base font-bold text-ink">
            {t.kind[card.kind]}
            {card.ref && <span className="text-[13px] font-medium text-slate-500">{card.ref}</span>}
          </h4>
          <div className="flex items-center gap-3">
            <span className="font-bold text-ink tabular-nums">{shortMoney(card.amount, card.currency)}</span>
            {card.href && !(card.blank && card.state === "later") && (
              <Link href={card.href} className={`${card.state === "now" ? "btn-primary" : "btn-secondary"} px-3 py-1.5 text-[13px]`}>
                {card.blank ? t.makeInvoice : t.view}
              </Link>
            )}
          </div>
        </div>
        <Steps card={card} say={say} />
        <Status card={card} say={say} />
      </div>
    </li>
  );
}

function Job({ job, say }: { job: FlowJob; say: Say }) {
  const list = useRef<HTMLOListElement>(null);
  const finished = job.state === "done";
  const now = job.cards.find((c) => c.state === "now");
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 text-base font-bold wrap-anywhere text-ink">{job.title}</h3>
        {/* Where things stand, before the whole road: the paper itself can be far down. */}
        {now && (
          <button
            type="button"
            onClick={() => list.current?.querySelector("[data-now]")?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
            className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3.5 py-1.5 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-200"
          >
            {say.t.now.replace("{what}", waitsFor(now, say.t))}
            <IconArrowRight size={14} className="rotate-90" />
          </button>
        )}
      </div>
      <ol ref={list}>
        {job.cards.map((c, i) => (
          <Paper key={c.id} card={c} index={i} last={!finished && i === job.cards.length - 1} say={say} />
        ))}
        {finished && (
          <li className="animate-rise flex items-center gap-3 sm:gap-4" style={delay(job.cards.length)}>
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-700 text-white">
              <IconCheck size={20} strokeWidth={2.6} />
            </span>
            <p className="font-bold text-brand-800">{say.t.allDone}</p>
          </li>
        )}
      </ol>
    </>
  );
}

function Moments({ moments, client, say: { t, day } }: { moments: FlowMoment[]; client: { id: string } | null; say: Say }) {
  return (
    <section>
      <h3 className="text-base font-bold text-ink">{t.talk}</h3>
      {moments.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-slate-600">{t.noTalk}</p>
      ) : (
        <ol className="relative mt-4 space-y-4 before:absolute before:top-3 before:bottom-3 before:left-4 before:w-px before:bg-line">
          {moments.slice(0, MOMENTS_SHOWN).map((m) => {
            const Icon = MOMENT_ICON[m.kind];
            const tone = m.kind === "task" ? (m.done ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500") : kindTone[m.kind];
            return (
              <li key={m.id} className="relative flex gap-3">
                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-white ${tone}`}>
                  <Icon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-slate-500">
                    <span className="font-semibold text-slate-700">{t.moment[m.kind]}</span>
                    {m.kind === "task" && `, ${m.done ? t.done : t.todo}`}
                    {" · "}
                    {day(m.on)}
                  </p>
                  <p className="mt-0.5 line-clamp-4 text-sm leading-relaxed wrap-anywhere text-ink">
                    {m.reminder ? t.reminder.replace("{no}", m.reminder) : m.text}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {client && (
        <Link href={`/clients/${client.id}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
          {t.clientPage}
          <IconArrowRight size={15} />
        </Link>
      )}
    </section>
  );
}

/** The shape of a flow, while it is being fetched. */
function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="animate-pulse space-y-4 p-4 motion-reduce:animate-none sm:p-6">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-4">
          <span className="size-10 shrink-0 rounded-full bg-slate-200" />
          <span className="h-32 flex-1 rounded-xl bg-slate-200/70" />
        </div>
      ))}
    </div>
  );
}

const Alone = ({ text, action }: { text: string; action?: ReactNode }) => (
  <div className="grid flex-1 place-items-center">
    <EmptyState icon={<IconUsers />} text={text} action={action} />
  </div>
);

/**
 * A note, opened: the road of the work done for its client so far. Each paper
 * shows which of its steps are done and what it waits for now; the calls,
 * meetings and other tasks stand beside it.
 */
export function TaskFlow({
  task,
  sheet,
  when,
  sample,
  clients,
  t,
  say,
  action,
  onClose,
}: {
  task: TaskRow;
  /** The colour class of the note. */
  sheet: string;
  /** The note's own date label. */
  when: ReactNode;
  /** The made-up flow of a sample note. */
  sample?: Flow;
  clients: { id: string; name: string }[];
  t: Texts;
  say: Omit<Say, "t">;
  /** The note's own button. */
  action?: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [flow, setFlow] = useState<Flow | null | undefined>(sample);
  const [picked, setPicked] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, save] = useTransition();
  const clientId = task.client?.id;
  const words: Say = { t, ...say };

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (sample || !clientId) return;
    let live = true;
    setFlow(undefined);
    readTaskFlow(task.id, clientId)
      .catch(() => null)
      .then((f) => live && setFlow(f));
    return () => {
      live = false;
    };
  }, [sample, clientId, task.id, attempt]);

  const job = flow?.jobs.find((j) => j.id === picked) ?? flow?.jobs[0];
  // A sample's client has no page to go to.
  const client = sample ? null : (task.client ?? null);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`flow-${task.id}`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(62rem,calc(100vw-1.5rem))] max-w-none translate-y-3 cursor-auto overflow-hidden rounded-2xl bg-paper text-ink opacity-0 shadow-lift transition-[opacity,translate] duration-200 ease-out backdrop:bg-ink/50 open:translate-y-0 open:opacity-100 motion-reduce:transition-none starting:open:translate-y-3 starting:open:opacity-0"
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
        <header className={`shrink-0 bg-[linear-gradient(150deg,rgb(255_255_255/0.38),transparent_55%)] px-4 py-4 sm:px-6 ${sheet}`}>
          <div className="flex min-h-9 items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
              {when}
              {task.client && (
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink/80">
                  <IconUsers size={15} className="shrink-0" />
                  <span className="truncate">{task.client.name}</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={t.close}
              title={t.close}
              className="-mr-1 grid size-10 shrink-0 place-items-center rounded-full bg-white/55 transition-colors hover:bg-white"
            >
              <IconClose size={20} />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2
              id={`flow-${task.id}`}
              className="max-h-24 min-w-0 flex-1 basis-60 overflow-y-auto text-xl leading-relaxed font-bold wrap-anywhere sm:text-2xl sm:leading-relaxed"
            >
              {task.title}
            </h2>
            {action}
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {!task.client ? (
            <Alone
              text={t.noClient}
              action={
                !sample &&
                clients.length > 0 && (
                  <select
                    className="input w-64 max-w-full"
                    aria-label={t.pickClient}
                    value=""
                    disabled={saving}
                    onChange={(e) => {
                      const id = e.target.value;
                      if (id) save(() => setTaskClient(task.id, id));
                    }}
                  >
                    <option value="">{t.pickClient}</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )
              }
            />
          ) : flow === undefined ? (
            <Loading label={t.loading} />
          ) : flow === null ? (
            <Alone
              text={t.failed}
              action={
                <button type="button" className="btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
                  {t.retry}
                </button>
              }
            />
          ) : (
            <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_19rem]">
              <section className="min-w-0 p-4 sm:p-6">
                {job && flow.jobs.length > 1 && (
                  <div role="group" aria-label={t.jobs} className="mb-5 flex flex-wrap gap-2">
                    {flow.jobs.map((j) => {
                      const on = j.id === job.id;
                      const dot = { open: "bg-amber-400", done: "bg-brand-500", stopped: "bg-seal-500" }[j.state];
                      return (
                        <button
                          key={j.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setPicked(j.id)}
                          className={`inline-flex min-h-9 max-w-full items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors ${
                            on ? "bg-ink text-white" : "bg-white text-slate-700 ring-1 ring-line ring-inset hover:bg-paper-dark"
                          }`}
                        >
                          <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />
                          <span className="max-w-56 truncate">{j.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {job ? (
                  <Job key={job.id} job={job} say={words} />
                ) : (
                  <Alone
                    text={t.noJobs}
                    action={
                      client && (
                        <Link href={`/proposals/new?client=${client.id}`} className="btn-primary">
                          {t.makeProposal}
                        </Link>
                      )
                    }
                  />
                )}
              </section>
              <aside className="border-t border-line bg-white p-4 sm:p-6 lg:border-t-0 lg:border-l">
                <Moments moments={flow.moments} client={client} say={words} />
              </aside>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
