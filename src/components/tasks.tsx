"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { addTask, deleteTask, toggleTask, type CrmState } from "@/app/actions/crm";
import { IconCalendar, IconCheck, IconPlus, IconTrash, IconUsers } from "@/components/icons";

export interface TaskRow {
  id: string;
  title: string;
  due_date: string | null;
  done: boolean;
  client?: { id: string; name: string } | null;
}

export interface TaskLabels {
  overdue: string;
  today: string;
  delete: string;
}

function dueInfo(due: string | null, today: string) {
  if (!due) return { tone: "text-slate-400", key: "none" as const };
  if (due < today) return { tone: "text-seal-600", key: "overdue" as const };
  if (due === today) return { tone: "text-amber-700", key: "today" as const };
  return { tone: "text-slate-500", key: "later" as const };
}

export function TaskItem({
  task,
  labels,
  today,
  locale,
  showClient = true,
}: {
  task: TaskRow;
  labels: TaskLabels;
  today: string;
  locale: string;
  showClient?: boolean;
}) {
  const [pending, start] = useTransition();
  const info = dueInfo(task.due_date, today);
  const dueText = task.due_date
    ? info.key === "overdue"
      ? `${labels.overdue} · ${fmt(task.due_date, locale)}`
      : info.key === "today"
        ? labels.today
        : fmt(task.due_date, locale)
    : null;

  return (
    <li className={`group flex items-start gap-3 py-3 ${pending ? "opacity-50" : ""}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.title}
        onClick={() => start(() => toggleTask(task.id, !task.done))}
        className={`mt-px grid size-[18px] shrink-0 cursor-pointer place-items-center rounded-full transition ${
          task.done
            ? "bg-brand-600 text-white"
            : `ring-[1.5px] ring-inset hover:bg-brand-50 hover:ring-brand-600 ${info.key === "overdue" ? "ring-seal-400" : "ring-slate-300"}`
        }`}
      >
        {task.done && <IconCheck size={11} strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${task.done ? "text-slate-400 line-through" : "text-ink"}`}>
          {task.title}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs">
          {dueText && !task.done && <span className={`font-semibold ${info.tone}`}>{dueText}</span>}
          {showClient && task.client && (
            <Link href={`/clients/${task.client.id}`} className="text-slate-500 hover:text-brand-700">
              {task.client.name}
            </Link>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => start(() => deleteTask(task.id))}
        className="grid size-7 shrink-0 place-items-center rounded-lg text-slate-300 transition hover:bg-seal-50 hover:text-seal-600 sm:opacity-0 sm:group-hover:opacity-100"
        aria-label={labels.delete}
        title={labels.delete}
      >
        <IconTrash size={15} />
      </button>
    </li>
  );
}

function fmt(iso: string, locale: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** The Bangladesh calendar date n days from today, as YYYY-MM-DD (matches the server's "today"). */
function isoIn(days: number) {
  const [y, m, d] = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export interface ComposerLabels {
  placeholder: string;
  composerHint: string;
  when: string;
  quickToday: string;
  quickTomorrow: string;
  quickWeek: string;
  pickDate: string;
  noClient: string;
  add: string;
  tryLabel: string;
}

/**
 * The tasks page's writing box: one line for the task, then a quiet row of
 * date shortcuts and a client picker. Enter adds it.
 */
export function TaskComposer({
  labels,
  clients,
  locale,
  examples,
}: {
  labels: ComposerLabels;
  clients: { id: string; name: string }[];
  locale: string;
  examples?: string[];
}) {
  const [state, action, pending] = useActionState<CrmState, FormData>(addTask, {});
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const [due, setDue] = useState("");
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (state.ok) {
      setTitle("");
      setDue("");
      titleRef.current?.focus();
    }
  }, [state]);

  const quick = [
    { label: labels.quickToday, value: isoIn(0) },
    { label: labels.quickTomorrow, value: isoIn(1) },
    { label: labels.quickWeek, value: isoIn(7) },
  ];
  const isQuick = quick.some((q) => q.value === due);
  const chip = (on: boolean) =>
    `inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition ${
      on ? "bg-ink text-white" : "text-slate-600 ring-1 ring-inset ring-line hover:bg-paper hover:text-ink"
    }`;

  return (
    <div>
      <form
        ref={formRef}
        action={action}
        className="rounded-xl border border-line bg-white shadow-[0_1px_2px_rgb(20_21_24/0.04)] transition focus-within:border-slate-300 focus-within:shadow-[0_0_0_4px_rgb(20_21_24/0.04)]"
      >
        <input type="hidden" name="due_date" value={due} />
        <div className="flex items-center gap-3 px-4 pt-4 pb-3 sm:px-5">
          <span className="size-[18px] shrink-0 rounded-full ring-[1.5px] ring-inset ring-slate-300" aria-hidden />
          <input
            ref={titleRef}
            name="title"
            required
            maxLength={300}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={labels.placeholder}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-slate-400"
            autoComplete="off"
          />
          <span className="hidden shrink-0 text-xs text-slate-400 sm:block">{labels.composerHint}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-5">
          <span className="mr-1 text-xs font-medium text-slate-400">{labels.when}</span>
          {quick.map((q) => (
            <button key={q.label} type="button" onClick={() => setDue(due === q.value ? "" : q.value)} className={chip(due === q.value)}>
              {q.label}
            </button>
          ))}
          <label className={`${chip(Boolean(due) && !isQuick)} relative cursor-pointer`}>
            <IconCalendar size={14} />
            {due && !isQuick
              ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${due}T00:00:00`))
              : labels.pickDate}
            <input
              ref={dateRef}
              type="date"
              value={isQuick ? "" : due}
              onChange={(e) => setDue(e.target.value)}
              onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label={labels.pickDate}
            />
          </label>

          <span className="mx-1 hidden h-5 w-px bg-line sm:block" />

          {clients.length > 0 && (
            <label className="relative inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-slate-600 ring-1 ring-inset ring-line hover:bg-paper">
              <IconUsers size={14} />
              <select name="client_id" defaultValue="" className="max-w-40 cursor-pointer appearance-none bg-transparent pr-1 outline-none">
                <option value="">{labels.noClient}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button disabled={pending || !title.trim()} className="btn-primary ml-auto h-8 px-3.5 py-0 text-[13px] disabled:opacity-40">
            <IconPlus size={14} />
            {labels.add}
          </button>
        </div>
      </form>
      {state.error && <p className="mt-2 text-sm text-seal-700">{state.error}</p>}

      {examples && examples.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">{labels.tryLabel}</span>
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setTitle(ex);
                titleRef.current?.focus();
              }}
              className="rounded-full bg-paper-dark px-3 py-1 text-[13px] text-slate-600 transition hover:bg-slate-200 hover:text-ink"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TaskForm({
  labels,
  clients,
  clientId,
}: {
  labels: { placeholder: string; due: string; client: string; add: string };
  clients?: { id: string; name: string }[];
  clientId?: string;
}) {
  const [state, action, pending] = useActionState<CrmState, FormData>(addTask, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="space-y-2">
      {clientId && <input type="hidden" name="client_id" value={clientId} />}
      <input name="title" required maxLength={300} placeholder={labels.placeholder} className="input" />
      <div className="flex flex-wrap gap-2">
        <input
          type="date"
          name="due_date"
          aria-label={labels.due}
          title={labels.due}
          className="input w-auto flex-1 py-2"
        />
        {clients && !clientId && (
          <select name="client_id" aria-label={labels.client} className="input w-auto flex-1 py-2" defaultValue="">
            <option value="">{labels.client}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <button disabled={pending} className="btn-primary px-4 py-2">
          <IconPlus size={16} />
          {labels.add}
        </button>
      </div>
      {state.error && <p className="text-sm text-seal-700">{state.error}</p>}
    </form>
  );
}
