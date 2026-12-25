import type { ReactNode } from "react";
import { blockedBy, myAccess, type Need } from "@/lib/plan";
import { createClient, getUser } from "@/lib/supabase/server";
import { PlanGate } from "./gate";

/** Shows its children only when the package allows one more; otherwise says why not. */
export async function Gated({ need, children }: { need: Need; children: ReactNode }) {
  const why = blockedBy(await myAccess(), need);
  if (!why) return children;
  return <PlanGate why={why} waiting={await hasPending()} />;
}

export async function hasPending(): Promise<boolean> {
  const user = await getUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("plan_requests").select("id").eq("status", "pending").limit(1);
  return Boolean(data?.length);
}
