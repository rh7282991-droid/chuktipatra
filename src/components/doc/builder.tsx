"use client";

/* eslint-disable @next/next/no-img-element -- data URL images */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { saveDoc } from "@/app/actions/contracts";
import { saveInvoiceDoc } from "@/app/actions/invoices";
import { saveProposalDoc } from "@/app/actions/proposals";
import { saveAsTemplate } from "@/app/actions/templates";
import { ArtView, bleedCss, BlockView, blockCss, cellCss, colCss, rowCss, ColumnsView, DividerView, ImageView, ItemsView, ListTick, pageCss, SignaturesView, type SignatureNames } from "@/components/doc/doc-view";
import { Editable, FieldChipsContext, type EditableHandle, type FieldChips } from "@/components/doc/editable";
import { BlockInspector, PageInspector } from "@/components/doc/inspector";
import { BackLink } from "@/components/crm-ui";
import { IconPen, IconTrash } from "@/components/icons";
import { INVOICE_FIELDS } from "@/lib/doc/invoice-fields";
import { PROPOSAL_FIELDS } from "@/lib/doc/proposal-fields";
import { applyLook, docScript, NO_LOOK, type Look } from "@/lib/doc/restyle";
import {
  hasLiveData,
  newBlock,
  PAGE_WIDTH,
  uid,
  type Block,
  type BlockStyle,
  type BlockType,
  type Doc,
  type DocKind,
  type InvoiceData,
  type PageStyle,
  type RowBlock,
} from "@/lib/doc/model";
import { cloneBlock, findBlock, insertBlock, moveBlock, removeBlock, sameSlot, updateBlock, type Place, type Slot } from "@/lib/doc/tree";
import type { Dict, Lang } from "@/lib/i18n";

/** Blocks that must stay in the document: the client signs in one, the other holds the invoice lines. */
const locked = (b: Block) => b.type === "signatures" || b.type === "items";
import { resizeImage } from "@/lib/image-resize";

type T = Dict["builder"];
type SaveState = "saved" | "unsaved" | "saving" | "error";
type Drag = { kind: "new"; type: BlockType | "logo" } | { kind: "move"; id: string } | null;

const PALETTE: { type: BlockType | "logo"; icon: ReactNode }[] = [
  { type: "heading", icon: <span className="font-serif text-lg font-bold">H</span> },
  { type: "text", icon: <span className="text-base">¶</span> },
  { type: "list", icon: <span className="text-base">☰</span> },
  { type: "table", icon: <span className="text-base">▦</span> },
  { type: "row", icon: <span className="text-base">▤</span> },
  { type: "columns", icon: <span className="text-base">▥</span> },
  { type: "image", icon: <span className="text-base">🖼</span> },
  { type: "logo", icon: <span className="text-base">◆</span> },
  { type: "art", icon: <span className="text-base">◐</span> },
  { type: "divider", icon: <span className="text-base">—</span> },
  { type: "spacer", icon: <span className="text-base">↕</span> },
];

