import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { assertPublic } from "@/lib/mcp/remote-image";
import { getAccess } from "@/lib/plan";
import { shards } from "@/lib/shards";
import { siteUrl } from "@/lib/signing";

/**
 * A customer's own Supabase, or their CRM. Chuktipatra keeps working from its
 * own database; every change to a client, proposal, contract or invoice is
 * also sent there. Triggers fill sync_queue (migration 0016), and the queue is
 * emptied right after the page or action that made the change.
 */
export type ConnectionKind = "supabase" | "webhook";
export type Entity = "clients" | "proposals" | "contracts" | "invoices";
/** Why a send didn't work; the words are in connect-text.ts. */
export type Problem = "url" | "key" | "tables" | "refused" | "offline" | "secret" | `http_${number}`;

type Row = Record<string, unknown> & { id: string };
interface Connection {
  kind: ConnectionKind;
  url: string;
  secret: string;
}
interface QueueLine {
  kind: ConnectionKind;
  entity: Entity;
  row_id: string;
  rev: string;
  tries: number;
}

// ------------------------------------------------------------ their secret

/** CONNECTIONS_KEY if set; otherwise made from project 1's service key. */
const cryptoKey = () => Buffer.from(hkdfSync("sha256", process.env.CONNECTIONS_KEY?.trim() || shards()[0].serviceKey, "chuktipatra", "connections", 32));

