import { EmptyState, PageHeader } from "@/components/crm-ui";
import { IconCheckCircle } from "@/components/icons";
import { StagePanel } from "@/components/stage-panel";
import { NewNote, NoteBoard, PlainNote, TaskNote, type NoteColor } from "@/components/task-notes";
import type { TaskRow } from "@/components/tasks";
import { demoFlows } from "@/lib/demo-flows";
import { DEMO_UNTIL, demoTasks } from "@/lib/demo-tasks";
import { getDict } from "@/lib/i18n";
import { addDays, todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";

const VIEWS = ["open", "late", "today", "next", "none", "done"] as const;
type View = (typeof VIEWS)[number];

const DOT: Partial<Record<View, string>> = {
  late: "bg-seal-500",
  today: "bg-amber-400",
  next: "bg-brand-500",
  none: "bg-sky-500",
  done: "bg-slate-400",
};

const COLORS: NoteColor[] = ["pink", "sky", "orange", "mint", "violet", "coral", "lime"];

/**
 * Every note gets a colour drawn from its id. Notes written one after another
 * never share one: all the colours are used before any comes back.
 */
function noteColors(tasks: { id: string; created_at: string }[]) {
  const colors = new Map<string, NoteColor>();
  let last: NoteColor[] = [];
  for (const task of [...tasks].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))) {
    let h = 0;
    for (const ch of task.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const free = COLORS.filter((c) => !last.includes(c));
    const color = free[h % free.length];
    colors.set(task.id, color);
    last = [...last, color].slice(1 - COLORS.length);
  }
  return colors;
}

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ when?: string }> }) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data, error }, { data: clientRows }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, due_date, done, created_at, client:clients(id, name)")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").order("name"),
  ]);
  const tasks = (data ?? []) as unknown as (TaskRow & { created_at: string })[];
  const clients = (clientRows ?? []) as { id: string; name: string }[];
  const l = t.crm.tasks;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const today = todayISO();
  const view: View = VIEWS.find((v) => v === sp.when) ?? "open";

  // Samples are shown but not counted, and need a list that did load.
  const demos = !error && tasks.length < DEMO_UNTIL ? demoTasks(today) : [];

  const pick = (from: typeof tasks, v: View) =>
    from.filter((x) => {
      if (v === "done" || x.done) return v === "done" && x.done;
      if (v === "open") return true;
      if (!x.due_date) return v === "none";
      return v === (x.due_date < today ? "late" : x.due_date === today ? "today" : "next");
    });
  const notes = pick(tasks, view);
  const samples = pick(demos, view);
  const flows = samples.length > 0 ? demoFlows(today) : {};
  const colors = noteColors([...tasks, ...demos]);
  // Nothing new is written late or already done.
  const canWrite = view !== "late" && view !== "done";

  return (
    <div className="space-y-5">
      <PageHeader title={l.title} />
      <StagePanel
        label={l.when}
        cells={VIEWS.map((v) => ({
          key: v,
          href: v === "open" ? "/tasks" : `/tasks?when=${v}`,
          label: l.views[v],
          count: pick(tasks, v).length.toLocaleString(locale),
          dot: DOT[v],
          active: v === view,
        }))}
      />
      {samples.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[13px] font-semibold text-amber-900">{l.demo}</span>
          {l.demoNote}
        </p>
      )}
      {!canWrite && notes.length + samples.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconCheckCircle />} text={l.empty[view]} />
        </div>
      ) : (
        <NoteBoard>
          {canWrite && (
            <NewNote
              key={view}
              l={l}
              clients={clients}
              today={today}
              locale={locale}
              startDue={view === "today" ? today : view === "next" ? addDays(today, 1) : ""}
            />
          )}
          {notes.map((task) => (
            <TaskNote key={task.id} task={task} color={colors.get(task.id)!} clients={clients} l={l} today={today} locale={locale} />
          ))}
          {samples.map((task) => (
            <TaskNote
              key={task.id}
              task={task}
              color={colors.get(task.id)!}
              demo={flows[task.id] ?? { jobs: [], moments: [] }}
              clients={clients}
              l={l}
              today={today}
              locale={locale}
            />
          ))}
          {notes.length + samples.length === 0 && <PlainNote text={l.empty[view]} />}
        </NoteBoard>
      )}
    </div>
  );
}
