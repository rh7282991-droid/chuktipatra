"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * Settings tabs. Every panel stays mounted, so typing in one tab isn't lost
 * by looking at another. The open tab is kept in the address.
 */
export function SettingsTabs({ initial, tabs, label }: { initial: string; label: string; tabs: { key: string; label: string; panel: ReactNode }[] }) {
  const [open, setOpen] = useState(initial);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function show(key: string) {
    setOpen(key);
    window.history.replaceState(null, "", `/settings?tab=${key}`);
  }
  function onKey(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = tabs.findIndex((x) => x.key === open);
    const next = tabs[(i + step + tabs.length) % tabs.length].key;
    show(next);
    refs.current[next]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onKey} className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line">
        {tabs.map((x) => (
          <button
            key={x.key}
            ref={(el) => {
              refs.current[x.key] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${x.key}`}
            aria-controls={`panel-${x.key}`}
            aria-selected={open === x.key}
            tabIndex={open === x.key ? 0 : -1}
            onClick={() => show(x.key)}
            className={`border-b-2 px-0.5 pb-3 text-[15px] whitespace-nowrap transition-colors ${
              open === x.key ? "border-brand-700 font-semibold text-ink" : "border-transparent font-medium text-slate-500 hover:text-ink"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>
      {tabs.map((x) => (
        <div key={x.key} role="tabpanel" id={`panel-${x.key}`} aria-labelledby={`tab-${x.key}`} hidden={open !== x.key}>
          {x.panel}
        </div>
      ))}
    </>
  );
}
