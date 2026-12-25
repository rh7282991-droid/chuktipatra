import type { TaskRow } from "@/components/tasks";
import { addDays, todayISO } from "@/lib/invoices";

/** Samples stay beside the freelancer's own notes until there are this many of those. */
export const DEMO_UNTIL = 3;

/**
 * Sample notes, one for each list a task can be in. They are only shown on a
 * board that is still nearly empty, and are never saved.
 */
export function demoTasks(today = todayISO()): (TaskRow & { created_at: string })[] {
  const day = (n: number) => addDays(today, n);
  const client = (name: string) => ({ id: "", name });
  const rows: [title: string, due: string | null, client: string | null, done?: boolean][] = [
    ["ইনভয়েসের বাকি টাকার কথা মনে করানো", day(-2), "সবুজ বাজার"],
    ["প্রপোজাল দেখেছেন কিনা কল করে জানা", day(0), "Brightline Studio"],
    ["লোগোর প্রথম ড্রাফট পাঠানো", day(1), "নকশি ক্রাফটস"],
    ["হোমপেজ দেখিয়ে জেনে নেওয়া কেমন লাগল", day(5), "স্বাদ কিচেন"],
    ["পোর্টফোলিওতে নতুন কাজ যোগ করা", null, null],
    ["চুক্তিতে সাইন করিয়ে অ্যাডভান্স নেওয়া", day(-4), "স্বাদ কিচেন", true],
  ];
  return rows.map(([title, due_date, name, done = false], i) => ({
    id: `demo-${i + 1}`,
    title,
    due_date,
    done,
    client: name ? client(name) : null,
    // After every real note, so samples never change the colour of one.
    created_at: `9999-${i + 1}`,
  }));
}
