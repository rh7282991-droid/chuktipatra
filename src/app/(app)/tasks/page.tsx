import { todayISO } from "@/lib/invoices";
import { TaskComposer, TaskItem, type TaskRow } from "@/components/tasks";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

const fill = (s: string, n: string) => s.replace("{n}", n);

export default async function TasksPage() {
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const [{ data }, { data: clientRows }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, due_date, done, client:clients(id, name)")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").order("name"),
  ]);
  const tasks = (data ?? []) as unknown as TaskRow[];
  const clients = (clientRows ?? []) as { id: string; name: string }[];
  const l = t.crm.tasks;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const num = (n: number) => n.toLocaleString(locale);
  const today = todayISO();

  const open = tasks.filter((x) => !x.done);
  const done = tasks.filter((x) => x.done);
  const overdue = open.filter((x) => x.due_date && x.due_date < today);
  const groups = [
    { key: "overdue", title: l.overdue, dot: "bg-seal-500", text: "text-seal-700", items: overdue },
    { key: "today", title: l.today, dot: "bg-amber-500", text: "text-ink", items: open.filter((x) => x.due_date === today) },
    { key: "upcoming", title: l.upcoming, dot: "bg-brand-600", text: "text-ink", items: open.filter((x) => x.due_date && x.due_date > today) },
    { key: "none", title: l.noDate, dot: "bg-slate-300", text: "text-ink", items: open.filter((x) => !x.due_date) },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="display text-[1.75rem] leading-tight sm:text-[2rem]">{l.title}</h1>
          <p className="mt-1.5 text-[15px] text-slate-500">{l.subtitle}</p>
        </div>
        <p className="flex items-center gap-3 text-sm text-slate-500 tabular-nums">
          {open.length === 0 ? (
            l.allClear
          ) : (
            <>
              <span>{fill(l.openCount, num(open.length))}</span>
              {overdue.length > 0 && (
                <span className="flex items-center gap-1.5 font-medium text-seal-700">
                  <span className="size-1.5 rounded-full bg-seal-500" />
                  {fill(l.overdueCount, num(overdue.length))}
                </span>
              )}
            </>
          )}
        </p>
      </header>

      <div className="mt-7">
        <TaskComposer labels={l} clients={clients} locale={locale} examples={tasks.length === 0 ? [...l.examples] : undefined} />
      </div>

      {tasks.length === 0 ? (
        <div className="mt-14 flex flex-col items-center px-6 text-center">
          <ChecklistArt />
          <h2 className="mt-6 text-base font-semibold text-ink">{l.emptyTitle}</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">{l.emptyText}</p>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="flex items-center gap-2 border-b border-line pb-2 text-[13px] font-semibold">
                <span className={`size-2 rounded-full ${g.dot}`} />
                <span className={g.text}>{g.title}</span>
                <span className="font-normal text-slate-400 tabular-nums">{num(g.items.length)}</span>
              </h2>
              <ul className="divide-y divide-line">
                {g.items.map((task) => (
                  <TaskItem key={task.id} task={task} today={today} locale={locale} labels={l} />
                ))}
              </ul>
            </section>
          ))}

          {done.length > 0 && (
            <details className="group/done">
              <summary className="flex cursor-pointer list-none items-center gap-2 border-b border-line pb-2 text-[13px] font-semibold text-slate-500 hover:text-ink [&::-webkit-details-marker]:hidden">
                <svg viewBox="0 0 12 12" className="size-3 transition-transform group-open/done:rotate-90" aria-hidden>
                  <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {l.showDone}
                <span className="font-normal text-slate-400 tabular-nums">{num(done.length)}</span>
              </summary>
              <ul className="divide-y divide-line">
                {done.map((task) => (
                  <TaskItem key={task.id} task={task} today={today} locale={locale} labels={l} />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

/** A small drawn checklist card for the empty state. */
function ChecklistArt() {
  return (
    <div className="relative h-[92px] w-[132px]" aria-hidden>
      <div className="absolute inset-x-3 top-2 bottom-0 rotate-[-4deg] rounded-lg border border-line bg-paper-dark" />
      <div className="absolute inset-0 flex flex-col justify-center gap-3 rounded-lg border border-slate-200 bg-white px-4 shadow-[0_1px_2px_rgb(20_21_24/0.05)]">
        {[
          { on: true, w: "w-16" },
          { on: false, w: "w-20" },
          { on: false, w: "w-12" },
        ].map((r, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <span
              className={`grid size-3.5 place-items-center rounded-full ${r.on ? "bg-brand-600" : "ring-[1.5px] ring-inset ring-slate-300"}`}
            >
              {r.on && (
                <svg viewBox="0 0 12 12" className="size-2 text-white">
                  <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className={`h-1.5 rounded-full ${r.w} ${r.on ? "bg-slate-200" : "bg-slate-300"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
