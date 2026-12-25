"use client";

import { useRef, useState, type ReactNode } from "react";
import { LookBar } from "@/components/doc/look-bar";
import { ArtView } from "@/components/doc/doc-view";
import type { Look } from "@/lib/doc/restyle";
import { ART_PATTERNS, DOC_FONTS, fontStack, ITEMS_LOOKS, LIST_LOOKS, TABLE_LOOKS, ROW_LAYOUTS, SWATCHES, type Align, type Block, type BlockStyle, type BorderSide, type FontId, type PageStyle, type RowBlock, type VAlign } from "@/lib/doc/model";
import type { Dict, Lang } from "@/lib/i18n";
import { resizeImage } from "@/lib/image-resize";

type T = Dict["builder"];

// ---------------------------------------------------------------- controls

function Field({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600">{label}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <Field label={label} action={<span className="text-xs tabular-nums text-slate-500">{`${Number(value.toFixed(2))}${unit}`}</span>}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand-700"
      />
    </Field>
  );
}

function ColorField({
  label,
  value,
  onChange,
  none,
}: {
  label: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  /** Label of the "no colour" choice; omit to hide it. */
  none?: string;
}) {
  const current = value && value !== "transparent" ? value : undefined;
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-1.5">
        {none && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            title={none}
            aria-label={none}
            className={`relative size-6 overflow-hidden rounded-md bg-white ring-1 ring-slate-300 ${!current ? "outline-2 outline-offset-1 outline-brand-600" : ""}`}
          >
            <span className="absolute top-1/2 left-1/2 h-px w-8 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-seal-500" />
          </button>
        )}
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            title={c}
            aria-label={c}
            style={{ backgroundColor: c }}
            className={`size-6 rounded-md ring-1 ring-black/10 ${current?.toLowerCase() === c ? "outline-2 outline-offset-1 outline-brand-600" : ""}`}
          />
        ))}
        <label className="relative grid size-6 cursor-pointer place-items-center rounded-md bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ring-1 ring-black/10" title="Custom">
          <input
            type="color"
            value={current ?? "#000000"}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </Field>
  );
}

