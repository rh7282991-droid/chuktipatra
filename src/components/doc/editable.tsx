"use client";

import {
  createContext,
  forwardRef,
  useContext,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

export interface EditableHandle {
  focus: (atEnd?: boolean) => void;
}

/** One {{field}} as the designer shows it: the document's real value, or its name while it is empty. */
export interface FieldChip {
  label: string;
  value: string;
}

export interface FieldChips {
  chips: Record<string, FieldChip>;
  /** Tooltips: where the value comes from, and that an empty one stays off the paper. */
  hint: string;
  emptyHint: string;
}

/** Invoice and proposal designers: {{fields}} in the text appear as their real values. */
export const FieldChipsContext = createContext<FieldChips | null>(null);

const TOKEN = /\{\{\s*([a-z_]+)\s*\}\}/g;
/** Copied text keeps its fields when it is pasted back into the designer. */
const CLIP = "text/x-chuktipatra";

/** Builds the text with every known {{field}} as a chip that is deleted and moved over as one character. */
function render(node: HTMLElement, value: string, fields: FieldChips) {
  const out = document.createDocumentFragment();
  let at = 0;
  for (const m of value.matchAll(TOKEN)) {
    const chip = Object.hasOwn(fields.chips, m[1]) ? fields.chips[m[1]] : null;
    if (!chip) continue;
    if (m.index > at) out.append(value.slice(at, m.index));
    const el = document.createElement("span");
    const empty = !chip.value.trim();
    el.contentEditable = "false";
    el.dataset.field = m[0];
    if (empty) el.dataset.empty = "";
    el.className = "field-chip";
    el.title = `${chip.label}: ${empty ? fields.emptyHint : fields.hint}`;
    el.textContent = empty ? chip.label : chip.value;
    out.append(el);
    at = m.index + m[0].length;
  }
  if (at < value.length) out.append(value.slice(at));
  if (value.endsWith("\n")) {
    // A line break at the very end only gets its own line when something follows it.
    const filler = document.createElement("br");
    filler.dataset.field = "";
    out.append(filler);
  }
  node.replaceChildren(out);
}

/** The text as it is saved: chips go back to their {{field}}. */
function read(node: Node): string {
  let text = "";
  for (const n of node.childNodes) {
    // Text dropped in by the browser can arrive as one <div> per line.
    if (n instanceof HTMLDivElement) text += (n.previousSibling ? "\n" : "") + read(n).replace(/\n$/, "");
    else text += saved(n);
  }
  return text;
}

function saved(n: Node): string {
  if (n.nodeType === Node.TEXT_NODE) return n.nodeValue ?? "";
  if (n instanceof HTMLElement) return n.dataset.field ?? (n.tagName === "BR" ? "\n" : read(n));
  return "";
}

/** A field typed or pasted as text that should become a chip. */
function hasLooseField(node: HTMLElement, fields: FieldChips) {
  return [...node.childNodes].some(
    (n) => n.nodeType === Node.TEXT_NODE && [...(n.nodeValue ?? "").matchAll(TOKEN)].some((m) => Object.hasOwn(fields.chips, m[1])),
  );
}

/** Where the caret is, counted in saved text. */
function caretOffset(node: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel?.rangeCount || !node.contains(sel.focusNode)) return null;
  const range = document.createRange();
  range.selectNodeContents(node);
  range.setEnd(sel.focusNode!, sel.focusOffset);
  return read(range.cloneContents()).length;
}

function placeCaret(node: HTMLElement, offset: number) {
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  let left = offset;
  for (const n of node.childNodes) {
    const size = saved(n).length;
    if (left <= size) {
      if (n.nodeType === Node.TEXT_NODE) range.setStart(n, left);
      else if (left > 0) range.setStartAfter(n);
      else range.setStartBefore(n);
      range.collapse(true);
      break;
    }
    left -= size;
  }
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** Plain-text contentEditable that keeps the caret while typing. */
export const Editable = forwardRef<
  EditableHandle,
  {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    style?: CSSProperties;
    className?: string;
    onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
    singleLine?: boolean;
  }
>(function Editable({ value, onChange, placeholder, style, className = "", onKeyDown, singleLine }, ref) {
  const el = useRef<HTMLDivElement>(null);
  const fields = useContext(FieldChipsContext);

  // Only write to the DOM when the value changed from outside (undo, load).
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    if (fields) {
      const now = read(node);
      if (now !== value && now.replace(/\n$/, "") !== value) render(node, value, fields);
    } else if (node.innerText.replace(/\n$/, "") !== value) node.innerText = value;
  }, [value, fields]);

  useImperativeHandle(ref, () => ({
    focus(atEnd = true) {
      const node = el.current;
      if (!node) return;
      node.focus();
      if (atEnd) {
        const range = document.createRange();
        range.selectNodeContents(node);
        range.collapse(false);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    },
  }));

  /** Deletes the chip next to the caret. The browser's own delete can take the line break beside it too. */
  const deleteChip = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!fields || e.ctrlKey || e.metaKey || e.altKey || !window.getSelection()?.isCollapsed) return false;
    if (e.key !== "Backspace" && e.key !== "Delete") return false;
    const node = e.currentTarget;
    const caret = caretOffset(node);
    if (caret === null) return false;
    const text = read(node);
    let at = 0;
    for (const n of node.childNodes) {
      const size = saved(n).length;
      const field = n instanceof HTMLElement && n.classList.contains("field-chip");
      if (field && caret === (e.key === "Backspace" ? at + size : at)) {
        e.preventDefault();
        const next = text.slice(0, at) + text.slice(at + size);
        render(node, next, fields);
        placeCaret(node, at);
        onChange(next);
        return true;
      }
      at += size;
    }
    return false;
  };

  /** Copy with the fields kept, for pasting inside the designer; other apps get the values. */
  const copy = (e: ClipboardEvent) => {
    const sel = window.getSelection();
    if (!fields || !sel?.rangeCount || sel.isCollapsed) return false;
    const part = sel.getRangeAt(0).cloneContents();
    if (!part.querySelector("[data-field]")) return false;
    e.preventDefault();
    e.clipboardData.setData(CLIP, read(part));
    e.clipboardData.setData("text/plain", part.textContent ?? "");
    return true;
  };

  return (
    <div
      ref={el}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={!singleLine}
      data-placeholder={placeholder}
      spellCheck
      style={style}
      className={`min-h-[1.2em] break-words whitespace-pre-wrap outline-none ${className}`}
      onInput={(e) => {
        const node = e.currentTarget;
        let text = fields ? read(node) : node.innerText;
        if (text === "\n") {
          text = "";
          node.innerHTML = "";
        }
        if (fields && hasLooseField(node, fields)) {
          const caret = caretOffset(node);
          render(node, text, fields);
          if (caret !== null) placeCaret(node, caret);
        }
        onChange(singleLine ? text.replace(/\n/g, " ") : text);
      }}
      onCopy={copy}
      onCut={(e) => {
        if (copy(e)) document.execCommand("delete");
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = (fields && e.clipboardData.getData(CLIP)) || e.clipboardData.getData("text/plain");
        // Line by line: inserting it all at once wraps the lines in <div>s and adds empty lines.
        (singleLine ? [text.replace(/\s*\n\s*/g, " ")] : text.split(/\r?\n/)).forEach((line, i) => {
          if (i) document.execCommand("insertLineBreak");
          if (line) document.execCommand("insertText", false, line);
        });
      }}
      onKeyDown={(e) => {
        if (deleteChip(e)) return;
        if (singleLine && e.key === "Enter" && !onKeyDown) e.preventDefault();
        onKeyDown?.(e);
      }}
    />
  );
});
