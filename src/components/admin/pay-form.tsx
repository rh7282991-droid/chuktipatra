"use client";

import { useActionState, useRef, useState } from "react";
import { savePaySettings } from "@/app/actions/admin";
import type { PlanState } from "@/app/actions/plan";
import { SaveLine } from "@/components/admin/form-bits";
import { IconPlus, IconTrash } from "@/components/icons";
import type { PayMethod } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";

const t = adminText.settings;
const FIELDS = [
  { key: "name", label: t.name, ph: t.namePh, required: true },
  { key: "number", label: t.number, ph: "01XXXXXXXXX", required: true },
  { key: "kind", label: t.kind, ph: t.kindPh, required: false },
] as const;

/** The numbers customers send their money to. */
export function PayForm({ methods, note }: { methods: PayMethod[]; note: string }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(savePaySettings, {});
  const next = useRef(methods.length);
  const [rows, setRows] = useState(() => (methods.length ? methods : [{ name: "", number: "", kind: "" }]).map((m, id) => ({ id, ...m })));
  const [text, setText] = useState(note);
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="rounded-2xl border border-line bg-white p-5 shadow-paper sm:p-6">
      <ul className="space-y-4">
        {rows.map((r) => (
          <li key={r.id} className="grid items-end gap-3 rounded-xl bg-paper p-4 sm:grid-cols-[1fr_1.4fr_1fr_auto]">
            {FIELDS.map((f) => (
              <label key={f.key} className="block">
                <span className="label">{f.label}</span>
                <input
                  name={f.key}
                  required={f.required}
                  maxLength={60}
                  placeholder={f.ph}
                  value={r[f.key]}
                  onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, [f.key]: e.target.value } : x)))}
                  className="input"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() => setRows(rows.filter((x) => x.id !== r.id))}
              aria-label={`${t.remove}: ${r.name}`}
              title={t.remove}
              className="btn-danger h-11.5"
            >
              <IconTrash size={17} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setRows([...rows, { id: ++next.current, name: "", number: "", kind: "" }])} className="btn-secondary mt-4">
        <IconPlus size={16} />
        {t.addRow}
      </button>
      <div className="my-6">
        <label htmlFor="pay-note" className="label">
          {t.note}
        </label>
        <textarea
          id="pay-note"
          name="note"
          rows={3}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.notePh}
          className="input"
        />
      </div>
      <SaveLine state={state} pending={pending} />
    </form>
  );
}
