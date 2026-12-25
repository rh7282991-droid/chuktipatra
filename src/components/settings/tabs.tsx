"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface SettingsTab {
  key: string;
  label: string;
  /** A small picture of what is inside: the logo, the person, the app. */
  face: ReactNode;
  /** How it stands now. Phones only have room for the picture and the label. */
  value: string;
  note: string;
  panel: ReactNode;
}

/**
 * The parts of the settings, each showing what is saved in it. Every
 * panel stays mounted, so typing in one isn't lost by looking at another. The
 * open one is kept in the address.
 */
export function SettingsTabs({ initial, tabs, label }: { initial: string; label: string; tabs: SettingsTab[] }) {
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
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKey}
        className="grid auto-cols-fr grid-flow-col gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-paper"
      >
        {tabs.map((x) => {
          const on = open === x.key;
          return (
            <button
              key={x.key}
              ref={(el) => {
                refs.current[x.key] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${x.key}`}
              aria-controls={`panel-${x.key}`}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => show(x.key)}
              className={`flex min-w-0 flex-col items-center gap-2 px-2 py-4 text-center transition-colors focus-visible:-outline-offset-4 sm:flex-row sm:gap-4 sm:px-6 sm:py-5 sm:text-left ${
                on ? "bg-brand-800 text-white focus-visible:outline-white" : "bg-white text-ink hover:bg-brand-50/60"
              }`}
            >
              <span
                aria-hidden
                className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-sm font-bold text-brand-800 ring-1 ring-line sm:size-12"
              >
                {x.face}
              </span>
              <span className="max-w-full min-w-0">
                <span className={`block text-[13px] font-medium ${on ? "text-brand-100 max-sm:text-white" : "text-slate-600"}`}>{x.label}</span>
                <span className="mt-1 hidden truncate font-display text-base leading-snug font-bold sm:block">{x.value}</span>
                <span className={`mt-0.5 hidden truncate text-[13px] sm:block ${on ? "text-brand-100" : "text-slate-500"}`}>{x.note}</span>
              </span>
            </button>
          );
        })}
      </div>
      {tabs.map((x) => (
        <div key={x.key} role="tabpanel" id={`panel-${x.key}`} aria-labelledby={`tab-${x.key}`} hidden={open !== x.key}>
          {x.panel}
        </div>
      ))}
    </>
  );
}
