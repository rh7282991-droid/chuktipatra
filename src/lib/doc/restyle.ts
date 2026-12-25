/**
 * One click changes the colours or the lettering of a whole document. It works
 * on any design, ready-made or the user's own: the strongest colour and its
 * tints take the new hue, the second colour follows, greys stay as they are.
 * How light or dark each colour is does not change, so text stays readable.
 */
import { flatBlocks, type Block, type BlockStyle, type Doc, type FontId, docFont } from "@/lib/doc/model";

export interface Theme {
  id: string;
  name: { bn: string; en: string };
  main: string;
  /** The bright second colour that sits on the main one. */
  pop: string;
}
export const THEMES: Theme[] = [
  { id: "forest", name: { bn: "সবুজ", en: "Green" }, main: "#0b4a36", pop: "#e3c25a" },
  { id: "navy", name: { bn: "নেভি", en: "Navy" }, main: "#16264f", pop: "#e6c583" },
  { id: "blue", name: { bn: "নীল", en: "Blue" }, main: "#1d3df5", pop: "#ffd35c" },
  { id: "teal", name: { bn: "টিল", en: "Teal" }, main: "#0c5a63", pop: "#ffb199" },
  { id: "violet", name: { bn: "বেগুনি", en: "Violet" }, main: "#4a1fa3", pop: "#d8fb4b" },
  { id: "wine", name: { bn: "মেরুন", en: "Wine" }, main: "#8a1526", pop: "#ffc857" },
  { id: "rust", name: { bn: "কমলা", en: "Rust" }, main: "#b5380f", pop: "#ffdf9e" },
  { id: "graphite", name: { bn: "কালচে", en: "Graphite" }, main: "#22262d", pop: "#f0c04c" },
];

export interface FontPair {
  id: string;
  name: { bn: string; en: string };
  script: "latin" | "bengali";
  display: FontId;
  body: FontId;
}
export const FONT_PAIRS: FontPair[] = [
  { id: "modern", name: { bn: "আধুনিক", en: "Modern" }, script: "latin", display: "montserrat", body: "inter" },
  { id: "classic", name: { bn: "অভিজাত", en: "Classic" }, script: "latin", display: "playfair-display", body: "inter" },
  { id: "book", name: { bn: "বইয়ের মতো", en: "Bookish" }, script: "latin", display: "lora", body: "source-serif" },
  { id: "round", name: { bn: "গোলগাল", en: "Round" }, script: "latin", display: "poppins", body: "poppins" },
  { id: "bn-clean", name: { bn: "পরিষ্কার", en: "Clean" }, script: "bengali", display: "hind-siliguri", body: "hind-siliguri" },
  { id: "bn-classic", name: { bn: "অভিজাত", en: "Classic" }, script: "bengali", display: "tiro-bangla", body: "hind-siliguri" },
  { id: "bn-round", name: { bn: "গোলগাল", en: "Round" }, script: "bengali", display: "baloo-da-2", body: "hind-siliguri" },
];

/** What the user picked: a theme id or a colour of their own, and a font pair. "" = as designed. */
export interface Look {
  theme: string;
  fonts: string;
}
export const NO_LOOK: Look = { theme: "", fonts: "" };

export const docScript = (doc: Doc) => docFont(doc.page.font).script;

// ------------------------------------------------------------------ colours

interface Lch {
  l: number;
  c: number;
  h: number;
}
const HEX = /^#[0-9a-f]{6}$/i;
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function lch(hex: string): Lch {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: (Math.atan2(bb, a) * 180) / Math.PI };
}

/** Back to hex; a colour no screen can show loses strength until it fits. */
function hex({ l, c, h }: Lch): string {
  const rad = (h * Math.PI) / 180;
  for (let k = c; ; k = Math.max(0, k - 0.004)) {
    const a = k * Math.cos(rad);
    const b = k * Math.sin(rad);
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ];
    if (k === 0 || rgb.every((v) => v > -0.002 && v < 1.002))
      return `#${rgb
        .map((v) =>
          Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`;
  }
}

