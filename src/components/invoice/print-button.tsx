"use client";

import { IconPrinter } from "@/components/icons";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-secondary px-4 py-2.5">
      <IconPrinter size={18} />
      {label}
    </button>
  );
}