export function DocBuilder({
  id,
  title,
  initialDoc,
  logo,
  names,
  backHref,
  editHref,
  t,
  kind = "contract",
  data = null,
  lang = "bn",
}: {
  id: string;
  title: string;
  initialDoc: Doc;
  logo: string | null;
  names: SignatureNames;
  backHref: string;
  /** The form where the values in the text can be changed. */
  editHref?: string;
  t: T;
  kind?: DocKind;
  /** Invoices and proposals: the document's real values, shown in place of its {{fields}}. */
  data?: InvoiceData | null;
  lang?: Lang;
}) {
  const [doc, setDoc] = useState<Doc>(initialDoc);
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [save, setSave] = useState<SaveState>("saved");
  const [drop, setDrop] = useState<Place | null>(null);
  /** An empty column the user clicked: the palette adds blocks there. */
  const [slot, setSlot] = useState<Slot>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [templateDialog, setTemplateDialog] = useState<null | "save" | "finish">(null);
  const router = useRouter();
  const fields = useMemo<FieldChips | null>(() => {
    if (!data || !hasLiveData(kind)) return null;
    const list = kind === "proposal" ? PROPOSAL_FIELDS : INVOICE_FIELDS;
    return {
      chips: Object.fromEntries(list.map((f) => [f.key, { label: f[lang], value: data.fields[f.key] ?? "" }])),
      hint: t.fields.chip,
      emptyHint: t.fields.chipEmpty,
    };
  }, [data, kind, lang, t]);

  // ---------------------------------------------------------------- history
  const past = useRef<Doc[]>([]);
  const future = useRef<Doc[]>([]);
  const lastPush = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const [, force] = useState(0);

  const update = useCallback((fn: (d: Doc) => Doc, coalesce = "") => {
    setDoc((prev) => {
      const next = fn(prev);
      if (next === prev) return prev;
      const now = Date.now();
      const same = coalesce && lastPush.current.key === coalesce && now - lastPush.current.at < 1000;
      if (!same) {
        past.current = [...past.current.slice(-60), prev];
        future.current = [];
      }
      lastPush.current = { key: coalesce, at: now };
      return next;
    });
    force((n) => n + 1);
  }, []);

  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(doc);
    lastPush.current = { key: "", at: 0 };
    setDoc(prev);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(doc);
    lastPush.current = { key: "", at: 0 };
    setDoc(next);
  };

  // ---------------------------------------------------------------- autosave
  const savedJson = useRef(JSON.stringify(initialDoc));
  const version = useRef(0);
  const inFlight = useRef(0);
  useEffect(() => {
    const json = JSON.stringify(doc);
    const v = ++version.current;
    // Nothing new to store (first load, StrictMode re-run, undo back to the saved state).
    if (json === savedJson.current && !inFlight.current) {
      setSave("saved");
      return;
    }
    setSave("unsaved");
    const timer = setTimeout(async function run() {
      if (v !== version.current) return;
      setSave("saving");
      inFlight.current++;
      try {
        const res =
          kind === "invoice" ? await saveInvoiceDoc(id, json) : kind === "proposal" ? await saveProposalDoc(id, json) : await saveDoc(id, json);
        if (res.ok) savedJson.current = json;
        if (v !== version.current) return;
        if (res.ok) setSave("saved");
        else {
          setSave("error");
          setTimeout(run, 4000);
        }
      } catch {
        if (v === version.current) {
          setSave("error");
          setTimeout(run, 4000);
        }
      } finally {
        inFlight.current--;
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [doc, id, kind]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save !== "saved") e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  // ---------------------------------------------------------------- block ops
  // Blocks can live on the page or inside a row's columns: every operation goes through the tree helpers.
  const withBlocks = (fn: (blocks: Block[]) => Block[]) => (d: Doc) => {
    const blocks = fn(d.blocks);
    return blocks === d.blocks ? d : { ...d, blocks };
  };
  const patchBlock = (bid: string, patch: Partial<Block>, coalesce = "") =>
    update(withBlocks((bs) => updateBlock(bs, bid, (b) => ({ ...b, ...patch }) as Block)), coalesce);
  const patchStyle = (bid: string, s: Partial<BlockStyle>) =>
    update(
      withBlocks((bs) => updateBlock(bs, bid, (b) => ({ ...b, style: { ...b.style, ...s } }) as Block)),
      `style-${bid}-${Object.keys(s).join()}`,
    );
  const patchPage = (p: Partial<PageStyle>) => update((d) => ({ ...d, page: { ...d.page, ...p } }), `page-${Object.keys(p).join()}`);

  // Trying colours one after another always starts from the document as it was before the first try.
  const tried = useRef<{ base: Doc; shown: Doc; look: Look } | null>(null);
  const look = tried.current?.shown === doc ? tried.current.look : NO_LOOK;
  const restyle = (next: Look) => {
    const base = tried.current?.shown === doc ? tried.current.base : doc;
    const shown = applyLook(base, next);
    tried.current = { base, shown, look: next };
    update(() => shown, "look");
  };

  const select = (bid: string | null) => {
    setSelected(bid);
    setSlot(null);
  };

  const insert = (type: BlockType | "logo", place?: Place) => {
    if (type === "logo" && !logo) {
      window.alert(t.noLogo);
      return;
    }
    const block = type === "logo" ? { ...(newBlock("image", logo!) as Extract<Block, { type: "image" }>), width: 22 } : newBlock(type);
    update(
      withBlocks((bs) => {
        let at: Place;
        if (place) at = place;
        else if (slot) at = { slot, index: Infinity };
        else {
          // After the selected block, in the same column; after a selected row on the page.
          const f = selected ? findBlock(bs, selected) : null;
          at = f ? { slot: f.place.slot, index: f.place.index + 1 } : { slot: null, index: bs.length };
        }
        // A row (or anything a column cannot hold) goes on the page, right after that row.
        const rowIndex = at.slot ? bs.findIndex((b) => b.id === at.slot!.row) : -1;
        return insertBlock(bs, at, block) ?? insertBlock(bs, { slot: null, index: rowIndex + 1 }, block) ?? bs;
      }),
    );
    select(block.id);
    if (block.type === "heading" || block.type === "text") setFocusKey(block.id);
    if (block.type === "list") setFocusKey(`${block.id}:0`);
    if (block.type === "table") setFocusKey(`${block.id}:0:0`);
  };

  const move = (bid: string, to: Place) => update(withBlocks((bs) => moveBlock(bs, bid, to)));

  const remove = (bid: string) => {
    update(
      withBlocks((bs) => {
        const f = findBlock(bs, bid);
        return f && !locked(f.block) ? removeBlock(bs, bid) : bs;
      }),
    );
    select(null);
  };

  const duplicate = (bid: string) => {
    const f = findBlock(doc.blocks, bid);
    if (!f || locked(f.block)) return;
    const copy = cloneBlock(f.block);
    update(withBlocks((bs) => insertBlock(bs, { slot: f.place.slot, index: f.place.index + 1 }, copy) ?? bs));
    select(copy.id);
  };

  // Delete / Escape shortcuts when not typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("[contenteditable],input,textarea,select");
      if (typing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === "Escape") select(null);
      else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        remove(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---------------------------------------------------------------- drag & drop
  const drag = useRef<Drag>(null);
  const blockEls = useRef(new Map<string, HTMLElement>());

  /** Drop position among these blocks for the pointer's height. */
  const indexIn = (list: Block[], y: number) => {
    for (let i = 0; i < list.length; i++) {
      const el = blockEls.current.get(list[i].id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y < r.top + r.height / 2) return i;
    }
    return list.length;
  };
  /** Columns take only simple blocks: not rows, signatures or the items block. */
  const dragFitsColumn = () => {
    const d = drag.current;
    if (!d) return false;
    if (d.kind === "new") return d.type !== "row";
    const f = findBlock(doc.blocks, d.id);
    return Boolean(f && f.block.type !== "row" && !locked(f.block));
  };
  const setDropIf = (p: Place) => {
    if (!drop || drop.index !== p.index || !sameSlot(drop.slot, p.slot)) setDrop(p);
  };

  const onDragOver = (e: DragEvent) => {
    if (!drag.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = drag.current.kind === "new" ? "copy" : "move";
    setDropIf({ slot: null, index: indexIn(doc.blocks, e.clientY) });
  };
  const onColumnDragOver = (e: DragEvent, s: NonNullable<Slot>, list: Block[]) => {
    if (!drag.current || !dragFitsColumn()) return; // falls through to the page
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = drag.current.kind === "new" ? "copy" : "move";
    setDropIf({ slot: s, index: indexIn(list, e.clientY) });
  };
  const finishDrop = (e: DragEvent, place: Place) => {
    e.preventDefault();
    e.stopPropagation();
    const d = drag.current;
    drag.current = null;
    setDrop(null);
    if (!d) return;
    if (d.kind === "new") insert(d.type, place);
    else move(d.id, place);
  };
  const onDrop = (e: DragEvent) => finishDrop(e, drop && !drop.slot ? drop : { slot: null, index: indexIn(doc.blocks, e.clientY) });
  const onColumnDrop = (e: DragEvent, s: NonNullable<Slot>, list: Block[]) => {
    if (!dragFitsColumn()) return;
    finishDrop(e, drop && sameSlot(drop.slot, s) ? drop : { slot: s, index: indexIn(list, e.clientY) });
  };
  const endDrag = () => {
    drag.current = null;
    setDrop(null);
  };
  const lineAt = (s: Slot, i: number) => Boolean(drop && drop.index === i && sameSlot(drop.slot, s));

  // ---------------------------------------------------------------- fit to width
  const stage = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setZoom(Math.min(1, (el.clientWidth - 24) / PAGE_WIDTH)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const found = selected ? findBlock(doc.blocks, selected) : null;
  const sel = found?.block ?? null;

  /** One block on the canvas, with its frame (select, move, duplicate, delete, drag). */
  const frame = (b: Block, at: Slot, i: number): ReactNode =>
    preview ? (
      <div key={b.id} style={{ marginBottom: at ? 0 : 12 }}>
        <BlockView block={b} names={names} data={data} />
      </div>
    ) : (
      <BlockFrame
        key={b.id}
        block={b}
        selected={selected === b.id}
        t={t}
        refCb={(el) => (el ? blockEls.current.set(b.id, el) : blockEls.current.delete(b.id))}
        onSelect={() => select(b.id)}
        onUp={() => move(b.id, { slot: at, index: Math.max(0, i - 1) })}
        onDown={() => move(b.id, { slot: at, index: i + 2 })}
        onDuplicate={() => duplicate(b.id)}
        onDelete={() => remove(b.id)}
        onDragStart={(e) => {
          e.stopPropagation();
          drag.current = { kind: "move", id: b.id };
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", b.id);
          const el = blockEls.current.get(b.id);
          if (el) e.dataTransfer.setDragImage(el, 20, 20);
        }}
        onDragEnd={endDrag}
      >
        {b.type === "row" ? (
          rowCanvas(b)
        ) : (
          <EditBlock
            block={b}
            names={names}
            data={data}
            t={t}
            focusKey={focusKey}
            clearFocus={() => setFocusKey(null)}
            setFocusKey={setFocusKey}
            patch={(p, key) => patchBlock(b.id, p, key)}
          />
        )}
      </BlockFrame>
    );

  /** A row in the designer: its columns are drop zones holding their own blocks. */
  const rowCanvas = (row: RowBlock): ReactNode => (
    <div style={{ ...blockCss(row.style), ...rowCss(row) }}>
      {row.columns.map((c, ci) => {
        const s = { row: row.id, col: ci };
        const active = sameSlot(slot, s);
        return (
          <div
            key={ci}
            style={{ ...colCss(c), gap: 0 }}
            onDragOver={(e) => onColumnDragOver(e, s, c.blocks)}
            onDrop={(e) => onColumnDrop(e, s, c.blocks)}
            className={`min-h-14 rounded-md outline-offset-2 ${
              active ? "outline-2 outline-brand-500" : "outline-1 outline-dashed outline-slate-300/80"
            }`}
          >
            {c.blocks.map((x, j) => (
              <Fragment key={x.id}>
                {lineAt(s, j) && <DropLine />}
                {frame(x, s, j)}
              </Fragment>
            ))}
            {lineAt(s, c.blocks.length) && <DropLine />}
            {!c.blocks.length && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelected(row.id);
                  setSlot(s);
                }}
                className={`grid min-h-14 w-full place-items-center rounded-md px-2 py-3 text-center text-xs ${
                  active ? "bg-brand-50 text-brand-800" : "text-slate-400 hover:bg-slate-50"
                }`}
                style={{ fontFamily: "sans-serif", lineHeight: 1.4 }}
              >
                {active ? t.row.active : `+ ${t.row.drop}`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
  const saveLabel = { saved: t.saved, unsaved: t.unsaved, saving: t.saving, error: t.saveError }[save];

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-slate-100">
      {/* Toolbar */}
      <div className="sticky top-16 z-30 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:px-5">
        <BackLink href={backHref} iconOnly>
          {t.back}
        </BackLink>
        <p className="min-w-0 flex-1 truncate font-display font-bold">{title}</p>
        <span
          className={`hidden items-center gap-1.5 text-xs font-semibold sm:flex ${
            save === "error" ? "text-seal-700" : save === "saved" ? "text-brand-700" : "text-slate-500"
          }`}
        >
          <span className={`size-2 rounded-full ${save === "saved" ? "bg-brand-600" : save === "error" ? "bg-seal-500" : "animate-pulse bg-amber-500"}`} />
          {saveLabel}
        </span>
        <div className="flex gap-1">
          <button type="button" onClick={undo} disabled={!past.current.length} title={t.undo} aria-label={t.undo} className="btn-ghost px-2.5 py-1.5 disabled:opacity-30">
            ↶
          </button>
          <button type="button" onClick={redo} disabled={!future.current.length} title={t.redo} aria-label={t.redo} className="btn-ghost px-2.5 py-1.5 disabled:opacity-30">
            ↷
          </button>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {([false, true] as const).map((p) => (
            <button
              key={String(p)}
              type="button"
              onClick={() => {
                setPreview(p);
                select(null);
              }}
              className={`rounded-lg px-3 py-1 text-sm font-semibold ${preview === p ? "bg-white text-brand-800 shadow-sm" : "text-slate-600"}`}
            >
              {p ? t.preview : t.edit}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTemplateDialog("save")}
          title={t.saveTemplate.button}
          aria-label={t.saveTemplate.button}
          className="btn-secondary px-3 py-1.5 text-sm"
        >
          <span aria-hidden="true">☆</span>
          <span className="hidden sm:inline">{t.saveTemplate.button}</span>
        </button>
        <button type="button" onClick={() => setTemplateDialog("finish")} className="btn-primary px-4 py-1.5 text-sm">
          {t.done}
        </button>
      </div>

      {templateDialog && (
        <TemplateDialog
          mode={templateDialog}
          kind={kind}
          defaultName={title}
          doc={doc}
          saveState={save}
          t={t.saveTemplate}
          onClose={() => setTemplateDialog(null)}
          onFinish={() => router.push(backHref)}
        />
      )}

      <div className={`grid flex-1 grid-cols-[minmax(0,1fr)] gap-0 ${preview ? "" : "lg:grid-cols-[12rem_minmax(0,1fr)_18rem]"}`}>
        {/* Palette */}
        {!preview && (
          <aside className="border-b border-slate-200 bg-white p-3 lg:sticky lg:top-[7.25rem] lg:h-[calc(100vh-7.25rem)] lg:overflow-y-auto lg:border-r lg:border-b-0">
            <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">{t.palette}</p>
            <p className="mb-3 text-[11px] text-slate-400">{t.paletteHint}</p>
            <div className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-1 lg:overflow-visible">
              {PALETTE.map((p) => (
                <button
                  key={p.type}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    drag.current = { kind: "new", type: p.type };
                    e.dataTransfer.effectAllowed = "copy";
                    e.dataTransfer.setData("text/plain", p.type);
                  }}
                  onDragEnd={endDrag}
                  onClick={() => insert(p.type)}
                  className="flex shrink-0 cursor-grab items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 active:cursor-grabbing"
                >
                  <span className="grid size-7 place-items-center rounded-lg bg-slate-100 text-slate-600">{p.icon}</span>
                  {t.blocks[p.type]}
                </button>
              ))}
            </div>
            {fields && <FieldsPanel t={t} kind={kind} fields={fields} editHref={editHref} />}
          </aside>
        )}

        {/* Canvas */}
        <div
          ref={stage}
          className="min-w-0 overflow-x-hidden px-3 py-6 sm:py-8"
          onClick={() => select(null)}
        >
          <div style={{ width: PAGE_WIDTH, zoom }} className="mx-auto">
            <div
              onDragOver={preview ? undefined : onDragOver}
              onDrop={preview ? undefined : onDrop}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(null);
              }}
              style={{ ...pageCss(doc.page), minHeight: 1123 }}
              className="flex flex-col shadow-[0_12px_40px_-12px_rgb(15_23_42/0.35)] ring-1 ring-slate-200"
            >
              {doc.blocks.length === 1 && !preview && (
                <div className="mb-6 grid place-items-center rounded-2xl border-2 border-dashed border-slate-300 py-16 text-center text-sm text-slate-500" style={{ fontFamily: "inherit" }}>
                  {t.emptyCanvas}
                </div>
              )}
              <FieldChipsContext value={fields}>
                {doc.blocks.map((b, i) => (
                  <div key={b.id} style={bleedCss(b, doc.page, i === 0)}>
                    {lineAt(null, i) && <DropLine />}
                    {frame(b, null, i)}
                  </div>
                ))}
              </FieldChipsContext>
              {lineAt(null, doc.blocks.length) && <DropLine />}
            </div>
          </div>
        </div>

        {/* Inspector */}
        {!preview && (
          <aside
            className="border-t border-slate-200 bg-white p-4 lg:sticky lg:top-[7.25rem] lg:h-[calc(100vh-7.25rem)] lg:overflow-y-auto lg:border-t-0 lg:border-l"
            onClick={(e) => e.stopPropagation()}
          >
            {sel ? (
              <>
                <BlockInspector
                  key={sel.id}
                  block={sel}
                  page={doc.page}
                  nested={Boolean(found?.place.slot)}
                  t={t}
                  onStyle={(s) => patchStyle(sel.id, s)}
                  onBlock={(p) => patchBlock(sel.id, p, `block-${sel.id}-${Object.keys(p).join()}`)}
                />
                {!locked(sel) && (
                  <button type="button" onClick={() => remove(sel.id)} className="btn-danger mt-6 w-full py-2 text-sm">
                    <IconTrash size={15} />
                    {t.delete}
                  </button>
                )}
              </>
            ) : (
              <PageInspector page={doc.page} onChange={patchPage} t={t} look={look} onLook={restyle} script={docScript(doc)} lang={lang} />
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

/** The document's own values. Click one to put it where the caret is (or copy it when no text is being edited). */
function FieldsPanel({ t, kind, fields, editHref }: { t: T; kind: DocKind; fields: FieldChips; editHref?: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const use = async (key: string) => {
    const token = `{{${key}}}`;
    if ((document.activeElement as HTMLElement | null)?.isContentEditable) {
      document.execCommand("insertText", false, token);
      return;
    }
    try {
      await navigator.clipboard.writeText(token);
    } catch {
      return; // clipboard blocked
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
  };
  return (
    <div className="mt-4 border-t border-slate-100 pt-3 lg:mt-5 lg:pt-4">
      <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">{kind === "proposal" ? t.fields.titleProposal : t.fields.title}</p>
      <p className="mt-1 text-[11px] leading-snug text-slate-500">{t.fields.hint}</p>
      {editHref && (
        <Link href={editHref} className="btn-secondary mt-2 w-full px-3 py-1.5 text-xs">
          <IconPen size={13} />
          {t.fields.edit}
        </Link>
      )}
      <p className="mt-3 mb-1 text-[11px] leading-snug text-slate-500">{t.fields.insertHint}</p>
      <ul className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3 lg:max-h-none lg:grid-cols-1 lg:overflow-visible">
        {Object.entries(fields.chips).map(([key, f]) => (
          <li key={key} className="min-w-0">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()} // keeps the caret in the text
              onClick={() => use(key)}
              title={t.fields.insert}
              className="w-full rounded-lg px-2 py-1 text-left transition hover:bg-brand-50"
            >
              <span className="block text-[11px] text-slate-500">{f.label}</span>
              {copied === key ? (
                <span className="block text-xs font-semibold text-brand-700">✓ {t.fields.copied}</span>
              ) : (
                <span className={`block truncate text-xs font-semibold ${f.value.trim() ? "text-slate-800" : "text-slate-400"}`}>
                  {f.value.trim() || t.fields.empty}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Save as template" — from the toolbar, or offered when the user presses Done. */
function TemplateDialog({
  mode,
  kind,
  defaultName,
  doc,
  saveState,
  t,
  onClose,
  onFinish,
}: {
  mode: "save" | "finish";
  kind: DocKind;
  defaultName: string;
  doc: Doc;
  saveState: SaveState;
  t: T["saveTemplate"];
  onClose: () => void;
  onFinish: () => void;
}) {
  const [name, setName] = useState(defaultName.slice(0, 80));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const finishing = mode === "finish";
  // Leaving the designer before autosave lands would lose the last edits.
  const waiting = finishing && (saveState === "saving" || saveState === "unsaved");
  const waitText = kind === "invoice" ? t.waitSaveInvoice : kind === "proposal" ? t.waitSaveProposal : t.waitSave;

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    input.current?.select();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = async (replace = false) => {
    if (!name.trim()) {
      setError(t.nameRequired);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await saveAsTemplate(name, JSON.stringify(doc), replace, kind);
      if (res.exists) {
        setExists(true);
        return;
      }
      if (!res.ok) {
        setError(res.error ?? null);
        return;
      }
      setExists(false);
      setDone(true);
      if (finishing) onFinish();
      else setTimeout(onClose, 1200);
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="tpl-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!waiting) submit(exists);
        }}
        className="card w-full max-w-md space-y-4 p-6"
      >
        <div>
          <h2 id="tpl-title" className="font-display text-xl font-bold">{t.title}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {kind === "invoice"
              ? finishing ? t.finishIntroInvoice : t.introInvoice
              : kind === "proposal"
                ? finishing ? t.finishIntroProposal : t.introProposal
                : finishing ? t.finishIntro : t.intro}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="tpl-name">{t.name}</label>
          <input
            ref={input}
            id="tpl-name"
            className="input"
            maxLength={80}
            value={name}
            placeholder={t.namePlaceholder}
            onChange={(e) => {
              setName(e.target.value);
              setExists(false);
              setError(null);
            }}
          />
        </div>
        {exists && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">{t.exists}</p>
        )}
        {error && <p className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">{error}</p>}
        {done && <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">✓ {t.saved}</p>}
        {waiting && <p className="text-xs text-slate-500">{waitText}</p>}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          {finishing ? (
            <button type="button" disabled={busy || waiting} onClick={onFinish} className="btn-ghost px-4 py-2 text-sm">
              {t.skip}
            </button>
          ) : (
            <button type="button" onClick={onClose} className="btn-ghost px-4 py-2 text-sm">
              {t.cancel}
            </button>
          )}
          <button type="submit" disabled={busy || waiting || done} className="btn-primary px-4 py-2 text-sm">
            {busy ? t.saving : exists ? t.replace : finishing ? t.saveAndFinish : t.save}
          </button>
        </div>
      </form>
    </div>
  );
}

function DropLine() {
  return (
    <div className="relative h-0">
      <div className="absolute -top-2 inset-x-0 h-1 rounded-full bg-brand-500 shadow-[0_0_0_3px_rgb(0_106_78/0.15)]" />
    </div>
  );
}

function BlockFrame({
  block,
  selected,
  t,
  children,
  refCb,
  onSelect,
  onUp,
  onDown,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragEnd,
}: {
  block: Block;
  selected: boolean;
  t: T;
  children: ReactNode;
  refCb: (el: HTMLDivElement | null) => void;
  onSelect: () => void;
  onUp: () => void;
  onDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart: (e: DragEvent) => void;
  onDragEnd: () => void;
}) {
  const btn = "grid size-7 place-items-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-ink";
  return (
    <div
      ref={refCb}
      style={{ marginBottom: 12 }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`group/block relative rounded-sm outline-offset-[6px] ${
        selected ? "outline-2 outline-brand-500" : "hover:outline-1 hover:outline-dashed hover:outline-brand-300"
      }`}
    >
      {/* Drag handle */}
      <div
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        title={t.drag}
        aria-label={t.drag}
        className={`absolute top-0 -left-9 grid h-8 w-6 cursor-grab place-items-center rounded-md bg-white text-slate-400 shadow ring-1 ring-slate-200 transition hover:text-brand-700 active:cursor-grabbing ${
          selected ? "opacity-100" : "opacity-0 group-hover/block:opacity-100"
        }`}
        style={{ fontFamily: "sans-serif", fontSize: 14, lineHeight: 1 }}
      >
        ⠿
      </div>
      {selected && (
        <div
          className="absolute -top-11 right-0 z-10 flex items-center gap-0.5 rounded-lg bg-white p-0.5 shadow-lg ring-1 ring-slate-200"
          style={{ fontFamily: "sans-serif", fontSize: 14, lineHeight: 1, color: "#334155" }}
        >
          <span className="px-2 text-[11px] font-bold text-brand-700">{t.blocks[block.type]}</span>
          <button type="button" className={btn} title={t.moveUp} aria-label={t.moveUp} onClick={onUp}>↑</button>
          <button type="button" className={btn} title={t.moveDown} aria-label={t.moveDown} onClick={onDown}>↓</button>
          {!locked(block) && (
            <>
              <button type="button" className={btn} title={t.duplicate} aria-label={t.duplicate} onClick={onDuplicate}>⧉</button>
              <button type="button" className={`${btn} hover:!bg-seal-50 hover:!text-seal-600`} title={t.delete} aria-label={t.delete} onClick={onDelete}>
                <IconTrash size={14} />
              </button>
            </>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

function EditBlock({
  block,
  names,
  data,
  t,
  focusKey,
  clearFocus,
  setFocusKey,
  patch,
}: {
  block: Block;
  names: SignatureNames;
  data: InvoiceData | null;
  t: T;
  focusKey: string | null;
  clearFocus: () => void;
  setFocusKey: (k: string) => void;
  patch: (p: Partial<Block>, coalesce?: string) => void;
}) {
  const refs = useRef(new Map<string, EditableHandle>());
  useEffect(() => {
    if (!focusKey || !focusKey.startsWith(block.id)) return;
    const h = refs.current.get(focusKey);
    if (h) {
      h.focus();
      clearFocus();
    }
  });
  const reg = (key: string) => (h: EditableHandle | null) => {
    if (h) refs.current.set(key, h);
    else refs.current.delete(key);
  };
  const css = blockCss(block.style);

  switch (block.type) {
    case "heading":
    case "text":
      return (
        <Editable
          ref={reg(block.id)}
          value={block.text}
          onChange={(text) => patch({ text }, `text-${block.id}`)}
          placeholder={block.type === "heading" ? t.phHeading : t.phText}
          style={css}
        />
      );

    case "list": {
      const items = block.items;
      const setItems = (next: string[], key = `items-${block.id}`) => patch({ items: next } as Partial<Block>, key);
      return (
        <div style={css}>
          <ol className={block.look === "check" ? "space-y-2.5" : "space-y-1"}>
            {items.map((it, i) => (
              <li key={i} className="flex gap-2.5">
                {block.look === "check" ? (
                  <ListTick block={block} i={i} />
                ) : (
                  <span className="shrink-0 select-none tabular-nums" style={{ minWidth: block.ordered ? "1.4em" : "0.8em" }}>
                    {block.ordered ? `${i + 1}.` : "•"}
                  </span>
                )}
                <Editable
                  ref={reg(`${block.id}:${i}`)}
                  className="flex-1"
                  value={it}
                  singleLine
                  placeholder={t.phItem}
                  onChange={(v) => setItems(items.map((x, j) => (j === i ? v : x)))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const next = [...items];
                      next.splice(i + 1, 0, "");
                      setItems(next, "");
                      setFocusKey(`${block.id}:${i + 1}`);
                    } else if (e.key === "Backspace" && !it && items.length > 1) {
                      e.preventDefault();
                      setItems(items.filter((_, j) => j !== i), "");
                      setFocusKey(`${block.id}:${Math.max(0, i - 1)}`);
                    }
                  }}
                />
              </li>
            ))}
          </ol>
        </div>
      );
    }

    case "table": {
      const rows = block.rows;
      const { padding: _p, borderWidth: _b, ...rest } = block.style;
      const setRows = (next: [string, string][], key = `rows-${block.id}`) => patch({ rows: next } as Partial<Block>, key);
      return (
        <div>
          <table style={{ ...blockCss(rest), borderCollapse: "collapse", width: "100%" }}>
            <tbody>
              {rows.map(([k, v], i) => (
                <tr key={i} className="group/row">
                  {[k, v].map((val, c) => (
                    <td key={c} style={{ ...cellCss(block, c === 0, i === rows.length - 1), fontWeight: c === 0 ? 700 : undefined }}>
                      <Editable
                        ref={reg(`${block.id}:${i}:${c}`)}
                        value={val}
                        placeholder={c === 0 ? t.phKey : t.phValue}
                        onChange={(nv) =>
                          setRows(rows.map((r, j) => (j === i ? ((c === 0 ? [nv, r[1]] : [r[0], nv]) as [string, string]) : r)))
                        }
                      />
                    </td>
                  ))}
                  <td className="w-0 p-0 align-middle">
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRows(rows.filter((_, j) => j !== i), "")}
                        className="ml-1 grid size-6 place-items-center rounded text-slate-300 opacity-0 transition group-hover/row:opacity-100 hover:text-seal-600"
                        style={{ fontFamily: "sans-serif", fontSize: 14 }}
                        aria-label={t.delete}
                      >
                        ×
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => {
              setRows([...rows, ["", ""]], "");
              setFocusKey(`${block.id}:${rows.length}:0`);
            }}
            className="mt-1.5 rounded-md px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
            style={{ fontFamily: "sans-serif" }}
          >
            {t.addRow}
          </button>
        </div>
      );
    }

    case "image":
      return block.src ? <ImageView block={block} /> : <ImageDrop t={t} onImage={(src) => patch({ src } as Partial<Block>)} />;

    case "divider":
      return <DividerView block={block} />;

    case "art":
      return <ArtView block={block} />;

    case "spacer":
      return (
        <div
          style={{ height: block.height }}
          className="grid place-items-center rounded bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,rgb(148_163_184/0.12)_6px,rgb(148_163_184/0.12)_12px)] text-[11px] text-slate-400"
        >
          {block.height}px
        </div>
      );

    case "signatures":
      return <SignaturesView block={block} names={names} />;

    case "items":
      return <ItemsView block={block} data={data} />;

    case "columns": {
      const setCell = (i: number, key: "label" | "text", v: string) =>
        patch({ cells: block.cells.map((c, j) => (j === i ? { ...c, [key]: v } : c)) } as Partial<Block>, `cell-${block.id}-${i}-${key}`);
      return (
        <ColumnsView
          block={block}
          data={data}
          edit={{
            label: (i) => (
              <Editable ref={reg(`${block.id}:${i}:l`)} value={block.cells[i].label} onChange={(v) => setCell(i, "label", v)} placeholder="Label" />
            ),
            text: (i) => (
              <Editable ref={reg(`${block.id}:${i}:t`)} value={block.cells[i].text} onChange={(v) => setCell(i, "text", v)} placeholder={t.phText} />
            ),
          }}
        />
      );
    }
  }
}

function ImageDrop({ t, onImage }: { t: T; onImage: (src: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  return (
    <div
      className="grid place-items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 py-10 text-center"
      style={{ fontFamily: "sans-serif", fontSize: 14 }}
    >
      <button type="button" onClick={() => input.current?.click()} className="btn-secondary px-4 py-2 text-sm">
        {t.upload}
      </button>
      {error && <p className="text-xs text-seal-700">{t.imageError}</p>}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            onImage(await resizeImage(f));
          } catch {
            setError(true);
          }
        }}
      />
    </div>
  );
}