type Slot = "fill" | "ink";
/** Rewrites every colour of a block; "fill" is a surface, a line or an accent, "ink" is text. */
function mapColors<B extends Block>(b: B, f: (c: string, slot: Slot) => string): B {
  const on = (c: string | undefined, slot: Slot) => (c && HEX.test(c) ? f(c.toLowerCase(), slot) : c);
  const s = b.style;
  const style: BlockStyle = { ...s };
  if (s.bg) style.bg = on(s.bg, "fill");
  if (s.borderColor) style.borderColor = on(s.borderColor, "fill");
  if (s.color) style.color = on(s.color, b.type === "divider" || b.type === "art" ? "fill" : "ink");
  const out = { ...b, style } as Block;
  if ("accent" in out && out.accent) out.accent = on(out.accent, "fill")!;
  if (out.type === "row") out.columns = out.columns.map((c) => ({ ...c, blocks: c.blocks.map((x) => mapColors(x, f)) }));
  return out as B;
}

const HUE_REACH = 42;
const chromatic = (c: Lch) => c.c > 0.012;
const apart = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

/** The colour a design is built on: what fills its bands, cards and headers. */
function mainColor(doc: Doc): string | null {
  const score = new Map<string, number>();
  const add = (c: string | undefined, points: number) => {
    if (c && HEX.test(c) && lch(c).l < 0.62) score.set(c.toLowerCase(), (score.get(c.toLowerCase()) ?? 0) + points);
  };
  add(doc.page.bg, 100);
  for (const b of flatBlocks(doc.blocks)) {
    add(b.style.bg, b.style.bleed || b.type === "row" ? 4 : 2);
    if ("accent" in b) add(b.accent, b.type === "items" ? 3 : 1);
    if (b.type === "divider") add(b.style.color, 1);
    if (b.type === "heading") add(b.style.color, 1);
  }
  const ranked = [...score].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return ranked.find((c) => lch(c).c > 0.03) ?? ranked[0] ?? null;
}

function recolor(doc: Doc, theme: { main: string; pop: string }): Doc {
  const from = mainColor(doc);
  if (!from) return doc;
  const old = lch(from);
  const main = lch(theme.main);
  // White text has to stay readable on a colour the user picked.
  main.l = Math.min(main.l, 0.5);
  const neutral = !chromatic(old);
  const darkSheet = doc.page.bg.toLowerCase() === from;
  const strength = neutral ? 1 : Math.min(3, main.c / old.c);

  // The strongest bright colour of another hue is the design's second colour.
  let second: Lch | null = null;
  const seen = (c: string) => {
    const x = lch(c);
    if (x.c > 0.05 && x.l > 0.68 && (neutral || apart(x.h, old.h) >= HUE_REACH) && (!second || x.c > second.c)) second = x;
    return c;
  };
  doc.blocks.forEach((b) => mapColors(b, seen));
  const pop = lch(theme.pop);

  const swap = (c: string, slot: Slot): string => {
    const x = lch(c);
    if (c === from && (!neutral || slot === "fill")) return darkSheet ? hex({ l: old.l, c: Math.min(main.c, 0.06), h: main.h }) : hex(main);
    // A paper-white tint of the main colour is close to grey, yet a green one shows under a red design.
    if (!neutral && x.l > 0.93 && x.c > 0.003 && x.c <= 0.012 && apart(x.h, old.h) < HUE_REACH)
      return hex({ l: x.l, c: Math.min(x.c * 1.5, 0.012), h: main.h });
    if (!chromatic(x)) return c;
    if (!neutral && apart(x.h, old.h) < HUE_REACH) return hex({ l: x.l, c: x.c * strength, h: main.h });
    // The second colour itself is taken as it is; its dark shades (text on white) only change hue.
    if (second && Math.abs(x.l - second.l) < 0.06 && x.c > second.c * 0.75) return theme.pop;
    return hex({ l: x.l, c: Math.min(x.c, pop.c), h: pop.h });
  };
  const page = {
    ...doc.page,
    bg: HEX.test(doc.page.bg) ? swap(doc.page.bg.toLowerCase(), "fill") : doc.page.bg,
    color: HEX.test(doc.page.color) ? swap(doc.page.color.toLowerCase(), "ink") : doc.page.color,
  };
  return {
    ...doc,
    page,
    blocks: readable(
      doc.blocks.map((b) => mapColors(b, swap)),
      page.bg,
      page.color,
    ),
  };
}

