import path from "node:path";
import { Document, Font, Image, Page, Text, View, type Styles } from "@react-pdf/renderer";
import {
  BENGALI_FALLBACK,
  DOC_FONTS,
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

// Same font files as the website (public/fonts/doc). No italic files are
// bundled, so italic maps to the upright file instead of failing.
const dir = path.join(process.cwd(), "public", "fonts", "doc");
for (const f of DOC_FONTS) {
  const r = path.join(dir, `${f.id}-400.woff`);
  const b = path.join(dir, `${f.id}-700.woff`);
  Font.register({
    family: `doc-${f.id}`,
    fonts: [
      { src: r },
      { src: b, fontWeight: 700 },
      { src: r, fontStyle: "italic" },
      { src: b, fontWeight: 700, fontStyle: "italic" },
    ],
  });
}
Font.registerHyphenationCallback((word) => [word]);

/** The page is designed 794 px wide; A4 is 595 pt. */
const K = 595 / PAGE_WIDTH;
const pt = (px: number) => px * K;

function family(id: FontId): string[] {
  const f = docFont(id);
  return [`doc-${f.id}`, `doc-${f.script === "bengali" ? LATIN_FALLBACK : BENGALI_FALLBACK}`];
}

function textStyle(s: BlockStyle): Style {
  const out: Style = {};
  if (s.font) out.fontFamily = family(s.font) as unknown as string;
  if (s.size) out.fontSize = pt(s.size);
  if (s.bold !== undefined) out.fontWeight = s.bold ? 700 : 400;
  if (s.italic) out.fontStyle = "italic";
  if (s.underline) out.textDecoration = "underline";
  if (s.uppercase) out.textTransform = "uppercase";
  if (s.align) out.textAlign = s.align;
  if (s.color) out.color = s.color;
  if (s.lineHeight) out.lineHeight = s.lineHeight;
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
function bleedStyle(block: Block, page: PageStyle, first: boolean): Style | null {
  if (!block.style.bleed) return null;
  const P = pt(page.padding);
  const inner = block.type === "image" ? 0 : Math.max(0, P - pt(block.style.padding ?? 0));
  const out: Style = { marginHorizontal: -P, paddingHorizontal: inner };
  if (first) out.marginTop = -P;
  if (block.style.bg && block.style.bg !== "transparent") out.backgroundColor = block.style.bg;
  return out;
}

function PdfBlock({ block, signatures, names }: { block: Block; signatures: Signature[]; names: { left: string; right: string } }) {
  const s = block.style;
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
                <PdfBlock key={x.id} block={x} signatures={signatures} names={names} />
              ))}
            </View>
          ))}
        </View>
      );
    }
    case "heading":
    case "text":
      return (
        <View style={[gap, boxStyle(s)]} wrap={block.type === "text"}>
          <Text style={textStyle(s)}>{block.text || " "}</Text>
        </View>
      );
    case "list":
      return (
        <View style={[gap, boxStyle(s)]}>
          {block.items.map((it, i) => (
            <View key={i} style={{ flexDirection: "row", marginBottom: pt(4) }} wrap={false}>
              <Text style={[textStyle(s), { width: pt(block.ordered ? 24 : 16) }]}>{block.ordered ? `${i + 1}.` : "•"}</Text>
              <Text style={[textStyle(s), { flex: 1 }]}>{it}</Text>
            </View>
          ))}
        </View>
      );
    case "table": {
      const bw = pt(s.borderWidth ?? 0);
      const cell: Style = {
        padding: pt(s.padding ?? 8),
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
            <View key={i} style={{ flexDirection: "row" }} wrap={false}>
              <View style={[cell, { width: "35%" }]}>
                <Text style={[textStyle(s), { fontWeight: 700 }]}>{k}</Text>
              </View>
              <View style={[cell, { flex: 1 }]}>
                <Text style={textStyle(s)}>{v}</Text>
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
          <Image src={block.src} style={{ width: `${block.width}%`, borderRadius: pt(s.radius ?? 0) }} />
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
      const ts = textStyle(s);
      return (
        <View style={[gap, { flexDirection: "row" }]} wrap={false}>
          {block.cells.map((c, i) => (
            <View key={i} style={[card, { marginRight: i < block.cells.length - 1 ? pt(12) : 0 }]}>
              <Text style={[ts, { color: block.accent, fontSize: pt((s.size ?? 15) * 0.7), fontWeight: 700, letterSpacing: 1.2, marginBottom: pt(4) }]}>
                {c.label.toUpperCase()}
              </Text>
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
      const ts = textStyle(s);
      return (
        <View style={[gap, boxStyle(s), { flexDirection: "row" }]} wrap={false}>
          {cols.map((c, i) => (
            <View key={i} style={{ flex: 1, marginRight: i === 0 ? pt(32) : 0 }}>
              <Text style={[ts, { fontSize: pt((s.size ?? 15) * 0.75), letterSpacing: 1, opacity: 0.6 }]}>{c.label.toUpperCase()}</Text>
              <View style={{ height: pt(80), justifyContent: "flex-end", borderBottomWidth: 0.8, borderBottomColor: "#94a3b8" }}>
                {c.sig?.signature_image ? (
                  <Image src={c.sig.signature_image} style={{ maxHeight: pt(72), maxWidth: "100%", objectFit: "contain", objectPosition: "left bottom" }} />
                ) : c.sig ? (
                  <Text style={[ts, { fontSize: pt(24) }]}>{c.sig.signer_name}</Text>
                ) : null}
              </View>
              <Text style={[ts, { fontWeight: 700, marginTop: pt(6) }]}>{c.sig?.signer_name || c.name}</Text>
              <Text style={[ts, { fontSize: pt((s.size ?? 15) * 0.8), opacity: 0.6 }]}>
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
          const bleed = bleedStyle(b, p, i === 0);
          const block = <PdfBlock key={b.id} block={b} signatures={signatures} names={names} />;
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
