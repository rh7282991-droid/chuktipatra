"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";

export interface EditableHandle {
  focus: (atEnd?: boolean) => void;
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

  // Only write to the DOM when the value changed from outside (undo, load).
  useLayoutEffect(() => {
    const node = el.current;
    if (node && node.innerText.replace(/\n$/, "") !== value) node.innerText = value;
  }, [value]);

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
        let text = e.currentTarget.innerText;
        if (text === "\n") {
          text = "";
          e.currentTarget.innerHTML = "";
        }
        onChange(singleLine ? text.replace(/\n/g, " ") : text);
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, singleLine ? text.replace(/\s*\n\s*/g, " ") : text);
      }}
      onKeyDown={(e) => {
        if (singleLine && e.key === "Enter" && !onKeyDown) e.preventDefault();
        onKeyDown?.(e);
      }}
    />
  );
});
