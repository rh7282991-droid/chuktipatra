/* eslint-disable @next/next/no-img-element -- images are data URLs */
import type { CSSProperties, ReactNode } from "react";
import { artShapes, type ArtInk } from "@/lib/doc/art";
import {
  fillFields,
  fontStack,
  PAGE_WIDTH,
  type ArtBlock,
  type Block,
  type BlockStyle,
  type ColumnsBlock,
  type Doc,
  type InvoiceData,
  type ItemsBlock,
  type ListBlock,
  type PageStyle,
  type RowBlock,
  type RowColumn,
  type TableBlock,
} from "@/lib/doc/model";
import { formatDate, formatMoney, shortMoney } from "@/lib/format";
import type { Signature } from "@/lib/types";

/** CSS for a block's text/box style. Unset values inherit from the page. */
export function blockCss(s: BlockStyle): CSSProperties {
  const css: CSSProperties = {};
  if (s.font) css.fontFamily = fontStack(s.font);
  if (s.size) css.fontSize = s.size;
  if (s.bold !== undefined) css.fontWeight = s.bold ? 700 : 400;
  if (s.italic) css.fontStyle = "italic";
  if (s.underline) css.textDecoration = "underline";
  if (s.uppercase) css.textTransform = "uppercase";
  if (s.align) css.textAlign = s.align;
  if (s.color) css.color = s.color;
  if (s.bg && s.bg !== "transparent") css.backgroundColor = s.bg;
  if (s.padding) css.padding = s.padding;
  if (s.radius && !s.bleed) css.borderRadius = s.radius;
  if (s.borderWidth) {
    const line = `${s.borderWidth}px solid ${s.borderColor ?? "#d1d5db"}`;
    if (!s.borderSide || s.borderSide === "all") css.border = line;
    else if (s.borderSide === "left") css.borderLeft = line;
    else if (s.borderSide === "top") css.borderTop = line;
    else css.borderBottom = line;
  }
  if (s.lineHeight) css.lineHeight = s.lineHeight;
  if (s.letterSpacing) css.letterSpacing = s.letterSpacing;
  return css;
}

export function pageCss(p: PageStyle): CSSProperties {
  return {
    backgroundColor: p.bg,
    color: p.color,
    fontFamily: fontStack(p.font),
    fontSize: p.size,
    padding: p.padding,
    lineHeight: 1.5,
  };
}

/**
 * Wrapper CSS for a full-width ("bleed") block: it reaches the page edges (and
 * the top edge when it is the first block) while its text stays in line with
 * the rest of the page.
 */
/** A row: its columns side by side. */
export function rowCss(row: RowBlock): CSSProperties {
  const align = row.valign === "center" ? "center" : row.valign === "bottom" ? "flex-end" : "flex-start";
  return { display: "flex", gap: row.gap, alignItems: align };
}
/** One column of a row: its share of the width; its blocks stacked 12px apart. */
export function colCss(c: RowColumn): CSSProperties {
  return { flex: `${c.width} 1 0%`, minWidth: 0, display: "flex", flexDirection: "column", gap: 12 };
}

export function bleedCss(block: Block, page: PageStyle, first: boolean, last = false): CSSProperties | undefined {
  if (!block.style.bleed) return undefined;
  const P = page.padding;
  const inner = block.type === "image" || block.type === "art" ? 0 : Math.max(0, P - (block.style.padding ?? 0));
  const bg = block.style.bg && block.style.bg !== "transparent" ? block.style.bg : undefined;
  return {
    marginLeft: -P,
    marginRight: -P,
    ...(first ? { marginTop: -P } : {}),
    // A closing band (e.g. contact details) sits on the bottom edge.
    ...(last ? { marginBottom: -P, marginTop: "auto" } : {}),
    paddingLeft: inner,
    paddingRight: inner,
    backgroundColor: bg,
    // Reaches 1px over each edge, to cover the hairline seam between stacked bands at fractional pixel positions, also on a shrunk page.
    ...(bg ? { outline: `2px solid ${bg}`, outlineOffset: -1, boxShadow: last ? undefined : `0 3px 0 ${bg}`, position: "relative" as const } : {}),
  };
}

