/**
 * Turns a public image URL that Claude picked (a photo, a texture, a client's
 * logo) into a small PNG/JPEG data URL the designer and the PDF can draw.
 * Guards against fetching private addresses (SSRF): https only, public hosts,
 * every redirect checked, size and time limits.
 */
import { lookup, resolve4, resolve6 } from "node:dns/promises";
import { isIP } from "node:net";
import { cloudflare } from "@/lib/platform";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_SIDE = 1400;
const MAX_DATA_URL = 880_000;

function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? privateIp(mapped[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

async function addressesOf(host: string): Promise<string[]> {
  if (!cloudflare()) return (await lookup(host, { all: true })).map((a) => a.address);
  // Workers have no lookup(); ask DNS directly.
  const found = await Promise.allSettled([resolve4(host), resolve6(host)]);
  return found.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}

export async function assertPublic(url: URL) {
  if (url.protocol !== "https:") throw new Error("only https:// links are allowed");
  if (url.username || url.password) throw new Error("links with a user name are not allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) || host === "localhost" || /\.(local|internal|localhost|lan|home)$/i.test(host)) {
    throw new Error("that address is not a public website");
  }
  const addrs = await addressesOf(host);
  if (!addrs.length || addrs.some(privateIp)) throw new Error("that address is not a public website");
}

/** Downloads, checks and shrinks the image. Throws a short, readable reason on failure. */
export async function imageUrlToDataUrl(raw: string): Promise<string> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("not a valid link");
  }

  let res: Response | null = null;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "image/png,image/jpeg,image/webp,image/*;q=0.8", "User-Agent": "Chuktipatra-image-fetch/1.0" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    break;
  }
  if (!res || !res.ok) throw new Error(`the image could not be downloaded (HTTP ${res?.status ?? "?"})`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) throw new Error("the link is not an image");
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("the image is too large (max 8 MB)");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error("the image is too large (max 8 MB)");

  // Re-encode: strips anything odd, fixes size, and gives the PDF a format it can draw.
  const { encode, keepAlpha } = await encoder(buf, type);
  let side = MAX_SIDE;
  for (const quality of [82, 70, 58]) {
    const out = await encode(side, quality);
    const dataUrl = `data:image/${keepAlpha ? "png" : "jpeg"};base64,${out.toString("base64")}`;
    if (dataUrl.length <= MAX_DATA_URL) return dataUrl;
    side = Math.round(MAX_SIDE * (quality / 100));
  }
  throw new Error("the image is too detailed to fit; try a smaller one");
}

/** sharp on a Node server; Cloudflare's own image service on Workers, where sharp cannot run. */
async function encoder(buf: Buffer, type: string) {
  const cf = cloudflare();
  if (cf) {
    const images = cf.IMAGES;
    if (!images || type.includes("svg")) throw new Error("this kind of image is not supported; use a PNG or JPG link");
    const keepAlpha = type.includes("png") || type.includes("gif");
    const encode = async (side: number, quality: number) => {
      const out = await images
        .input(new Blob([new Uint8Array(buf)]).stream())
        .transform({ width: side, height: side, fit: "scale-down" })
        .output(keepAlpha ? { format: "image/png" } : { format: "image/jpeg", quality });
      return Buffer.from(await out.response().arrayBuffer());
    };
    return { encode, keepAlpha };
  }
  const { default: sharp } = await import("sharp");
  const meta = await sharp(buf).metadata();
  const keepAlpha = Boolean(meta.hasAlpha) || type.includes("svg") || type.includes("png");
  const encode = (side: number, quality: number) => {
    const img = sharp(buf, { limitInputPixels: 50_000_000 }).rotate().resize(side, side, { fit: "inside", withoutEnlargement: true });
    return keepAlpha ? img.png({ compressionLevel: 9, palette: quality < 82 }).toBuffer() : img.jpeg({ quality, mozjpeg: true }).toBuffer();
  };
  return { encode, keepAlpha };
}
