"use client";

import { startTransition, useActionState, useState } from "react";
import { saveContent, type FormState } from "@/app/actions/contracts";
import { AgreementDocument, type AgreementContract } from "@/components/agreement";
import type { Dict } from "@/lib/i18n";
import type { Branding } from "@/lib/types";

export function ContractEditor({
  contract,
  branding,
  t,
}: {
  contract: AgreementContract;
  branding: Branding;
  t: Dict["contract"];
}) {
  const { id, content: initialContent } = contract;
  const [content, setContent] = useState(initialContent);
  // What the server has now; updated when a save succeeds.
  const [savedContent, setSavedContent] = useState(initialContent);
  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, formData: FormData) => {
      const result = await saveContent(id, prev, formData);
      if (result.ok) setSavedContent(String(formData.get("content") ?? ""));
      return result;
    },
    {},
  );
  const dirty = content !== savedContent;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-paper-dark p-1" role="tablist">
          {(["preview", "edit"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                mode === m ? "bg-white text-brand-800 shadow-sm" : "text-slate-600 hover:text-ink"
              }`}
            >
              {m === "preview" ? t.preview : t.edit}
            </button>
          ))}
        </div>
        {state.ok && !dirty && (
          <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700">
            {t.saved} ✓
          </span>
        )}
      </div>

      {mode === "preview" ? (
        <AgreementDocument contract={contract} branding={branding} content={content} />
      ) : (
        <form
          className="card space-y-3"
          onSubmit={(e) => {
            // Not action=: React would reset the form after the action.
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => formAction(data));
          }}
        >
          <textarea
            name="content"
            lang="en"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="input min-h-[60vh] font-mono text-sm leading-relaxed"
            spellCheck
          />
          <p className="hint">{t.editHint}</p>
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <button className="btn-primary" disabled={pending || !dirty}>
            {pending ? t.saving : t.save}
          </button>
        </form>
      )}
    </div>
  );
}