export function lock(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cryptoKey(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

/** null when the key has changed since: they have to connect again. */
export function unlock(locked: string): string | null {
  try {
    const b = Buffer.from(locked, "base64");
    const d = createDecipheriv("aes-256-gcm", cryptoKey(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ----------------------------------------------------------- the addresses

const localTest = (url: string) => process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1):\d+(\/|$)/.test(url);

/** "https://abcd.supabase.co" from whatever they pasted, else null. */
export function supabaseAddress(raw: string): string | null {
  if (localTest(raw)) return new URL(raw).origin;
  return /^https:\/\/[a-z0-9]{10,40}\.supabase\.co(?=\/|$)/.exec(raw.trim().toLowerCase())?.[0] ?? null;
}

/** Only the secret key can write: the public one would seem to work and save nothing. */
export function isSecretKey(key: string, url: string): boolean {
  if (/^sb_secret_\S+$/.test(key)) return true;
  try {
    const claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()) as { role?: string; ref?: string };
    return claims.role === "service_role" && (!claims.ref || url.includes(`//${claims.ref}.`));
  } catch {
    return false;
  }
}

async function send(url: string, init: RequestInit): Promise<Response | Problem> {
  try {
    if (!localTest(url)) await assertPublic(new URL(url));
  } catch {
    return "url";
  }
  try {
    // A redirect could lead anywhere, so it counts as a failure.
    return await fetch(url, { ...init, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    return "offline";
  }
}

const problemOf = (r: Response | Problem): Problem | null => (typeof r === "string" ? r : r.ok ? null : `http_${r.status}`);

async function toSupabase(c: Connection, path: string, init: RequestInit = {}): Promise<Problem | null> {
  const headers = { apikey: c.secret, "Content-Type": "application/json", ...(c.secret.startsWith("sb_") ? {} : { Authorization: `Bearer ${c.secret}` }) };
  const problem = problemOf(await send(`${c.url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } }));
  if (problem === "http_401" || problem === "http_403") return "key";
  return problem === "http_404" ? "tables" : problem;
}

async function toWebhook(c: Connection, message: { event: string; id: string | null; data: unknown }): Promise<Problem | null> {
  const body = JSON.stringify({ ...message, sent_at: new Date().toISOString() });
  const problem = problemOf(
    await send(c.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Chuktipatra/1.0",
        "X-Chuktipatra-Signature": `sha256=${createHmac("sha256", c.secret).update(body).digest("hex")}`,
      },
      body,
    }),
  );
  return problem === "http_401" || problem === "http_403" ? "refused" : problem;
}

const ENTITIES: Entity[] = ["clients", "proposals", "contracts", "invoices"];

/** Tries a new connection before it is saved. */
export async function testConnection(c: Connection): Promise<Problem | null> {
  if (c.kind === "webhook") return toWebhook(c, { event: "test", id: null, data: { message: "Chuktipatra is connected." } });
  const results = await Promise.all(ENTITIES.map((e) => toSupabase(c, `chuktipatra_${e}?select=id&limit=1`)));
  return results.find((r) => r !== null) ?? null;
}

// ------------------------------------------------------------ what is sent

const LINK: Record<Entity, string | null> = { clients: null, proposals: "p", contracts: "sign", invoices: "i" };

/** A row for them: without the bare link token, but with the link the client gets. */
function outgoing(entity: Entity, row: Row, full: boolean): Row {
  const { share_token, responder_ip: _ip, owner_id: _owner, ...rest } = row;
  if (!full) {
    delete rest.doc; // the page design: big, and no use to a CRM
    delete rest.content;
  }
  const link = LINK[entity] && share_token ? `${siteUrl()}/${LINK[entity]}/${String(share_token)}` : null;
  return { ...rest, ...(LINK[entity] ? { link } : {}) } as Row;
}

function mirrorRow(entity: Entity, row: Row) {
  const data = outgoing(entity, row, true);
  const common = { id: row.id, status: row.status, created_at: row.created_at, data, synced_at: new Date().toISOString() };
  if (entity === "clients") return { ...common, name: row.name, company: row.company, email: row.email, phone: row.phone };
  return {
    ...common,
    title: row.title ?? row.project_name,
    client_name: row.client_name,
    client_email: row.client_email,
    total: row.total ?? row.total_amount,
    currency: row.currency,
  };
}

/** What they run once in their own project's SQL Editor. */
export const SETUP_SQL = ENTITIES.map((e) => {
  const own =
    e === "clients" ? "name text, company text, email text, phone text" : "title text, client_name text, client_email text,\n  total numeric, currency text";
  return `create table if not exists public.chuktipatra_${e} (
  id uuid primary key,
  ${own},
  status text, created_at timestamptz,
  data jsonb not null, synced_at timestamptz not null
);
alter table public.chuktipatra_${e} enable row level security;
grant all on public.chuktipatra_${e} to service_role;`;
})
  .concat("notify pgrst, 'reload schema';")
  .join("\n\n");

// --------------------------------------------------------------- the queue

/** 1 min, 2, 4 … at most 12 hours between tries. */
const wait = (tries: number) => new Date(Date.now() + Math.min(720, 2 ** Math.min(tries, 12)) * 60_000).toISOString();

/** Sends what is waiting for one account. */
async function sendWaiting(db: SupabaseClient, ownerId: string, until: number): Promise<void> {
  const { data: due } = await db.from("sync_queue").select("row_id").eq("owner_id", ownerId).lte("next_at", new Date().toISOString()).limit(1);
  if (!due?.length) return;
  // Kept until the package is running again.
  if (!(await getAccess(db, ownerId)).features.includes("connect")) return;

  const { data: saved } = await db.from("connections").select("kind, url, secret").eq("owner_id", ownerId).eq("active", true);
  const connections = new Map(((saved ?? []) as Connection[]).map((c) => [c.kind, { ...c, secret: unlock(c.secret) }]));

  while (Date.now() < until) {
    const { data, error } = await db.rpc("claim_sync", { p_owner: ownerId, p_limit: 20 });
    if (error) throw new Error(error.message);
    const lines = (data ?? []) as QueueLine[];
    if (!lines.length) return;

    const rows = new Map<string, Row>();
    for (const entity of new Set(lines.map((l) => l.entity))) {
      const ids = [...new Set(lines.filter((l) => l.entity === entity).map((l) => l.row_id))];
      const { data: found, error: readError } = await db.from(entity).select("*").eq("owner_id", ownerId).in("id", ids);
      // A row we could not read must not look deleted.
      if (readError) throw new Error(readError.message);
      for (const r of (found ?? []) as Row[]) rows.set(r.id, r);
    }

    const results = await Promise.all(
      lines.map(async (l) => {
        const c = connections.get(l.kind);
        const row = rows.get(l.row_id);
        let problem: Problem | null;
        if (!c?.secret) problem = "secret";
        else if (l.kind === "webhook")
          problem = await toWebhook(c as Connection, {
            event: `${l.entity.slice(0, -1)}.${row ? "saved" : "deleted"}`,
            id: l.row_id,
            data: row ? outgoing(l.entity, row, false) : null,
          });
        else if (row)
          problem = await toSupabase(c as Connection, `chuktipatra_${l.entity}?on_conflict=id`, {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify(mirrorRow(l.entity, row)),
          });
        else problem = await toSupabase(c as Connection, `chuktipatra_${l.entity}?id=eq.${l.row_id}`, { method: "DELETE" });

        // `rev`: an edit made while this was on its way stays in the queue.
        const line = problem ? db.from("sync_queue").update({ next_at: wait(l.tries) }) : db.from("sync_queue").delete();
        const { error: lineError } = await line.eq("owner_id", ownerId).eq("kind", l.kind).eq("entity", l.entity).eq("row_id", l.row_id).eq("rev", l.rev);
        if (lineError) console.error("sync_queue:", lineError.message);
        return { kind: l.kind, problem };
      }),
    );

    for (const kind of new Set(results.map((r) => r.kind))) {
      const problem = results.find((r) => r.kind === kind && r.problem)?.problem;
      await db
        .from("connections")
        .update(problem ? { last_error: problem } : { last_error: "", last_ok_at: new Date().toISOString() })
        .eq("owner_id", ownerId)
        .eq("kind", kind);
    }
    if (results.some((r) => r.problem)) return;
  }
}

/** Sends what is waiting once the visitor has their answer. */
export function syncSoon(db: SupabaseClient, ownerId: string) {
  after(() => sendWaiting(db, ownerId, Date.now() + 20_000).catch((e: unknown) => console.error("sync:", e)));
}

/** The daily run: retries for everyone, in turn, until the time is up. */
export async function sendAllWaiting(db: SupabaseClient, until: number): Promise<void> {
  const { data } = await db.from("sync_queue").select("owner_id").lte("next_at", new Date().toISOString()).order("next_at").limit(1000);
  for (const ownerId of new Set((data ?? []).map((r) => r.owner_id as string))) {
    if (Date.now() > until) return;
    await sendWaiting(db, ownerId, until).catch((e: unknown) => console.error("sync:", e));
  }
}

// ------------------------------------------------------- for the settings

export interface ConnectionView {
  kind: ConnectionKind;
  url: string;
  last_ok_at: string | null;
  last_error: string;
  waiting: number;
  /** Webhooks only: lets the receiver check a message is really from us. */
  signingKey: string | null;
}

/** null when migration 0016 has not been run: the settings then leave this part out. */
export async function getConnections(db: SupabaseClient, ownerId: string): Promise<ConnectionView[] | null> {
  const { data, error } = await db.from("connections").select("kind, url, secret, last_ok_at, last_error").eq("owner_id", ownerId);
  if (error) return null;
  return Promise.all(
    (data ?? []).map(async (c) => {
      const { count } = await db.from("sync_queue").select("row_id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("kind", c.kind);
      return {
        kind: c.kind as ConnectionKind,
        url: c.url as string,
        last_ok_at: c.last_ok_at as string | null,
        last_error: c.last_error as string,
        waiting: count ?? 0,
        signingKey: c.kind === "webhook" ? unlock(c.secret) : null,
      };
    }),
  );
}