/** Cards side by side. `edit` swaps the label/text for editable fields (designer). */
export function ColumnsView({
  block,
  data,
  edit,
}: {
  block: ColumnsBlock;
  data?: InvoiceData | null;
  edit?: { label: (i: number) => ReactNode; text: (i: number) => ReactNode };
}) {
  const s = block.style;
  const { bg, padding, radius, borderWidth, borderColor, borderSide, bleed, ...textStyle } = s;
  const cardBg = bg && bg !== "transparent" ? bg : undefined;
  const card: CSSProperties = {
    flex: "1 1 0",
    minWidth: 0,
    padding: padding ?? 0,
    borderRadius: radius ?? 0,
    backgroundColor: bleed ? undefined : cardBg,
    ...blockCss({ borderWidth, borderColor, borderSide }),
  };
  return (
    <div style={{ ...blockCss(textStyle), display: "flex", gap: 12 }}>
      {block.cells.map((c, i) => (
        <div key={i} style={card}>
          <div
            style={{ color: block.accent, marginBottom: 4, ...labelCss(c.label, "0.7em", "0.14em") }}
            className="break-words whitespace-pre-wrap"
          >
            {edit ? edit.label(i) : fillFields(c.label, data)}
          </div>
          <div className="break-words whitespace-pre-wrap">{edit ? edit.text(i) : fillFields(c.text, data)}</div>
        </div>
      ))}
    </div>
  );
}

export interface SignatureNames {
  left: string;
  right: string;
}

export function SignaturesView({
  block,
  signatures = [],
  names,
}: {
  block: Extract<Block, { type: "signatures" }>;
  signatures?: Signature[];
  names: SignatureNames;
}) {
  const cols = [
    { label: block.leftLabel, sig: signatures.find((s) => s.party === "freelancer"), name: names.left },
    { label: block.rightLabel, sig: signatures.find((s) => s.party === "client"), name: names.right },
  ];
  return (
    <div style={blockCss(block.style)} className="grid grid-cols-2 gap-8">
      {cols.map((c, i) => (
        <div key={i} className="min-w-0">
          <p style={labelCss(c.label, "0.75em", "0.1em")} className="opacity-60">
            {c.label}
          </p>
          <div className="mt-2 flex h-20 items-end border-b border-current/40">
            {c.sig?.signature_image ? (
              <img src={c.sig.signature_image} alt={`Signature of ${c.sig.signer_name}`} className="max-h-[4.5rem] w-auto max-w-full object-contain" />
            ) : c.sig ? (
              <span className="pb-1 text-2xl italic">{c.sig.signer_name}</span>
            ) : null}
          </div>
          <p className="mt-2 font-semibold">{c.sig?.signer_name || c.name}</p>
          <p className="text-[0.8em] opacity-60">{c.sig ? `Signed ${formatDate(c.sig.signed_at)}` : "Date:"}</p>
        </div>
      ))}
    </div>
  );
}

/** Read-only rendering of one block (text blocks included). */
export function BlockView({
  block,
  signatures,
  names,
  data,
}: {
  block: Block;
  signatures?: Signature[];
  names: SignatureNames;
  /** Invoice documents: live values for {{fields}} and the items block. */
  data?: InvoiceData | null;
}) {
  const css = blockCss(block.style);
  const f = (s: string) => fillFields(s, data);
  switch (block.type) {
    case "heading":
      return (
        <h2 style={css} className="break-words whitespace-pre-wrap">
          {f(block.text)}
        </h2>
      );
    case "text":
      return (
        <p style={css} className="break-words whitespace-pre-wrap">
          {f(block.text)}
        </p>
      );
    case "list": {
      if (block.look === "check")
        return (
          <div role="list" style={css} className="space-y-2.5">
            {block.items.map((it, i) => (
              <div role="listitem" key={i} className="flex gap-3 break-inside-avoid">
                <ListTick block={block} i={i} />
                <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">{f(it)}</span>
              </div>
            ))}
          </div>
        );
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag style={css} className={`${block.ordered ? "list-decimal" : "list-disc"} space-y-1 pl-6`}>
          {block.items.map((it, i) => (
            <li key={i} className="break-words whitespace-pre-wrap">
              {f(it)}
            </li>
          ))}
        </Tag>
      );
    }
    case "table":
      return <TableView block={block} data={data} />;
    case "items":
      return <ItemsView block={block} data={data} />;
    case "image":
      return <ImageView block={block} />;
    case "row":
      return (
        <div style={{ ...css, ...rowCss(block) }} className="break-inside-avoid">
          {block.columns.map((c, i) => (
            <div key={i} style={colCss(c)}>
              {c.blocks.map((x) => (
                <BlockView key={x.id} block={x} signatures={signatures} names={names} data={data} />
              ))}
            </div>
          ))}
        </div>
      );
    case "divider":
      return <DividerView block={block} />;
    case "art":
      return <ArtView block={block} />;
    case "spacer":
      return <div style={{ height: block.height }} />;
    case "signatures":
      return <SignaturesView block={block} signatures={signatures} names={names} />;
    case "columns":
      return <ColumnsView block={block} data={data} />;
  }
}

