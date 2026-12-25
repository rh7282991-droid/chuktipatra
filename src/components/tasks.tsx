"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { addTask, deleteTask, toggleTask, type CrmState } from "@/app/actions/crm";
import { IconCheck, IconPlus, IconTrash } from "@/components/icons";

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