function Seg<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { v: V; label: ReactNode; title?: string }[];
  value: V | undefined;
  onChange: (v: V) => void;
}) {
  return (
    <div className="flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          title={o.title}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`flex-1 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
            value === o.v ? "bg-white text-brand-800 shadow-sm" : "text-slate-600 hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={on}
      onClick={onClick}
      className={`grid h-8 flex-1 place-items-center rounded-lg text-sm transition ${
        on ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

function FontPicker({ value, onChange, label }: { value: FontId; onChange: (f: FontId) => void; label: string }) {
  return (
    <Field label={label}>
      <div className="grid max-h-52 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-1">
        {DOC_FONTS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onChange(f.id)}
            style={{ fontFamily: fontStack(f.id) }}
            className={`rounded-lg px-2.5 py-1.5 text-left text-[15px] transition ${
              value === f.id ? "bg-brand-50 text-brand-800 ring-1 ring-brand-300" : "hover:bg-slate-50"
            }`}
          >
            {f.label}
            <span className="ml-2 text-xs opacity-60">{f.script === "bengali" ? "আমার চুক্তি" : "Agreement"}</span>
          </button>
        ))}
      </div>
    </Field>
  );
}

const alignIcons: Record<Align, ReactNode> = {
  left: <Lines widths={[14, 10, 14, 8]} justify="start" />,
  center: <Lines widths={[14, 10, 14, 8]} justify="center" />,
  right: <Lines widths={[14, 10, 14, 8]} justify="end" />,
  justify: <Lines widths={[14, 14, 14, 14]} justify="start" />,
};
function Lines({ widths, justify }: { widths: number[]; justify: "start" | "center" | "end" }) {
  return (
    <span
      className={`flex w-4 flex-col gap-[2px] ${
        justify === "center" ? "items-center" : justify === "end" ? "items-end" : "items-start"
      }`}
    >
      {widths.map((w, i) => (
        <span key={i} className="h-[2px] rounded bg-current" style={{ width: w }} />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------- panels

export function PageInspector({
  page,
  onChange,
  t,
  look,
  onLook,
  script,
  lang,
}: {
  page: PageStyle;
  onChange: (p: Partial<PageStyle>) => void;
  t: T;
  /** Colours and lettering of the whole design. */
  look: Look;
  onLook: (look: Look) => void;
  script: "latin" | "bengali";
  lang: Lang;
}) {
  return (
    <div className="space-y-5">
      <h3 className="font-display text-base font-bold">{t.whole.title}</h3>
      <LookBar look={look} onChange={onLook} script={script} lang={lang} t={t.whole} narrow />
      <hr className="border-slate-200" />
      <h3 className="font-display text-base font-bold">{t.page}</h3>
      <ColorField label={t.pageBg} value={page.bg} onChange={(v) => onChange({ bg: v ?? "#ffffff" })} />
      <ColorField label={t.textColor} value={page.color} onChange={(v) => onChange({ color: v ?? "#1f2937" })} />
      <FontPicker label={t.font} value={page.font} onChange={(font) => onChange({ font })} />
      <Slider label={t.size} value={page.size} min={10} max={24} onChange={(size) => onChange({ size })} />
      <Slider label={t.pageMargin} value={page.padding} min={0} max={120} step={4} onChange={(padding) => onChange({ padding })} />
      <p className="rounded-xl bg-paper px-3 py-2.5 text-xs leading-relaxed text-slate-600">{t.selectHint}</p>
    </div>
  );
}

export function BlockInspector({
  block,
  page,
  nested = false,
  onStyle,
  onBlock,
  t,
}: {
  /** Inside a row's column (no edge-to-edge option there). */
  nested?: boolean;
  block: Block;
  page: PageStyle;
  onStyle: (s: Partial<BlockStyle>) => void;
  onBlock: (patch: Partial<Block>) => void;
  t: T;
}) {
  const s = block.style;
  const textual =
    block.type === "heading" ||
    block.type === "text" ||
    block.type === "list" ||
    block.type === "table" ||
    block.type === "signatures" ||
    block.type === "columns" ||
    block.type === "items";

  return (
    <div className="space-y-5">
      <h3 className="font-display text-base font-bold">{t.blocks[block.type]}</h3>

      {block.type === "image" && <ImageControls block={block} onBlock={onBlock} onStyle={onStyle} t={t} />}

      {block.type === "row" && <RowControls block={block} onBlock={onBlock} onStyle={onStyle} t={t} />}

      {block.type === "art" && (
        <>
          <Field label={t.pattern}>
            <div className="grid grid-cols-2 gap-2">
              {ART_PATTERNS.map((pattern) => (
                <button
                  key={pattern}
                  type="button"
                  aria-pressed={block.pattern === pattern}
                  aria-label={t.patterns[pattern]}
                  onClick={() => onBlock({ pattern } as Partial<Block>)}
                  className={`overflow-hidden rounded-lg text-xs font-semibold ${block.pattern === pattern ? "bg-brand-50 text-brand-800 ring-2 ring-brand-600" : "text-slate-600 ring-1 ring-slate-200 hover:ring-brand-400"}`}
                >
                  <span className="block h-12 overflow-hidden">
                    <span className="block w-[794px] origin-top-left scale-[0.4]">
                      <ArtView block={{ ...block, pattern, height: 120, style: { ...s, radius: 0 } }} />
                    </span>
                  </span>
                  <span className="block py-1.5">{t.patterns[pattern]}</span>
                </button>
              ))}
            </div>
          </Field>
          <Slider label={t.height} value={block.height} min={40} max={600} step={10} onChange={(height) => onBlock({ height } as Partial<Block>)} />
          <ColorField label={t.bg} value={s.bg} onChange={(bg) => onStyle({ bg })} none={t.none} />
          <ColorField label={t.color1} value={s.color} onChange={(color) => onStyle({ color: color ?? "#2f7d62" })} />
          <ColorField label={t.color2} value={block.accent} onChange={(accent) => onBlock({ accent: accent ?? "#e3c25a" } as Partial<Block>)} />
          {!s.bleed && <Slider label={t.radius} value={s.radius ?? 0} min={0} max={60} onChange={(radius) => onStyle({ radius })} />}
        </>
      )}

      {block.type === "divider" && (
        <>
          <ColorField label={t.textColor} value={s.color} onChange={(color) => onStyle({ color: color ?? "#d1d5db" })} />
          <Slider label={t.thickness} value={s.borderWidth ?? 1} min={1} max={8} onChange={(borderWidth) => onStyle({ borderWidth })} />
          <Field label={t.lineStyle}>
            <Seg
              value={block.lineStyle}
              onChange={(lineStyle) => onBlock({ lineStyle } as Partial<Block>)}
              options={[
                { v: "solid", label: t.solid },
                { v: "dashed", label: t.dashed },
                { v: "dotted", label: t.dotted },
              ]}
            />
          </Field>
          <Slider label={t.width} value={block.width} min={10} max={100} unit="%" onChange={(width) => onBlock({ width } as Partial<Block>)} />
        </>
      )}

      {block.type === "spacer" && (
        <>
          <Slider label={t.height} value={block.height} min={4} max={300} step={2} onChange={(height) => onBlock({ height } as Partial<Block>)} />
          <ColorField label={t.bg} value={s.bg} onChange={(bg) => onStyle({ bg })} none={t.none} />
        </>
      )}

      {block.type === "signatures" && (
        <Field label={t.labels}>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={block.leftLabel}
              maxLength={80}
              onChange={(e) => onBlock({ leftLabel: e.target.value } as Partial<Block>)}
              className="input px-2.5 py-1.5 text-sm"
            />
            <input
              value={block.rightLabel}
              maxLength={80}
              onChange={(e) => onBlock({ rightLabel: e.target.value } as Partial<Block>)}
              className="input px-2.5 py-1.5 text-sm"
            />
          </div>
          <p className="text-xs text-slate-500">{t.sigLocked}</p>
        </Field>
      )}

      {block.type === "items" && (
        <>
          <p className="rounded-xl bg-paper px-3 py-2.5 text-xs leading-relaxed text-slate-600">{t.itemsHelp}</p>
          <Field label={t.labels}>
            <div className="space-y-2">
              {(
                [
                  ["descLabel", block.descLabel],
                  ["amountLabel", block.amountLabel],
                  ["totalLabel", block.totalLabel],
                ] as const
              ).map(([key, value]) => (
                <input
                  key={key}
                  value={value}
                  maxLength={80}
                  aria-label={t.itemLabels[key]}
                  placeholder={t.itemLabels[key]}
                  onChange={(e) => onBlock({ [key]: e.target.value } as Partial<Block>)}
                  className="input px-2.5 py-1.5 text-sm"
                />
              ))}
            </div>
          </Field>
          <Field label={t.look}>
            <Seg
              value={block.look ?? "box"}
              onChange={(look) => onBlock({ look } as Partial<Block>)}
              options={ITEMS_LOOKS.map((v) => ({ v, label: t.looks[v] }))}
            />
          </Field>
          <ColorField label={t.accent} value={block.accent} onChange={(accent) => onBlock({ accent: accent ?? "#006a4e" } as Partial<Block>)} />
        </>
      )}

      {block.type === "columns" && (
        <>
          <Field label={t.cells}>
            <Seg
              value={String(block.cells.length) as "1" | "2" | "3" | "4"}
              onChange={(v) => {
                const n = Number(v);
                const cells = block.cells.slice(0, n);
                while (cells.length < n) cells.push({ label: "Label", text: "" });
                onBlock({ cells } as Partial<Block>);
              }}
              options={(["1", "2", "3", "4"] as const).map((v) => ({ v, label: v }))}
            />
          </Field>
          <ColorField label={t.accent} value={block.accent} onChange={(accent) => onBlock({ accent: accent ?? "#006a4e" } as Partial<Block>)} />
        </>
      )}

      {!nested && (textual || block.type === "image" || block.type === "spacer" || block.type === "row" || block.type === "art") && block.type !== "signatures" && block.type !== "items" && (
        <Field label={t.bleed}>
          <Seg
            value={s.bleed ? "on" : "off"}
            onChange={(v) => onStyle({ bleed: v === "on" ? true : undefined })}
            options={[
              { v: "off", label: t.bleedOff },
              { v: "on", label: t.bleedOn },
            ]}
          />
        </Field>
      )}

      {block.type === "list" && (
        <Field label={t.style}>
          <Seg
            value={block.ordered ? "ol" : "ul"}
            onChange={(v) => onBlock({ ordered: v === "ol" } as Partial<Block>)}
            options={[
              { v: "ul", label: "• • •" },
              { v: "ol", label: `1. 2. 3. ${t.ordered}` },
            ]}
          />
          <Seg
            value={block.look ?? "dot"}
            onChange={(look) => onBlock({ look } as Partial<Block>)}
            options={LIST_LOOKS.map((v) => ({ v, label: t.listLooks[v] }))}
          />
        </Field>
      )}
      {block.type === "list" && block.look === "check" && (
        <ColorField label={t.accent} value={block.accent} onChange={(accent) => onBlock({ accent: accent ?? "#006a4e" } as Partial<Block>)} />
      )}

      {block.type === "table" && (
        <Field label={t.tableLook}>
          <Seg
            value={block.look ?? "grid"}
            onChange={(look) => onBlock({ look } as Partial<Block>)}
            options={TABLE_LOOKS.map((v) => ({ v, label: t.tableLooks[v] }))}
          />
        </Field>
      )}

      {textual && (
        <>
          <FontPicker
            label={t.font}
            value={s.font ?? page.font}
            onChange={(font) => onStyle({ font })}
          />
          <Slider label={t.size} value={s.size ?? page.size} min={8} max={96} onChange={(size) => onStyle({ size })} />
          <Field label={t.style}>
            <div className="flex gap-1.5">
              <Toggle on={Boolean(s.bold)} onClick={() => onStyle({ bold: !s.bold })} title="Bold">
                <b>B</b>
              </Toggle>
              <Toggle on={Boolean(s.italic)} onClick={() => onStyle({ italic: !s.italic })} title="Italic">
                <i className="font-serif">I</i>
              </Toggle>
              <Toggle on={Boolean(s.underline)} onClick={() => onStyle({ underline: !s.underline })} title="Underline">
                <u>U</u>
              </Toggle>
              <Toggle on={Boolean(s.uppercase)} onClick={() => onStyle({ uppercase: !s.uppercase })} title="UPPERCASE">
                <span className="text-xs">AA</span>
              </Toggle>
            </div>
          </Field>
          {block.type !== "signatures" && block.type !== "items" && (
            <Field label={t.align}>
              <Seg
                value={s.align ?? "left"}
                onChange={(align) => onStyle({ align })}
                options={(["left", "center", "right", "justify"] as Align[]).map((a) => ({ v: a, label: alignIcons[a], title: a }))}
              />
            </Field>
          )}
          <ColorField label={t.textColor} value={s.color ?? page.color} onChange={(color) => onStyle({ color })} />
          <ColorField label={t.bg} value={s.bg} onChange={(bg) => onStyle({ bg })} none={t.none} />
          <Slider
            label={t.padding}
            value={s.padding ?? 0}
            min={0}
            max={60}
            onChange={(padding) => onStyle({ padding })}
          />
          <Slider label={t.radius} value={s.radius ?? 0} min={0} max={40} onChange={(radius) => onStyle({ radius })} />
          <Slider label={t.border} value={s.borderWidth ?? 0} min={0} max={8} onChange={(borderWidth) => onStyle({ borderWidth })} />
          {(s.borderWidth ?? 0) > 0 && (
            <>
              <ColorField label={t.borderColor} value={s.borderColor ?? "#d1d5db"} onChange={(borderColor) => onStyle({ borderColor })} />
              <Field label={t.borderSide}>
                <Seg
                  value={s.borderSide ?? "all"}
                  onChange={(borderSide: BorderSide) => onStyle({ borderSide: borderSide === "all" ? undefined : borderSide })}
                  options={[
                    { v: "all", label: "▢", title: t.sides.all },
                    { v: "left", label: "▏", title: t.sides.left },
                    { v: "top", label: "▔", title: t.sides.top },
                    { v: "bottom", label: "▁", title: t.sides.bottom },
                  ]}
                />
              </Field>
            </>
          )}
          <Slider label={t.lineHeight} value={s.lineHeight ?? 1.5} min={0.9} max={2.6} step={0.05} unit="" onChange={(lineHeight) => onStyle({ lineHeight })} />
          <Slider label={t.letterSpacing} value={s.letterSpacing ?? 0} min={-6} max={12} step={0.5} onChange={(letterSpacing) => onStyle({ letterSpacing })} />
        </>
      )}
    </div>
  );
}

/** A row: how many columns, their widths, the gap, vertical alignment and the row's box. */
function RowControls({
  block,
  onBlock,
  onStyle,
  t,
}: {
  block: RowBlock;
  onBlock: (patch: Partial<Block>) => void;
  onStyle: (s: Partial<BlockStyle>) => void;
  t: T;
}) {
  const s = block.style;
  const n = block.columns.length;
  const widths = block.columns.map((c) => c.width);
  const setCount = (count: number) => {
    const layout = ROW_LAYOUTS[count][0];
    const kept = block.columns.slice(0, count).map((c) => ({ ...c, blocks: [...c.blocks] }));
    // Blocks of removed columns move into the last column kept, so nothing is lost.
    for (const c of block.columns.slice(count)) kept[kept.length - 1].blocks.push(...c.blocks);
    while (kept.length < count) kept.push({ width: 0, blocks: [] });
    onBlock({ columns: kept.map((c, i) => ({ ...c, width: layout[i] })) } as Partial<Block>);
  };
  return (
    <>
      <p className="rounded-xl bg-paper px-3 py-2.5 text-xs leading-relaxed text-slate-600">{t.row.help}</p>
      <Field label={t.row.columns}>
        <Seg
          value={String(n) as "1" | "2" | "3" | "4"}
          onChange={(v) => setCount(Number(v))}
          options={(["1", "2", "3", "4"] as const).map((v) => ({ v, label: v }))}
        />
      </Field>
      {ROW_LAYOUTS[n].length > 1 && (
        <Field label={t.row.layout}>
          <div className="grid grid-cols-4 gap-1.5">
            {ROW_LAYOUTS[n].map((layout) => {
              const on = layout.every((w, i) => w === widths[i]);
              return (
                <button
                  key={layout.join("-")}
                  type="button"
                  title={layout.join(" / ")}
                  onClick={() => onBlock({ columns: block.columns.map((c, i) => ({ ...c, width: layout[i] })) } as Partial<Block>)}
                  className={`flex h-8 gap-0.5 rounded-lg p-1 ring-1 ${on ? "bg-brand-50 ring-brand-500" : "ring-slate-200 hover:ring-slate-300"}`}
                >
                  {layout.map((w, i) => (
                    <span key={i} style={{ flex: w }} className={`rounded-sm ${on ? "bg-brand-500" : "bg-slate-300"}`} />
                  ))}
                </button>
              );
            })}
          </div>
        </Field>
      )}
      <Slider label={t.row.gap} value={block.gap} min={0} max={60} onChange={(gap) => onBlock({ gap } as Partial<Block>)} />
      <Field label={t.row.valign}>
        <Seg
          value={block.valign}
          onChange={(valign: VAlign) => onBlock({ valign } as Partial<Block>)}
          options={[
            { v: "top", label: t.row.top },
            { v: "center", label: t.row.center },
            { v: "bottom", label: t.row.bottom },
          ]}
        />
      </Field>
      <ColorField label={t.bg} value={s.bg} onChange={(bg) => onStyle({ bg })} none={t.none} />
      <Slider label={t.padding} value={s.padding ?? 0} min={0} max={60} onChange={(padding) => onStyle({ padding })} />
      <Slider label={t.radius} value={s.radius ?? 0} min={0} max={40} onChange={(radius) => onStyle({ radius })} />
      <Slider label={t.border} value={s.borderWidth ?? 0} min={0} max={8} onChange={(borderWidth) => onStyle({ borderWidth })} />
      {(s.borderWidth ?? 0) > 0 && (
        <ColorField label={t.borderColor} value={s.borderColor ?? "#d1d5db"} onChange={(borderColor) => onStyle({ borderColor })} />
      )}
    </>
  );
}

function ImageControls({
  block,
  onBlock,
  onStyle,
  t,
}: {
  block: Extract<Block, { type: "image" }>;
  onBlock: (patch: Partial<Block>) => void;
  onStyle: (s: Partial<BlockStyle>) => void;
  t: T;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  return (
    <>
      <div>
        <button type="button" onClick={() => file.current?.click()} className="btn-secondary w-full px-3 py-2 text-sm">
          {block.src ? t.replace : t.upload}
        </button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              onBlock({ src: await resizeImage(f) } as Partial<Block>);
              setError(false);
            } catch {
              setError(true);
            }
          }}
        />
        {error && <p className="mt-1 text-xs text-seal-700">{t.imageError}</p>}
      </div>
      <Slider label={t.width} value={block.width} min={5} max={100} unit="%" onChange={(width) => onBlock({ width } as Partial<Block>)} />
      <Field label={t.align}>
        <Seg
          value={(block.style.align === "justify" ? "left" : block.style.align) ?? "left"}
          onChange={(align) => onStyle({ align })}
          options={(["left", "center", "right"] as Align[]).map((a) => ({ v: a, label: alignIcons[a], title: a }))}
        />
      </Field>
      <Slider label={t.radius} value={block.style.radius ?? 0} min={0} max={200} onChange={(radius) => onStyle({ radius })} />
    </>
  );
}
