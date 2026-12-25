/**
 * The few things that differ between hosts. On a Node server (VPS, Docker,
 * Vercel) files come from disk; on Cloudflare Workers there is no disk, so
 * cloudflare/worker.mjs hands over its bindings here.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

interface CloudflareImages {
  input(stream: ReadableStream): {
    transform(o: { width: number; height: number; fit: "scale-down" }): {
      output(o: { format: "image/png" | "image/jpeg"; quality?: number }): Promise<{ response(): Response }>;
    };
  };
}
interface CloudflareBindings {
  ASSETS: { fetch(url: string): Promise<Response> };
  IMAGES?: CloudflareImages;
}

/** Cloudflare's bindings, or undefined on every other host. */
export function cloudflare(): CloudflareBindings | undefined {
  return (globalThis as { __cloudflareBindings?: CloudflareBindings }).__cloudflareBindings;
}

/** Reads a file from /public. */
export async function readPublicFile(name: string): Promise<Buffer> {
  const cf = cloudflare();
  if (!cf) return readFile(path.join(process.cwd(), "public", name));
  const res = await cf.ASSETS.fetch(`https://assets.local/${name}`);
  if (!res.ok) throw new Error(`Missing file ${name} (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

/** The visitor's address. Only headers the host itself sets are believed. */
export function clientIp(h: Headers): string | null {
  if (cloudflare()) return h.get("cf-connecting-ip");
  // For a server that sits behind something else, e.g. "cf-connecting-ip" for a VPS behind Cloudflare's proxy.
  const custom = process.env.CLIENT_IP_HEADER?.trim();
  if (custom) return h.get(custom)?.split(",")[0].trim() || null;
  // The last entry is the one our own reverse proxy added; earlier ones can be made up by the visitor.
  return h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || h.get("x-real-ip") || null;
}

/** The address the visitor sees. Behind a reverse proxy, request.url holds the internal one. */
export function publicOrigin(h: Headers): string {
  const first = (v: string | null) => v?.split(",")[0].trim();
  const host = first(h.get("x-forwarded-host")) || first(h.get("host")) || "localhost:3000";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host);
  return `${first(h.get("x-forwarded-proto")) || (local ? "http" : "https")}://${host}`;
}
