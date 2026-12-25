import { timingSafeEqual } from "node:crypto";
import { isIsoDate } from "@/lib/invoices";
import { runDueReminders } from "@/lib/reminders";
import { sendAllWaiting } from "@/lib/connections";
import { shards } from "@/lib/shards";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily job: emails every invoice reminder due today, and sends on what is
 * still waiting for customers' own Supabase or CRM.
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

  // Every Supabase project in turn; trouble in one doesn't stop the others.
  const sent: Awaited<ReturnType<typeof runDueReminders>> = [];
  const failed: number[] = [];
  for (const shard of shards()) {
    try {
      sent.push(...(await runDueReminders(createAdminClient(shard), today)));
    } catch (e) {
      console.error(`database ${shard.n}:`, e);
      failed.push(shard.n);
    }
  }
  // Then what is still waiting to go to customers' own Supabase or CRM.
  const until = Date.now() + 25_000;
  for (const shard of shards()) await sendAllWaiting(createAdminClient(shard), until);
  if (failed.length) return Response.json({ error: "Reminder run failed", databases: failed, count: sent.length, sent }, { status: 500 });
  return Response.json({ ok: true, count: sent.length, sent });
}
