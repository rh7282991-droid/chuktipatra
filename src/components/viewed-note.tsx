import { IconClock } from "@/components/icons";
import type { Dict } from "@/lib/i18n";

interface Views {
  viewed_at: string | null;
  /** Missing until migration 0013 has run. */
  view_count?: number;
  last_viewed_at?: string | null;
}

const PARTS = [
  [4, "রাত"],
  [6, "ভোর"],
  [12, "সকাল"],
  [15, "দুপুর"],
  [18, "বিকাল"],
  [20, "সন্ধ্যা"],
  [24, "রাত"],
] as const;

/** "২১ ডিসেম্বর, বিকাল ৫:৩০" in Dhaka time (UTC+6, no daylight saving). */
const when = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 6 * 3600_000);
  const h = d.getUTCHours();
  const day = d.toLocaleDateString("bn-BD", { timeZone: "UTC", day: "numeric", month: "long" });
  const minute = d.getUTCMinutes().toLocaleString("bn-BD", { minimumIntegerDigits: 2 });
  return `${day}, ${PARTS.find(([end]) => h < end)![1]} ${(h % 12 || 12).toLocaleString("bn-BD")}:${minute}`;
};

/** Whether, how often and when last the client opened the link. */
export function ViewedNote({ doc, t }: { doc: Views; t: Dict["views"] }) {
  const last = doc.last_viewed_at ?? doc.viewed_at;
  const count = doc.view_count || 1;
  return (
    <div
      className={`flex gap-2.5 rounded-xl px-3 py-2.5 text-sm ${last ? "bg-sky-50 text-sky-900" : "bg-slate-100 text-slate-600"}`}
    >
      <IconClock size={17} className="mt-0.5 shrink-0" />
      {last ? (
        <div>
          <p className="font-semibold">{t.opened.replace("{n}", count.toLocaleString("bn-BD"))}</p>
          <p className="mt-0.5">
            {t.last}: {when(last)}
          </p>
          {count > 1 && doc.viewed_at && (
            <p className="mt-0.5">
              {t.first}: {when(doc.viewed_at)}
            </p>
          )}
        </div>
      ) : (
        <p className="font-medium">{t.none}</p>
      )}
    </div>
  );
}