const light = (hexColor: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hexColor.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Text moved lighter (or darker, on a light surface) until it reads well on what is behind it. */
function legible(text: string, bg: string, size: number): string {
  const enough = size >= 24 ? 3 : 4.5;
  const c = lch(text);
  const step = contrast("#ffffff", bg) > contrast("#000000", bg) || light(bg) < 0.2 ? 0.02 : -0.02;
  let out = text;
  while (contrast(out, bg) < enough && c.l > 0 && c.l < 1) {
    c.l = Math.min(1, Math.max(0, c.l + step));
    out = hex(c);
  }
  return out;
}

const NO_TEXT = ["art", "divider", "spacer", "image", "row"];
function readable(blocks: Block[], bg: string, ink: string): Block[] {
  return blocks.map((b) => {
    const behind = b.style.bg && HEX.test(b.style.bg) ? b.style.bg : bg;
    if (b.type === "row") return { ...b, columns: b.columns.map((c) => ({ ...c, blocks: readable(c.blocks, behind, ink) as typeof c.blocks })) };
    const color = b.style.color ?? ink;
    if (NO_TEXT.includes(b.type) || !HEX.test(color) || !HEX.test(behind)) return b;
    const fixed = legible(color, behind, b.style.size ?? 15);
    return fixed === color ? b : { ...b, style: { ...b.style, color: fixed } };
  });
}

// ------------------------------------------------------------------ fonts

function refont(doc: Doc, pair: FontPair): Doc {
  // The biggest heading tells which font the design uses for its titles.
  const biggest = flatBlocks(doc.blocks)
    .filter((b) => b.type === "heading")
    .sort((a, b) => (b.style.size ?? 0) - (a.style.size ?? 0))[0];
  const display = biggest?.style.font;
  const swap = <B extends Block>(b: B): B => {
    const { font, size } = b.style;
    const title = font ? font === display : b.type === "heading" && (size ?? 0) >= 22;
    const style = font || title ? { ...b.style, font: title ? pair.display : pair.body } : b.style;
    const out = { ...b, style } as Block;
    if (out.type === "row") out.columns = out.columns.map((c) => ({ ...c, blocks: c.blocks.map(swap) }));
    return out as B;
  };
  return { ...doc, page: { ...doc.page, font: pair.body }, blocks: doc.blocks.map(swap) };
}

/** A colour of the user's own gets the second colour of the ready theme nearest to it. */
function ownTheme(main: string): { main: string; pop: string } {
  const own = lch(main);
  const near = chromatic(own)
    ? THEMES.filter((t) => t.id !== "graphite").reduce((a, b) => (apart(lch(b.main).h, own.h) < apart(lch(a.main).h, own.h) ? b : a))
    : THEMES[THEMES.length - 1];
  return { main, pop: near.pop };
}

/** The document in the picked colours and lettering. Anything unknown changes nothing. */
export function applyLook(doc: Doc, look: Look): Doc {
  const theme = HEX.test(look.theme) ? ownTheme(look.theme) : THEMES.find((t) => t.id === look.theme);
  const pair = FONT_PAIRS.find((p) => p.id === look.fonts && p.script === docScript(doc));
  let out = doc;
  if (theme) out = recolor(out, theme);
  if (pair) out = refont(out, pair);
  return out;
}
