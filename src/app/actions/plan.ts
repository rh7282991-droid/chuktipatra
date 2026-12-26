"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { str } from "@/lib/crm";
import { getPaySettings, getPlans } from "@/lib/plan";
import { planText } from "@/lib/plan-text";
import { copyPlans } from "@/lib/databases";
import { firstFound } from "@/lib/supabase/admin";
import { createClient, currentShard, myAdminDb } from "@/lib/supabase/server";

export interface PlanState {
  error?: string;
  ok?: boolean;
}

const MAX_SCREENSHOT = 600_000;

/** A PNG or JPEG data URL as the browser made it, null for none. */
function parseScreenshot(value: string): string | null | "invalid" {
  if (!value) return null;
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!m) return "invalid";
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_SCREENSHOT) return "invalid";
  const real = m[1] === "png" ? bytes[0] === 0x89 && bytes[1] === 0x50 : bytes[0] === 0xff && bytes[1] === 0xd8;
  return real ? value : "invalid";
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/** The customer says they have paid. An admin compares it with the money that came in. */
export async function requestPlan(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const e = planText.errors;
  const { supabase, user } = await requireUser();
  const [plans, pay] = await Promise.all([getPlans(), getPaySettings()]);

  const plan = plans.find((p) => p.id === str(formData, "plan", 40) && p.active && p.price > 0);
  const months = Number(formData.get("months"));
  const method = pay.methods.find((m) => m.name === str(formData, "method", 60));
  if (!plan || !method || ![1, 3, 6, 12].includes(months)) return { error: e.invalid };
  const trx = str(formData, "trx_id", 60).replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z0-9-]{6,40}$/.test(trx)) return { error: e.trx };
  const sender = str(formData, "sender", 60);
  if (sender.replace(/[^0-9০-৯]/g, "").length < 4) return { error: e.sender };
  const screenshot = parseScreenshot(String(formData.get("screenshot") ?? ""));
  if (screenshot === "invalid") return { error: e.image };

  // The price comes from the package, never from the form.
  // One transaction id pays for one package, in whichever database it was used.
  const taken = await firstFound(async (db) => {
    const { data } = await db.from("plan_requests").select("id").eq("trx_id", trx).neq("status", "rejected").neq("owner_id", user.id).limit(1);
    return data?.[0] ?? null;
  });
  if (taken) return { error: e.used };
  await copyPlans([await currentShard()]);

  const { error } = await (await myAdminDb()).from("plan_requests").insert({
    owner_id: user.id,
    plan_id: plan.id,
    plan_name: plan.name,
    months,
    amount: plan.price * months,
    method: method.name,
    sender,
    trx_id: trx,
    screenshot,
  });
  if (error) {
    if (error.code === "23505") return { error: error.message.includes("one_pending") ? e.pending : e.used };
    console.error(error);
    return { error: e.generic };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Takes back a payment nobody has looked at yet, e.g. after a typing mistake. */
export async function cancelRequest(id: string) {
  const { user } = await requireUser();
  const { error } = await (await myAdminDb()).from("plan_requests").delete().eq("id", id).eq("owner_id", user.id).eq("status", "pending");
  if (error) console.error(error);
  revalidatePath("/", "layout");
}
