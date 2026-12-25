/** The parts of the package rules that the browser needs too. */
export const FEATURES = ["templates", "reminders", "claude", "connect"] as const;
export type Feature = (typeof FEATURES)[number];

/** The same day n months later; the 31st becomes the last day of a shorter month. */
export function addMonths(isoDay: string, n: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
