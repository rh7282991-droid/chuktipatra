"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { addTask, deleteTask, toggleTask, type CrmState } from "@/app/actions/crm";
import { IconArrowRight, IconCalendar, IconCheck, IconPlus, IconTrash, IconUsers } from "@/components/icons";
import { TaskFlow } from "@/components/task-flow";
import type { TaskRow } from "@/components/tasks";
import type { Dict } from "@/lib/i18n";
import { addDays, daysBetween } from "@/lib/invoices";
import type { Flow } from "@/lib/task-flow";

/** The blank note is yellow; the ones on the board take the other colours. */
const SHEET = {
  yellow: "bg-note-yellow",
  pink: "bg-note-pink",
  sky: "bg-note-sky",
  orange: "bg-note-orange",
  mint: "bg-note-mint",
  violet: "bg-note-violet",
  coral: "bg-note-coral",
  lime: "bg-note-lime",
};
export type NoteColor = keyof typeof SHEET;

/** With the year only when it is not the year of `today`. */
const shortDate = (iso: string, locale: string, today = iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  });

/** Notes are never stuck on quite straight. The same note always leans the same way. */
const LEAN = ["-rotate-[1.1deg]", "rotate-[0.8deg]", "-rotate-[0.5deg]", "rotate-[1.2deg]", "rotate-0"];
function leanOf(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return LEAN[h % LEAN.length];
}

/** The sheet itself, with the shadow of its lifted corner behind it. */
function Paper({ color }: { color: NoteColor }) {
  return (
    <span aria-hidden className="absolute inset-0 -z-10">
      <span className="note-lift absolute right-3 bottom-1.5 h-8 w-1/2" />
      <span className={`note-sheet absolute inset-0 ${SHEET[color]}`} />
    </span>
  );
}

