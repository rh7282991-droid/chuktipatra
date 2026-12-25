/**
 * Cover art made of simple shapes, so it can be recoloured, stays sharp in
 * print and is drawn the same way on the web and in the PDF. Each pattern is
 * laid out on a sheet as wide as the page; a narrower place shows its left part.
 */
import { PAGE_WIDTH, type ArtPattern } from "@/lib/doc/model";

/** "a" is the block's colour, "b" its second colour, "bg" what lies behind. */
export type ArtInk = "a" | "b" | "bg";
interface Paint {
  fill?: ArtInk;
  stroke?: ArtInk;
  width?: number;
  opacity?: number;
}
export type ArtShape = Paint &
  ({ k: "circle"; cx: number; cy: number; r: number } | { k: "rect"; x: number; y: number; w: number; h: number; r: number } | { k: "path"; d: string });

const W = PAGE_WIDTH;
/** One decimal: the server and the browser must write the same numbers. */
const n = (v: number) => Math.round(v * 10) / 10;
/** A steady "random" number from 0 to 1 for a place on the sheet. */
const dice = (i: number, j: number) => {
  const x = Math.imul(i * 73 + 11, 2654435761) ^ Math.imul(j * 151 + 7, 1597334677);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
};

/** Circles, halves, quarters and leaves on a square grid. */
function tiles(h: number): ArtShape[] {
  const rows = Math.max(1, Math.round(h / 100));
  const u = h / rows;
  const out: ArtShape[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i * u < W; i++) {
      const x = i * u;
      const y = j * u;
      const d = dice(i, j);
      const tone = dice(j + 40, i + 3);
      const paint: Paint = tone < 0.3 ? { fill: "b" } : tone < 0.72 ? { fill: "a" } : { fill: "a", opacity: 0.45 };
      const X = n(x + u);
      const Y = n(y + u);
      const [x0, y0, r] = [n(x), n(y), n(u)];
      const half = n(u / 2);
      const kind = Math.floor(d * 9);
      if (kind === 0) out.push({ k: "path", d: `M${x0} ${y0}H${X}A${r} ${r} 0 0 1 ${x0} ${Y}Z`, ...paint });
      else if (kind === 1) out.push({ k: "path", d: `M${X} ${Y}H${x0}A${r} ${r} 0 0 1 ${X} ${y0}Z`, ...paint });
      else if (kind === 2) out.push({ k: "path", d: `M${x0} ${Y}V${y0}A${r} ${r} 0 0 1 ${X} ${Y}Z`, ...paint });
      else if (kind === 3)
        out.push(
          { k: "path", d: `M${x0} ${Y}A${half} ${half} 0 0 1 ${X} ${Y}Z`, ...paint },
          { k: "path", d: `M${x0} ${n(y + u / 2)}A${half} ${half} 0 0 1 ${X} ${n(y + u / 2)}Z`, ...paint },
        );
      else if (kind === 4) out.push({ k: "circle", cx: n(x + u / 2), cy: n(y + u / 2), r: half, ...paint });
      else if (kind === 5) out.push({ k: "path", d: `M${x0} ${y0}A${r} ${r} 0 0 1 ${X} ${Y}A${r} ${r} 0 0 1 ${x0} ${y0}Z`, ...paint });
      else if (kind === 6) out.push({ k: "path", d: `M${X} ${y0}A${r} ${r} 0 0 1 ${x0} ${Y}A${r} ${r} 0 0 1 ${X} ${y0}Z`, ...paint });
      else if (kind === 7)
        out.push(
          { k: "circle", cx: n(x + u / 2), cy: n(y + u / 2), r: half, ...paint },
          { k: "circle", cx: n(x + u / 2), cy: n(y + u / 2), r: n(u / 4.5), fill: "bg" },
        );
      else out.push({ k: "circle", cx: n(x + u / 2), cy: n(y + u / 2), r: n(u / 7), ...paint });
    }
  }
  return out;
}

/** Rings opening out from the lower right, like a rising sun. */
function rings(h: number): ArtShape[] {
  const cx = n(W * 0.76);
  const cy = n(h * 0.98);
  const step = Math.max(13, h / 17);
  const out: ArtShape[] = [];
  for (let i = 1; cx - i * step > -W * 0.1; i++)
    out.push({ k: "circle", cx, cy, r: n(h * 0.3 + i * step), stroke: "b", width: 1.2, opacity: n(Math.max(0.1, 0.9 - i * 0.022) * 10) / 10 });
  out.push({ k: "circle", cx, cy, r: n(h * 0.3), fill: "b" });
  return out;
}

