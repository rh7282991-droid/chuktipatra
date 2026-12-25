import { Circle, Document, Image, Page, Path, Rect, Svg, Text, View, type Styles } from "@react-pdf/renderer";
import { artShapes, type ArtInk } from "@/lib/doc/art";
import {
  BENGALI_FALLBACK,
  docFont,
  LATIN_FALLBACK,
  PAGE_WIDTH,
  type Block,
  type BlockStyle,
  type Doc,
  type FontId,
  type PageStyle,
} from "@/lib/doc/model";
import { contractRef, formatDate, formatTimestamp } from "@/lib/format";
import type { Contract, Signature } from "@/lib/types";

type Style = Styles[string];

/** The page is designed 794 px wide; A4 is 595 pt. */
const K = 595 / PAGE_WIDTH;
const pt = (px: number) => px * K;

function family(id: FontId): string[] {
  const f = docFont(id);
  return [`doc-${f.id}`, `doc-${f.script === "bengali" ? LATIN_FALLBACK : BENGALI_FALLBACK}`];
}

/** Size and line height always go together: the PDF library turns a line height without a size into a fixed, far too tall one. */
function textStyle(s: BlockStyle, base: number): Style {
  const out: Style = { fontSize: pt(s.size ?? base), lineHeight: s.lineHeight ?? 1.5 };
  if (s.font) out.fontFamily = family(s.font) as unknown as string;
  if (s.bold !== undefined) out.fontWeight = s.bold ? 700 : 400;
  if (s.italic) out.fontStyle = "italic";
  if (s.underline) out.textDecoration = "underline";
  if (s.uppercase) out.textTransform = "uppercase";
  if (s.align) out.textAlign = s.align;
  if (s.color) out.color = s.color;
  if (s.letterSpacing) out.letterSpacing = pt(s.letterSpacing);
  return out;
}

function boxStyle(s: BlockStyle): Style {
  const out: Style = {};
  if (s.bg && s.bg !== "transparent") out.backgroundColor = s.bg;
  if (s.padding) out.padding = pt(s.padding);
  if (s.radius && !s.bleed) out.borderRadius = pt(s.radius);
  Object.assign(out, borderStyle(s));
  return out;
}

function borderStyle(s: BlockStyle): Style {
  if (!s.borderWidth) return {};
  const w = pt(s.borderWidth);
  const out: Style = { borderColor: s.borderColor ?? "#d1d5db", borderStyle: "solid" };
  if (!s.borderSide || s.borderSide === "all") out.borderWidth = w;
  else if (s.borderSide === "left") out.borderLeftWidth = w;
  else if (s.borderSide === "top") out.borderTopWidth = w;
  else out.borderBottomWidth = w;
  return out;
}

/** Full-width ("bleed") blocks reach the page edges; same rule as the web view. */
function bleedStyle(block: Block, page: PageStyle, before: Block | undefined): Style | null {
  if (!block.style.bleed) return null;
  const P = pt(page.padding);
  const inner = block.type === "image" || block.type === "art" ? 0 : Math.max(0, P - pt(block.style.padding ?? 0));
  const out: Style = { marginHorizontal: -P, paddingHorizontal: inner };
  if (!before) out.marginTop = -P;
  // Bands of one colour overlap by a hair, or viewers draw a thin line between them.
  else if (before.style.bleed && before.style.bg === block.style.bg) Object.assign(out, { marginTop: -0.6, paddingTop: 0.6 });
  if (block.style.bg && block.style.bg !== "transparent") out.backgroundColor = block.style.bg;
  return out;
}

/** Small capitals for a label; Bangla has none and breaks when spaced out. */
function label(text: string, size: number): { text: string; style: Style } {
  return /[\u0980-\u09ff]/.test(text)
    ? { text, style: { fontSize: pt(size * 0.95), fontWeight: 700 } }
    : { text: text.toUpperCase(), style: { fontSize: pt(size * 0.7), fontWeight: 700, letterSpacing: 1 } };
}