export function NoteBoard({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-6 gap-y-7 pt-1">{children}</ul>;
}

/** A note that only says something, for a list with nothing in it. */
export function PlainNote({ text }: { text: string }) {
  return (
    <li className={`${NOTE} ${LEAN[1]} justify-center text-center text-lg leading-relaxed font-semibold text-ink`}>
      <Paper color="mint" />
      {text}
    </li>
  );
}

const NOTE = "relative isolate flex min-h-44 flex-col p-5 sm:min-h-60";

/** One task on its own note. Pressing it opens the flow of the work it belongs to. */
export function TaskNote({
  task,
  color,
  demo,
  clients,
  l,
  today,
  locale,
}: {
  task: TaskRow;
  color: NoteColor;
  /** A sample, with its made-up flow: nothing on it can be changed. */
  demo?: Flow;
  clients: { id: string; name: string }[];
  l: Dict["crm"]["tasks"];
  today: string;
  locale: string;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const days = task.due_date ? daysBetween(today, task.due_date) : 0;
  const when = !task.due_date ? l.noDate : days === 0 ? l.today : days === 1 ? l.quickTomorrow : shortDate(task.due_date, locale);
  const count = task.done || (days >= 0 && days < 2) ? "" : (days < 0 ? l.daysLate : l.daysLeft).replace("{n}", Math.abs(days).toLocaleString(locale));

  // Colour is only for looks, so the date itself says when it is urgent.
  const label = task.done || !task.due_date || days > 0 ? "bg-white/55 text-ink" : days < 0 ? "bg-seal-700 text-white" : "bg-ink text-white";

  const date = (
    <p className={`flex min-h-7 flex-wrap items-center gap-x-2 rounded-full px-3 text-[13px] font-semibold ${label}`}>
      {when}
      {count && <span className="font-medium">{count}</span>}
    </p>
  );
  const finish = !demo && (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => toggleTask(task.id, !task.done))}
      aria-label={`${task.done ? l.reopen : l.finish}: ${task.title}`}
      className="group/tick relative z-10 -ml-1 inline-flex items-center gap-2.5 rounded-full py-1.5 pr-3 pl-1 text-[13px] font-semibold text-ink"
    >
      <span
        className={`grid size-6 place-items-center rounded-full transition-colors ${
          task.done || pending
            ? "bg-ink text-white"
            : "bg-white/75 text-transparent ring-[1.5px] ring-ink/45 ring-inset group-hover/tick:text-ink group-hover/tick:ring-ink"
        }`}
      >
        <IconCheck size={13} strokeWidth={3} />
      </span>
      {task.done ? l.reopen : l.finish}
    </button>
  );

  return (
    <li
      className={`group/note ${NOTE} transition duration-200 focus-within:rotate-0 hover:-translate-y-1 hover:rotate-0 motion-reduce:transition-none ${leanOf(task.id)} ${
        pending ? "-translate-y-2 opacity-40" : task.done ? "opacity-75" : ""
      }`}
    >
      <Paper color={color} />
      <div className="flex min-h-9 items-center justify-between gap-2">
        {date}
        {demo ? (
          <span className="shrink-0 text-[13px] font-semibold text-ink/75">{l.demo}</span>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm(l.confirmDelete)) start(() => deleteTask(task.id));
            }}
            aria-label={`${l.delete}: ${task.title}`}
            title={l.delete}
            className="relative z-10 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-ink/60 transition-colors hover:bg-white/50 hover:text-ink"
          >
            <IconTrash size={16} />
          </button>
        )}
      </div>

      {/* The button covers the whole note; what else can be pressed lies above it. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`mt-3 cursor-pointer text-left text-lg leading-relaxed font-semibold wrap-anywhere text-ink outline-none after:absolute after:inset-0 after:rounded-[3px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-600 ${task.done ? "line-through" : ""}`}
      >
        {task.title}
      </button>
      {task.client && demo && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink/75">
          <IconUsers size={14} className="shrink-0" />
          {task.client.name}
        </p>
      )}
      {task.client && !demo && (
        <Link
          href={`/clients/${task.client.id}`}
          className="relative z-10 mt-1.5 flex max-w-full items-center gap-1.5 self-start text-[13px] font-medium text-ink/75 hover:text-ink hover:underline"
        >
          <IconUsers size={14} className="shrink-0" />
          <span className="truncate">{task.client.name}</span>
        </Link>
      )}

      <div className="mt-auto flex min-h-13 flex-wrap items-end justify-between gap-x-2 pt-4">
        {finish || <span />}
        <span
          aria-hidden
          className="mr-3 inline-flex items-center gap-1.5 py-2 text-[13px] font-semibold text-ink/75 transition-colors group-hover/note:text-ink"
        >
          {l.flow.open}
          <IconArrowRight size={15} className="transition-transform group-hover/note:translate-x-1 motion-reduce:transition-none" />
        </span>
      </div>

      {open && (
        <TaskFlow
          task={task}
          sheet={SHEET[color]}
          when={date}
          sample={demo}
          clients={clients}
          t={l.flow}
          say={{
            day: (iso) => shortDate(iso, locale, today),
            days: (n) => l.daysLate.replace("{n}", n.toLocaleString(locale)),
          }}
          action={finish}
          onClose={() => setOpen(false)}
        />
      )}
    </li>
  );
}

/** The blank yellow note at the front of the board. */
export function NewNote({
  l,
  clients,
  today,
  locale,
  startDue = "",
}: {
  l: Dict["crm"]["tasks"];
  clients: { id: string; name: string }[];
  today: string;
  locale: string;
  /** The day a new note starts with, so that it lands in the list being looked at. */
  startDue?: string;
}) {
  const [state, action, pending] = useActionState<CrmState, FormData>(addTask, {});
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(startDue);
  const [clientId, setClientId] = useState("");

  useEffect(() => {
    if (!state.ok) return;
    setTitle("");
    setDue(startDue);
    setClientId("");
    titleRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a note has been added
  }, [state]);

  const quick = [
    { label: l.quickToday, value: today },
    { label: l.quickTomorrow, value: addDays(today, 1) },
    { label: l.quickWeek, value: addDays(today, 7) },
  ];
  const picked = due && !quick.some((q) => q.value === due);
  const chip = (on: boolean) =>
    `relative inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-500 ${
      on ? "bg-ink text-white" : "bg-white/65 text-ink/80 hover:bg-white hover:text-ink"
    }`;

  return (
    <li className={NOTE}>
      <Paper color="yellow" />
      <form ref={formRef} action={action} className="flex flex-1 flex-col">
        <textarea
          ref={titleRef}
          name="title"
          required
          maxLength={300}
          rows={3}
          value={title}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (title.trim() && !pending) formRef.current?.requestSubmit();
          }}
          placeholder={l.placeholder}
          aria-label={l.add}
          className="field-sizing-content min-h-20 w-full flex-1 resize-none bg-transparent text-lg leading-relaxed font-semibold text-ink outline-none placeholder:font-medium placeholder:text-ink/60"
        />
        <input type="hidden" name="due_date" value={due} />

        <div role="group" aria-label={l.when} className="mt-3 flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button
              key={q.value}
              type="button"
              aria-pressed={due === q.value}
              onClick={() => setDue(due === q.value ? "" : q.value)}
              className={chip(due === q.value)}
            >
              {q.label}
            </button>
          ))}
          <label className={`${chip(Boolean(picked))} cursor-pointer`} title={l.pickDate}>
            <IconCalendar size={15} />
            {picked && shortDate(due, locale)}
            <input
              type="date"
              value={picked ? due : ""}
              onChange={(e) => setDue(e.target.value)}
              onClick={(e) => e.currentTarget.showPicker?.()}
              className="absolute inset-0 w-full cursor-pointer opacity-0"
              aria-label={l.pickDate}
            />
          </label>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 pr-3">
          {clients.length > 0 ? (
            <span className={`${chip(Boolean(clientId))} min-w-0`}>
              <IconUsers size={15} className="shrink-0" />
              <span className="truncate">{clients.find((c) => c.id === clientId)?.name ?? l.clientShort}</span>
              <select
                name="client_id"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                aria-label={l.client}
                className="absolute inset-0 w-full cursor-pointer text-ink opacity-0"
              >
                <option value="">{l.noClient}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </span>
          ) : (
            <span />
          )}
          <button disabled={pending || !title.trim()} className="btn-primary h-9 shrink-0 rounded-full px-3.5 py-0 text-[13px]">
            <IconPlus size={15} />
            {l.addShort}
          </button>
        </div>
        {state.error && (
          <p role="alert" className="mt-2 text-sm font-medium text-seal-700">
            {state.error}
          </p>
        )}
      </form>
    </li>
  );
}