/** Tall rounded bars of different heights. */
function pills(h: number): ArtShape[] {
  const w = 48;
  const gap = 13;
  const out: ArtShape[] = [];
  for (let i = 0; i * (w + gap) < W; i++) {
    const x = n(i * (w + gap) + gap / 2);
    const top = dice(i, 5);
    const long = n(Math.max(w, h * (0.22 + dice(i, 9) * 0.42)));
    const paint: Paint = top < 0.28 ? { fill: "b" } : top < 0.66 ? { fill: "a" } : { fill: "a", opacity: 0.45 };
    const other: Paint = top < 0.28 ? { fill: "a", opacity: 0.45 } : top < 0.5 ? { fill: "b" } : { fill: "a", opacity: 0.25 };
    const rest = n(h - long - gap);
    // One bar hangs from the top, the other stands under it, both cut by the edge.
    out.push({ k: "rect", x, y: -w, w, h: n(long + w), r: w / 2, ...paint });
    out.push({ k: "rect", x, y: n(long + gap), w, h: n(rest + w), r: w / 2, ...other });
  }
  return out;
}

/** Fine lines flowing side by side. */
function waves(h: number): ArtShape[] {
  const lines = Math.max(8, Math.round(h / 11));
  return Array.from({ length: lines }, (_, i) => {
    const t = i / (lines - 1);
    let d = "";
    for (let x = -10; x <= W + 20; x += 18) {
      const swell = Math.sin(x / 148 + t * 2.4) * h * 0.2 + Math.sin(x / 71 - t * 3.1) * h * 0.055;
      d += `${d ? "L" : "M"}${n(x)} ${n(h * (0.12 + t * 0.76) + swell * (0.35 + 0.65 * Math.sin((x / W) * Math.PI)))}`;
    }
    return { k: "path", d, stroke: i % 5 === 0 ? "b" : "a", width: i % 5 === 0 ? 1.6 : 1, opacity: i % 5 === 0 ? 1 : 0.55 } as ArtShape;
  });
}

/** A halftone: dots that grow towards the lower right. */
function dots(h: number): ArtShape[] {
  const u = 24;
  const out: ArtShape[] = [];
  for (let j = 0; j * u < h; j++) {
    for (let i = 0; i * u < W; i++) {
      const t = Math.min(1, Math.max(0, ((i * u) / W) * 0.72 + ((j * u) / h) * 0.45 - 0.14 + Math.sin(i / 3.2 + j / 2.1) * 0.09));
      if (t < 0.06) continue;
      out.push({
        k: "circle",
        cx: n(i * u + u / 2),
        cy: n(j * u + u / 2),
        r: n(1 + t * 9.5),
        fill: dice(i, j) < 0.13 ? "b" : "a",
        opacity: n((0.35 + t * 0.65) * 10) / 10,
      });
    }
  }
  return out;
}

/** Diamonds and buds, after the woven motifs of Jamdani. */
function jamdani(h: number): ArtShape[] {
  const rows = Math.max(1, Math.round(h / 74));
  const u = h / rows;
  const diamond = (cx: number, cy: number, r: number, paint: Paint): ArtShape => ({
    k: "path",
    d: `M${n(cx)} ${n(cy - r)}L${n(cx + r)} ${n(cy)}L${n(cx)} ${n(cy + r)}L${n(cx - r)} ${n(cy)}Z`,
    ...paint,
  });
  const out: ArtShape[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; (i - 0.5) * u < W; i++) {
      const cx = i * u;
      const cy = (j + 0.5) * u;
      if ((i + j) % 2 === 0) {
        out.push(
          diamond(cx, cy, u * 0.48, { stroke: "b", width: 1.4 }),
          diamond(cx, cy, u * 0.33, { stroke: "a", width: 1, opacity: 0.8 }),
          diamond(cx, cy, u * 0.18, { fill: "b" }),
        );
      } else {
        const r = u * 0.085;
        for (const [dx, dy] of [
          [0, -0.24],
          [0.24, 0],
          [0, 0.24],
          [-0.24, 0],
        ])
          out.push(diamond(cx + dx * u, cy + dy * u, r * 1.35, { fill: "a", opacity: 0.85 }));
        out.push(diamond(cx, cy, r, { fill: "b" }));
      }
    }
  }
  return out;
}

const DRAW: Record<ArtPattern, (h: number) => ArtShape[]> = { tiles, rings, pills, waves, dots, jamdani };

export const artShapes = (pattern: ArtPattern, height: number): ArtShape[] => DRAW[pattern](height);
