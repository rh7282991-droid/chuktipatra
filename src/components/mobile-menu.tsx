"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { IconClose, IconMenu } from "@/components/icons";

/**
 * Small screens: a three-line button that slides the menu in from the right.
 * A native modal dialog, so Escape, the focus and the page behind are taken care of.
 */
export function MobileMenu({
  labels,
  heading,
  children,
  onDark = false,
  alert = false,
}: {
  labels: { menu: string; close: string };
  heading: ReactNode;
  children: ReactNode;
  /** The button sits on the green site header. */
  onDark?: boolean;
  /** Something in the menu needs attention: a red dot on the button. */
  alert?: boolean;
}) {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => dialog.current?.close(), []);

  useEffect(close, [path, close]);
  // The button is gone on wide screens: an open menu must not keep holding the page there.
  useEffect(() => {
    const onResize = () => {
      if (!button.current?.offsetWidth) close();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [close]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={labels.menu}
        aria-haspopup="dialog"
        className={`relative -mr-2 grid size-11 shrink-0 place-items-center rounded-lg transition-colors ${
          onDark ? "text-white hover:bg-white/10" : "text-ink hover:bg-paper-dark"
        }`}
      >
        <IconMenu size={24} />
        {alert && <span aria-hidden className="absolute top-2 right-2 size-2.5 rounded-full bg-seal-500 ring-2 ring-white" />}
      </button>

      <dialog
        ref={dialog}
        aria-label={labels.menu}
        // A tap beside the panel, or on any link in it, closes the menu.
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).closest("a")) close();
        }}
        className="m-0 ml-auto h-dvh max-h-none w-[19rem] max-w-[85vw] translate-x-full bg-white text-ink shadow-lift transition-[translate,display,overlay] transition-discrete duration-200 ease-out backdrop:bg-ink/40 open:translate-x-0 motion-reduce:transition-none starting:open:translate-x-full"
      >
        <div className="flex h-full flex-col px-3 pb-3">
          <div className="mb-3 flex h-14 shrink-0 items-center justify-between pl-2.5">
            {heading}
            <button
              type="button"
              onClick={close}
              aria-label={labels.close}
              className="grid size-11 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-paper-dark hover:text-ink"
            >
              <IconClose size={22} />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
