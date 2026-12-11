"use client";

import { useState } from "react";

export function ShareLink({
  url,
  mailto,
  labels,
}: {
  url: string;
  mailto: string;
  labels: { copy: string; copied: string; emailClient: string };
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("", url);
    }
  }

  return (
    <div className="space-y-3">
      <input
        readOnly
        value={url}
        className="input bg-slate-50 font-mono text-sm"
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Signing link"
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={copy} className="btn-primary">
          {copied ? labels.copied : labels.copy}
        </button>
        <a href={mailto} className="btn-secondary">
          {labels.emailClient}
        </a>
      </div>
    </div>
  );
}
