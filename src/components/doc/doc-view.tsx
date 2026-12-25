/* eslint-disable @next/next/no-img-element -- images are data URLs */
import type { CSSProperties, ReactNode } from "react";
import {
  fillFields,
  fontStack,
  PAGE_WIDTH,
  type Block,
  type BlockStyle,
  type ColumnsBlock,
  type Doc,
  type InvoiceData,
  type ItemsBlock,
  type PageStyle,
  type RowBlock,
  type RowColumn,
} from "@/lib/doc/model";
import { formatDate, formatMoney } from "@/lib/format";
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
  const inner = block.type === "image" ? 0 : Math.max(0, P - (block.style.padding ?? 0));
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
    ...(bg ? { outline: `2px solid ${bg}`, outlineOffset: -1, position: "relative" as const } : {}),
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
            style={{ color: block.accent, fontSize: "0.7em", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 4 }}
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
          <p className="text-[0.75em] font-semibold tracking-widest uppercase opacity-60">{c.label}</p>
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
        <div style={{ ...css, ...rowCss(block) }}>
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
    case "spacer":
      return <div style={{ height: block.height }} />;
    case "signatures":
      return <SignaturesView block={block} signatures={signatures} names={names} />;
    case "columns":
      return <ColumnsView block={block} data={data} />;
  }
}

/** The invoice's lines and total. Without data (a template thumbnail) it shows sample lines. */
export function ItemsView({ block, data }: { block: ItemsBlock; data?: InvoiceData | null }) {
  const s = block.style;
  const items = data?.items ?? [
    { description: "[Item]", amount: 0 },
  ];
  const money = (n: number) => (data ? formatMoney(n, data.currency) : "—");
  const c = data?.charges;
  const { padding: _p, borderWidth: _b, bg: _bg, radius: _r, ...rest } = s;
  const pad = s.padding ?? 10;
  return (
    <div style={{ ...blockCss(rest) }}>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead>
          <tr style={{ borderBottom: `2px solid ${block.accent}` }}>
            <th style={{ padding: `${pad}px ${pad}px ${pad}px 0`, textAlign: "left", fontSize: "0.75em", letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.7 }}>
              {block.descLabel}
            </th>
            <th style={{ padding: `${pad}px 0`, textAlign: "right", fontSize: "0.75em", letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.7 }}>
              {block.amountLabel}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${s.borderColor ?? "#e5e7eb"}` }}>
              <td style={{ padding: `${pad}px ${pad}px ${pad}px 0`, verticalAlign: "top" }} className="break-words whitespace-pre-wrap">
                {it.description}
              </td>
              <td style={{ padding: `${pad}px 0`, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", verticalAlign: "top" }}>
                {money(it.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {c && (c.discount > 0 || c.vat > 0) && (
        <SumLines
          lines={[
            ["Subtotal", money(c.subtotal)],
            ...(c.discount > 0 ? ([["Discount", `− ${money(c.discount)}`]] as [string, string][]) : []),
            ...(c.vat > 0 ? ([[`VAT (${c.vatPercent}%)`, money(c.vat)]] as [string, string][]) : []),
          ]}
        />
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 24,
            minWidth: "45%",
            padding: "12px 18px",
            borderRadius: s.radius ?? 10,
            backgroundColor: s.bg && s.bg !== "transparent" ? s.bg : `${block.accent}14`,
            border: `1px solid ${block.accent}33`,
          }}
        >
          <span style={{ fontSize: "0.8em", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: block.accent }}>
            {c && c.paid > 0 && block.totalLabel === "Total due" ? "Total" : fillFields(block.totalLabel, data)}
          </span>
          <span style={{ fontSize: "1.45em", fontWeight: 700, color: block.accent, fontVariantNumeric: "tabular-nums" }}>
            {data ? money(data.total) : "—"}
          </span>
        </div>
      </div>
      {c && c.paid > 0 && (
        <SumLines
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
function SumLines({ lines, strongLast = false }: { lines: [string, string][]; strongLast?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
      <div style={{ minWidth: "45%", padding: "0 18px" }}>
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

export function TableView({ block, data }: { block: Extract<Block, { type: "table" }>; data?: InvoiceData | null }) {
  const s = block.style;
  const border = `${s.borderWidth ?? 0}px solid ${s.borderColor ?? "#d1d5db"}`;
  const cell: CSSProperties = { border, padding: s.padding ?? 8, verticalAlign: "top" };
  const { padding: _p, borderWidth: _b, ...rest } = s;
  return (
    <table style={{ ...blockCss(rest), borderCollapse: "collapse", width: "100%" }}>
      <tbody>
        {block.rows.map(([k, v], i) => (
          <tr key={i}>
            <td style={{ ...cell, width: "35%", fontWeight: 700 }} className="break-words whitespace-pre-wrap">
              {fillFields(k, data)}
            </td>
            <td style={cell} className="break-words whitespace-pre-wrap">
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
  return (
    <div style={{ display: "flex", justifyContent: justify }}>
      {block.src ? (
        <img
          src={block.src}
          alt=""
          style={{ width: `${block.width}%`, borderRadius: block.style.radius ?? 0 }}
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
