import { timingSafeEqual } from "node:crypto";
import { isIsoDate } from "@/lib/invoices";
import { runDueReminders } from "@/lib/reminders";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily job: emails every invoice reminder due today.
 * Call once a day with `Authorization: Bearer <CRON_SECRET>`.
 * On Vercel, vercel.json schedules it and sends that header itself.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return Response.json({ error: "Set CRON_SECRET (16+ characters) to enable reminders." }, { status: 503 });
  }
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // For testing the schedule locally only: ?today=YYYY-MM-DD
  const override = new URL(req.url).searchParams.get("today");
  const today = process.env.NODE_ENV !== "production" && override && isIsoDate(override) ? override : undefined;

  try {
    const sent = await runDueReminders(createAdminClient(), today);
    return Response.json({ ok: true, count: sent.length, sent });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Reminder run failed" }, { status: 500 });
  }
}
