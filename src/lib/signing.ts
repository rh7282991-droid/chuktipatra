import { stableStringify, type Doc } from "@/lib/doc/model";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";

/** URL-safe random token for the client link (256 bits). */
export function newShareToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 of the exact contract text that was signed. */
export function hashContent(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

/** What a signature covers: the designed document (layout and styling
 *  included) when there is one, else the template text. */
export function signableContent(contract: { content: string; doc: Doc | null }): string {
  return contract.doc ? stableStringify(contract.doc) : contract.content;
}

const PNG_PREFIX = "data:image/png;base64,";
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_SIGNATURE_BYTES = 200_000;

/**
 * Checks the signature image the browser sent: a real PNG, small, with
 * sensible dimensions. Returns a clean data URL, or null if it is not valid.
 */
export function parseSignatureImage(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string" || !value.startsWith(PNG_PREFIX)) return null;
  const b64 = value.slice(PNG_PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const bytes = Buffer.from(b64, "base64");
  if (bytes.length < 33 || bytes.length > MAX_SIGNATURE_BYTES) return null;
  if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) return null;
  if (bytes.subarray(12, 16).toString("ascii") !== "IHDR") return null;
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width < 20 || height < 5 || width > 1200 || height > 600) return null;
  return PNG_PREFIX + bytes.toString("base64");
}

/** Best-effort client IP and user agent from the incoming request. */
export async function requestFingerprint() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    h.get("cf-connecting-ip") ||
    null;
  return { ip, userAgent: h.get("user-agent") };
}

/**
 * Public address used in links we hand out (signing, proposals, invoices,
 * emails). NEXT_PUBLIC_SITE_URL wins, except a leftover localhost value on a
 * deployed site: then Vercel's own production domain is used instead.
 */
export function siteUrl(): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isLocal = !env || /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env);
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (isLocal && process.env.VERCEL && vercelHost) return `https://${vercelHost}`.replace(/\/$/, "");
  return (env || "http://localhost:3000").replace(/\/$/, "");
}

export function signLink(token: string): string {
  return `${siteUrl()}/sign/${token}`;
}