/** Black or white, whichever reads better on the given colour. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#14161c" : "#ffffff";
}

function PdfBlock({ block, base, signatures, names }: { block: Block; base: number; signatures: Signature[]; names: { left: string; right: string } }) {
  const s = block.style;
  /** The block's own text size in px (its own, or the page's). */
  const size = s.size ?? base;
  const gap = { marginBottom: pt(12) };
  switch (block.type) {
    case "row": {
      const align = block.valign === "center" ? "center" : block.valign === "bottom" ? "flex-end" : "flex-start";
      return (
        <View style={[gap, boxStyle(s), { flexDirection: "row", alignItems: align, gap: pt(block.gap) }]} wrap={false}>
          {block.columns.map((c, i) => (
            // The last block's own bottom margin is taken back so columns line up.
            <View key={i} style={{ flexGrow: c.width, flexShrink: 1, flexBasis: 0, marginBottom: c.blocks.length ? -pt(12) : 0 }}>
              {c.blocks.map((x) => (
                <PdfBlock key={x.id} block={x} base={base} signatures={signatures} names={names} />
              ))}
            </View>
          ))}
        </View>
      );
    }
    case "heading":
    case "text":
      return (
        // A title moves to the next page with its first lines instead of staying behind alone.
        <View style={[gap, boxStyle(s)]} wrap={block.type === "text"} minPresenceAhead={block.type === "heading" ? 50 : 0}>
          <Text style={textStyle(s, base)}>{block.text || " "}</Text>
        </View>
      );
    case "list":
      if (block.look === "check") {
        const accent = block.accent ?? "#006a4e";
        const mark = pt(size * 1.6);
        return (
          <View style={[gap, boxStyle(s)]}>
            {block.items.map((it, i) => (
              <View key={i} style={{ flexDirection: "row", marginBottom: i < block.items.length - 1 ? pt(10) : 0 }} wrap={false}>
                <View
                  style={{
                    width: mark,
                    height: mark,
                    borderRadius: mark / 2,
                    marginRight: pt(12),
                    marginTop: pt((size * ((s.lineHeight ?? 1.5) - 1.6)) / 2),
                    backgroundColor: accent,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {block.ordered ? (
                    <Text style={{ fontSize: pt(size * 0.8), fontWeight: 700, lineHeight: 1, color: inkOn(accent) }}>{i + 1}</Text>
                  ) : (
                    <Svg viewBox="0 0 16 16" style={{ width: pt(size * 0.95), height: pt(size * 0.95) }}>
                      <Path d="M3.2 8.4 L6.6 11.7 L12.8 4.9" fill="none" stroke={inkOn(accent)} strokeWidth={2.2} strokeLinecap="round" />
                    </Svg>
                  )}
                </View>
                <Text style={[textStyle(s, base), { flex: 1 }]}>{it}</Text>
              </View>
            ))}
          </View>
        );
      }
      return (
        <View style={[gap, boxStyle(s)]}>
          {block.items.map((it, i) => (
            <View key={i} style={{ flexDirection: "row", marginBottom: pt(4) }} wrap={false}>
              <Text style={[textStyle(s, base), { width: pt(block.ordered ? 24 : 16) }]}>{block.ordered ? `${i + 1}.` : "•"}</Text>
              <Text style={[textStyle(s, base), { flex: 1 }]}>{it}</Text>
            </View>
          ))}
        </View>
      );
    case "table": {
      const lines = block.look === "lines";
      const bw = lines ? 0 : pt(s.borderWidth ?? 0);
      const cell: Style = {
        ...(lines ? { paddingVertical: pt(s.padding ?? 8) } : { padding: pt(s.padding ?? 8) }),
        borderColor: s.borderColor ?? "#d1d5db",
        borderStyle: "solid",
        borderRightWidth: bw,
        borderBottomWidth: bw,
      };
      const bg = s.bg && s.bg !== "transparent" ? { backgroundColor: s.bg } : {};
      const radius = s.radius ? { borderRadius: pt(s.radius) } : {};
      return (
        <View style={[gap, bg, radius, { borderTopWidth: bw, borderLeftWidth: bw, borderColor: s.borderColor ?? "#d1d5db", borderStyle: "solid" }]}>
          {block.rows.map(([k, v], i) => (
            <View
              key={i}
              style={{
                flexDirection: "row",
                ...(lines && i < block.rows.length - 1 ? { borderBottomWidth: 0.75, borderBottomColor: s.borderColor ?? "#e5e7eb", borderBottomStyle: "solid" } : {}),
              }}
              wrap={false}
            >
              <View style={[cell, { width: "35%" }, lines ? { paddingRight: pt(s.padding ?? 8) } : {}]}>
                <Text style={[textStyle(s, base), { fontWeight: 700 }]}>{k}</Text>
              </View>
              <View style={[cell, { flex: 1 }]}>
                <Text style={textStyle(s, base)}>{v}</Text>
              </View>
            </View>
          ))}
        </View>
      );
    }
    case "image": {
      if (!block.src) return null;
      const align = s.align === "center" ? "center" : s.align === "right" ? "flex-end" : "flex-start";
      return (
        <View style={[gap, { alignItems: align }]} wrap={false}>
          <Image
            src={block.src}
            style={{
              width: `${block.width}%`,
              borderRadius: pt(s.radius ?? 0),
              ...(s.bg && s.bg !== "transparent" && !s.bleed ? { backgroundColor: s.bg, padding: pt(s.padding ?? 0) } : {}),
            }}
          />
        </View>
      );
    }
    case "divider":
      return (
        <View style={[gap, { alignItems: "center", paddingVertical: pt(4) }]}>
          <View
            style={{
              width: `${block.width}%`,
              borderTopWidth: pt(s.borderWidth ?? 1),
              borderTopColor: s.color ?? "#d1d5db",
              borderTopStyle: block.lineStyle,
            }}
          />
        </View>
      );
    case "art": {
      const bg = s.bg && s.bg !== "transparent" ? s.bg : undefined;
      const ink: Record<ArtInk, string> = { a: s.color ?? "#2f7d62", b: block.accent, bg: bg ?? "none" };
      return (
        <View style={[gap, { height: pt(block.height), overflow: "hidden", backgroundColor: bg, borderRadius: s.bleed ? 0 : pt(s.radius ?? 0) }]} wrap={false}>
          <Svg viewBox={`0 0 ${PAGE_WIDTH} ${block.height}`} style={{ width: pt(PAGE_WIDTH), height: pt(block.height), flexShrink: 0 }}>
            {artShapes(block.pattern, block.height).map((x, i) => {
              const paint = {
                fill: x.fill ? ink[x.fill] : "none",
                opacity: x.opacity ?? 1,
                ...(x.stroke ? { stroke: ink[x.stroke], strokeWidth: x.width ?? 1 } : {}),
              };
              if (x.k === "circle") return <Circle key={i} cx={x.cx} cy={x.cy} r={x.r} {...paint} />;
              if (x.k === "rect") return <Rect key={i} x={x.x} y={x.y} width={x.w} height={x.h} rx={x.r} ry={x.r} {...paint} />;
              return <Path key={i} d={x.d} {...paint} />;
            })}
          </Svg>
        </View>
      );
    }
    case "spacer":
      return <View style={{ height: pt(block.height) }} />;
    case "items":
      // Invoice-only block; contracts (the only PDFs made here) never contain it.
      return null;
    case "columns": {
      const card: Style = {
        flex: 1,
        padding: pt(s.padding ?? 0),
        borderRadius: pt(s.radius ?? 0),
        ...(s.bg && s.bg !== "transparent" && !s.bleed ? { backgroundColor: s.bg } : {}),
        ...borderStyle(s),
      };
      const ts = textStyle(s, base);
      return (
        <View style={[gap, { flexDirection: "row" }]} wrap={false}>
          {block.cells.map((c, i) => (
            <View key={i} style={[card, { marginRight: i < block.cells.length - 1 ? pt(12) : 0 }]}>
              <Text style={[ts, label(c.label, size).style, { color: block.accent, marginBottom: pt(4) }]}>{label(c.label, size).text}</Text>
              <Text style={ts}>{c.text || " "}</Text>
            </View>
          ))}
        </View>
      );
    }
    case "signatures": {
      const cols = [
        { label: block.leftLabel, sig: signatures.find((x) => x.party === "freelancer"), name: names.left },
        { label: block.rightLabel, sig: signatures.find((x) => x.party === "client"), name: names.right },
      ];
      const ts = textStyle(s, base);
      return (
        <View style={[gap, boxStyle(s), { flexDirection: "row" }]} wrap={false}>
          {cols.map((c, i) => (
            <View key={i} style={{ flex: 1, marginRight: i === 0 ? pt(32) : 0 }}>
              <Text style={[ts, label(c.label, size).style, { opacity: 0.6 }]}>{label(c.label, size).text}</Text>
              <View style={{ height: pt(80), justifyContent: "flex-end", borderBottomWidth: 0.8, borderBottomColor: "#94a3b8" }}>
                {c.sig?.signature_image ? (
                  <Image src={c.sig.signature_image} style={{ maxHeight: pt(72), maxWidth: "100%", objectFit: "contain", objectPosition: "left bottom" }} />
                ) : c.sig ? (
                  <Text style={[ts, { fontSize: pt(24) }]}>{c.sig.signer_name}</Text>
                ) : null}
              </View>
              <Text style={[ts, { fontWeight: 700, marginTop: pt(6) }]}>{c.sig?.signer_name || c.name}</Text>
              <Text style={[ts, { fontSize: pt(size * 0.8), opacity: 0.6 }]}>
                {c.sig ? `Signed ${formatDate(c.sig.signed_at)}` : "Date:"}
              </Text>
            </View>
          ))}
        </View>
      );
    }
  }
}

export function DocPdf({
  contract,
  doc,
  signatures,
  names,
  author,
}: {
  contract: Contract;
  doc: Doc;
  signatures: Signature[];
  names: { left: string; right: string };
  author: string;
}) {
  const p = doc.page;
  const ref = contractRef(contract.id);
  const ordered = (["freelancer", "client"] as const)
    .map((party) => signatures.find((x) => x.party === party))
    .filter((x): x is Signature => Boolean(x));
  const meta = { fontFamily: family(LATIN_FALLBACK) as unknown as string, fontSize: 6.5, color: "#64748b" };

  return (
    <Document title={`${contract.project_name} - ${ref}`} author={author} creator="Chuktipatra">
      <Page
        size="A4"
        style={{
          backgroundColor: p.bg,
          color: p.color,
          fontFamily: family(p.font) as unknown as string,
          fontSize: pt(p.size),
          lineHeight: 1.5,
          paddingTop: pt(p.padding),
          paddingHorizontal: pt(p.padding),
          paddingBottom: Math.max(pt(p.padding), 40),
        }}
      >
        {doc.blocks.map((b, i) => {
          const bleed = bleedStyle(b, p, doc.blocks[i - 1]);
          const block = <PdfBlock key={b.id} block={b} base={p.size} signatures={signatures} names={names} />;
          return bleed ? (
            <View key={b.id} style={bleed}>
              {block}
            </View>
          ) : (
            block
          );
        })}

        {ordered.length > 0 && (
          <View style={{ marginTop: 14, borderTopWidth: 0.5, borderTopColor: "#cbd5e1", paddingTop: 6 }} wrap={false}>
            <Text style={[meta, { fontWeight: 700, letterSpacing: 1, marginBottom: 3 }]}>ELECTRONIC SIGNATURE RECORD</Text>
            {ordered.map((sig) => (
              <Text key={sig.id} style={meta}>
                {sig.party === "client" ? "Client" : "Freelancer"}: {sig.signer_name}
                {sig.signer_email ? ` <${sig.signer_email}>` : ""} · {formatTimestamp(sig.signed_at)} · IP {sig.ip_address ?? "unknown"} ·
                SHA-256 {sig.content_hash}
              </Text>
            ))}
          </View>
        )}

        <View style={{ position: "absolute", bottom: 16, left: 0, right: 0, flexDirection: "row", justifyContent: "center" }} fixed>
          <Text style={meta} render={({ pageNumber, totalPages }) => `Ref. ${ref} · Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