/** Small capitals for a label; Bangla has no capitals and breaks when spaced out, so it is set bigger instead. */
const labelCss = (label: string, size: string, spacing: string): CSSProperties =>
  /[\u0980-\u09ff]/.test(label) ? { fontSize: "0.95em", fontWeight: 700 } : { fontSize: size, fontWeight: 700, letterSpacing: spacing, textTransform: "uppercase" };

/** Black or white, whichever reads better on the given colour. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#14161c" : "#ffffff";
}

/** The invoice's lines and total. Without data (a template thumbnail) it shows sample lines. */
export function ItemsView({ block, data }: { block: ItemsBlock; data?: InvoiceData | null }) {
  const s = block.style;
  const look = block.look ?? "box";
  const items = data?.items ?? [
    { description: "[Item]", amount: 0 },
  ];
  const c = data?.charges;
  // The newer looks write "৳45,000", with paisa on every line as soon as one line has them.
  const cents = [...items.map((i) => i.amount), data?.total ?? 0, c?.discount ?? 0, c?.vat ?? 0, c?.balance ?? 0].some((n) => !Number.isInteger(n));
  const money = (n: number) => (!data ? "—" : look === "box" ? formatMoney(n, data.currency) : shortMoney(n, data.currency, cents));
  const { padding: _p, borderWidth: _b, bg: _bg, radius: _r, ...rest } = s;
  const pad = s.padding ?? 10;
  const solid = look === "solid";
  const numbered = look === "line";
  // Filled rows need room inside; the others line up with the page's text.
  const side = solid ? 18 : 0;
  const radius = s.radius ?? 10;
  const head: CSSProperties = { ...labelCss(block.descLabel, "0.75em", "0.14em"), ...(solid ? {} : { opacity: 0.7 }) };
  const totalLabel = c && c.paid > 0 && block.totalLabel === "Total due" ? "Total" : fillFields(block.totalLabel, data);
  const total = data ? money(data.total) : "—";

  return (
    <div style={{ ...blockCss(rest) }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%" }}>
        <thead>
          {solid ? (
            // One filled cell, so no seam can show between the two titles.
            <tr>
              <th colSpan={2} style={{ padding: 0 }}>
                <div
                  style={{
                    ...head,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: pad,
                    padding: `${pad}px ${side}px`,
                    borderRadius: radius,
                    backgroundColor: block.accent,
                    color: inkOn(block.accent),
                  }}
                >
                  <span>{block.descLabel}</span>
                  <span>{block.amountLabel}</span>
                </div>
              </th>
            </tr>
          ) : (
            <tr>
              <th colSpan={numbered ? 2 : 1} style={{ ...head, padding: `${pad}px ${pad}px ${pad}px 0`, textAlign: "left", borderBottom: `2px solid ${block.accent}` }}>
                {block.descLabel}
              </th>
              <th style={{ ...head, padding: `${pad}px 0`, textAlign: "right", borderBottom: `2px solid ${block.accent}` }}>{block.amountLabel}</th>
            </tr>
          )}
        </thead>
        <tbody>
          {items.map((it, i) => {
            const rule = `1px solid ${s.borderColor ?? "#e5e7eb"}`;
            return (
              <tr key={i}>
                {numbered && (
                  <td style={{ borderBottom: rule, padding: `${pad}px 0`, width: "3em", verticalAlign: "top", color: block.accent, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                    {String(i + 1).padStart(2, "0")}
                  </td>
                )}
                <td
                  style={{ borderBottom: rule, padding: `${pad}px ${pad}px ${pad}px ${side}px`, verticalAlign: "top", ...(look === "box" ? {} : { fontWeight: 700 }) }}
                  className="break-words whitespace-pre-wrap"
                >
                  {it.description}
                </td>
                <td
                  style={{ borderBottom: rule, padding: `${pad}px ${side}px ${pad}px 0`, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", verticalAlign: "top" }}
                >
                  {money(it.amount)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {c && (c.discount > 0 || c.vat > 0) && (
        <SumLines
          side={numbered ? 0 : 18}
          lines={[
            ["Subtotal", money(c.subtotal)],
            ...(c.discount > 0 ? ([["Discount", `− ${money(c.discount)}`]] as [string, string][]) : []),
            ...(c.vat > 0 ? ([[`VAT (${c.vatPercent}%)`, money(c.vat)]] as [string, string][]) : []),
          ]}
        />
      )}
      {numbered ? (
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 24, marginTop: 18 }}>
          <span style={{ fontSize: "1.15em", fontWeight: 700 }}>{totalLabel}</span>
          <span style={{ fontSize: "2.3em", lineHeight: 1.15, fontWeight: 700, letterSpacing: "-0.01em", color: block.accent, fontVariantNumeric: "tabular-nums" }}>{total}</span>
        </div>
      ) : (
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 24,
              minWidth: solid ? "50%" : "45%",
              padding: solid ? "14px 18px" : "12px 18px",
              borderRadius: radius,
              color: solid ? inkOn(block.accent) : block.accent,
              backgroundColor: solid ? block.accent : s.bg && s.bg !== "transparent" ? s.bg : `${block.accent}14`,
              border: solid ? undefined : `1px solid ${block.accent}33`,
            }}
          >
            <span style={labelCss(totalLabel, "0.8em", "0.08em")}>{totalLabel}</span>
            <span style={{ fontSize: solid ? "1.7em" : "1.45em", lineHeight: 1.3, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{total}</span>
          </div>
        </div>
      )}
      {c && c.paid > 0 && (
        <SumLines
          side={numbered ? 0 : 18}
          lines={[
            ["Paid so far", `− ${money(c.paid)}`],
            ["Balance due", money(c.balance)],
          ]}
          strongLast
        />
      )}
    </div>
  );
}

/** Small label and amount rows, lined up with the total box. */
function SumLines({ lines, side, strongLast = false }: { lines: [string, string][]; side: number; strongLast?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
      <div style={{ minWidth: "45%", padding: `0 ${side}px` }}>
        {lines.map(([label, value], i) => (
          <div
            key={label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 24,
              padding: "3px 0",
              fontWeight: strongLast && i === lines.length - 1 ? 700 : 400,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <span>{label}</span>
            <span style={{ whiteSpace: "nowrap" }}>{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The mark before a point of a "check" list: a tick, or the number when the list is ordered. */
export function ListTick({ block, i }: { block: ListBlock; i: number }) {
  const accent = block.accent ?? "#006a4e";
  const lineHeight = block.style.lineHeight ?? 1.5;
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full select-none"
      style={{ width: "1.6em", height: "1.6em", marginTop: `${(lineHeight - 1.6) / 2}em`, backgroundColor: accent, color: inkOn(accent) }}
    >
      {block.ordered ? (
        <span style={{ fontSize: "0.8em", fontWeight: 700, lineHeight: 1 }}>{i + 1}</span>
      ) : (
        <svg viewBox="0 0 16 16" style={{ width: "0.95em", height: "0.95em" }}>
          <path d="M3.2 8.4 6.6 11.7 12.8 4.9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

/** Cover art; it never repeats or stretches, a narrower place shows its left part. */
export function ArtView({ block }: { block: ArtBlock }) {
  const bg = block.style.bg && block.style.bg !== "transparent" ? block.style.bg : undefined;
  const ink: Record<ArtInk, string> = { a: block.style.color ?? "#2f7d62", b: block.accent, bg: bg ?? "none" };
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${PAGE_WIDTH} ${block.height}`}
      preserveAspectRatio="xMinYMid slice"
      style={{ display: "block", width: "100%", height: block.height, backgroundColor: bg, borderRadius: block.style.bleed ? 0 : block.style.radius }}
    >
      {artShapes(block.pattern, block.height).map((s, i) => {
        const paint = { fill: s.fill ? ink[s.fill] : "none", stroke: s.stroke ? ink[s.stroke] : undefined, strokeWidth: s.width, opacity: s.opacity };
        if (s.k === "circle") return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...paint} />;
        if (s.k === "rect") return <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} {...paint} />;
        return <path key={i} d={s.d} {...paint} />;
      })}
    </svg>
  );
}

/** One cell of a table block. */
export function cellCss(block: TableBlock, first: boolean, lastRow: boolean): CSSProperties {
  const s = block.style;
  const pad = s.padding ?? 8;
  const width = first ? "35%" : undefined;
  if (block.look === "lines")
    return { padding: `${pad}px ${first ? pad : 0}px ${pad}px 0`, verticalAlign: "top", width, borderBottom: lastRow ? undefined : `1px solid ${s.borderColor ?? "#e5e7eb"}` };
  return { border: `${s.borderWidth ?? 0}px solid ${s.borderColor ?? "#d1d5db"}`, padding: pad, verticalAlign: "top", width };
}

export function TableView({ block, data }: { block: Extract<Block, { type: "table" }>; data?: InvoiceData | null }) {
  const { padding: _p, borderWidth: _b, ...rest } = block.style;
  const last = block.rows.length - 1;
  return (
    <table style={{ ...blockCss(rest), borderCollapse: "collapse", width: "100%" }}>
      <tbody>
        {block.rows.map(([k, v], i) => (
          <tr key={i}>
            <td style={{ ...cellCss(block, true, i === last), fontWeight: 700 }} className="break-words whitespace-pre-wrap">
              {fillFields(k, data)}
            </td>
            <td style={cellCss(block, false, i === last)} className="break-words whitespace-pre-wrap">
              {fillFields(v, data)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ImageView({ block }: { block: Extract<Block, { type: "image" }> }) {
  const align = block.style.align ?? "left";
  const justify = align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start";
  // A logo on a coloured band sits on a chip of its own (a bleed image's colour is the band itself).
  const chip = block.style.bg && block.style.bg !== "transparent" && !block.style.bleed ? block.style.bg : undefined;
  return (
    <div style={{ display: "flex", justifyContent: justify }}>
      {block.src ? (
        <img
          src={block.src}
          alt=""
          style={{ width: `${block.width}%`, borderRadius: block.style.radius ?? 0, ...(chip ? { backgroundColor: chip, padding: block.style.padding } : {}) }}
          className="h-auto"
        />
      ) : null}
    </div>
  );
}

export function DividerView({ block }: { block: Extract<Block, { type: "divider" }> }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "4px 0" }}>
      <div
        style={{
          width: `${block.width}%`,
          borderTop: `${block.style.borderWidth ?? 1}px ${block.lineStyle} ${block.style.color ?? "#d1d5db"}`,
        }}
      />
    </div>
  );
}

/** The whole designed document, as an A4-width sheet. */
export function DocView({
  doc,
  signatures,
  names,
  data,
  className = "overflow-x-auto rounded-2xl shadow-paper ring-1 ring-slate-200",
}: {
  doc: Doc;
  signatures?: Signature[];
  names: SignatureNames;
  data?: InvoiceData | null;
  className?: string;
}) {
  return (
    <div className={className}>
      <article style={{ ...pageCss(doc.page), maxWidth: PAGE_WIDTH, minHeight: 600 }} className="mx-auto flex flex-col">
        {/* The 12px gap sits inside each wrapper, so back-to-back full-width bands join up. */}
        {doc.blocks.map((b, i) => (
          <div key={b.id} style={{ paddingBottom: 12, ...bleedCss(b, doc.page, i === 0, i === doc.blocks.length - 1) }}>
            <BlockView block={b} signatures={signatures} names={names} data={data} />
          </div>
        ))}
      </article>
    </div>
  );
}
