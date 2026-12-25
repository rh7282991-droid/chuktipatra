"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import { saveBusiness, type CrmState } from "@/app/actions/crm";
import { Letterhead } from "@/components/agreement";
import { IconCamera } from "@/components/icons";
import { ImageField, toLogo } from "@/components/settings/image-field";
import { Card, Field, SaveBar } from "@/components/settings/parts";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";
import type { Branding } from "@/lib/types";

const FIELDS = ["business_name", "phone", "address", "website", "logo"] as const;

export function BusinessForm({ initial, today, t }: { initial: Branding; today: string; t: Dict["crm"]["settings"] }) {
  const [b, setB] = useState(initial);
  const [sent, setSent] = useState(initial);
  const [state, action, pending] = useActionState<CrmState, FormData>(async (prev, data) => {
    const result = await saveBusiness(prev, data);
    if (result.ok) setSent(b);
    return result;
  }, {});
  const dirty = FIELDS.some((k) => (b[k] ?? "") !== (sent[k] ?? ""));
  const set = (k: keyof Branding) => (e: ChangeEvent<HTMLInputElement>) => setB((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 min-[70rem]:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]">
      <form onSubmit={submitWithoutReset(action)}>
        <Card title={t.business} sub={t.businessSub}>
          <Field label={t.logo}>
            <ImageField
              name="logo"
              label={t.logo}
              hint={t.logoHint}
              value={b.logo}
              onChange={(logo) => setB((p) => ({ ...p, logo }))}
              read={toLogo}
              empty={<IconCamera size={22} />}
              text={{ upload: t.uploadLogo, change: t.change, remove: t.removeLogo, bad: t.badLogo }}
            />
          </Field>
          <Field id="s-business" label={t.businessName} hint={t.businessHint}>
            <input id="s-business" name="business_name" value={b.business_name} onChange={set("business_name")} maxLength={200} autoComplete="organization" className="input" />
          </Field>
          <Field id="s-phone" label={t.phone}>
            <input id="s-phone" name="phone" type="tel" value={b.phone} onChange={set("phone")} maxLength={60} autoComplete="tel" placeholder="01XXXXXXXXX" className="input" />
          </Field>
          <Field id="s-web" label={t.website}>
            <input id="s-web" name="website" value={b.website} onChange={set("website")} maxLength={300} autoComplete="url" inputMode="url" placeholder="example.com" className="input" />
          </Field>
          <Field id="s-address" label={t.address}>
            <input id="s-address" name="address" value={b.address} onChange={set("address")} maxLength={300} autoComplete="street-address" className="input" />
          </Field>
          <SaveBar state={state} dirty={dirty} pending={pending} t={t} />
        </Card>
      </form>

      {/* The client's side of it: the top of a page, coming up out of the desk. */}
      <aside className="overflow-hidden rounded-2xl bg-brand-800 px-5 pt-5 shadow-paper sm:px-8 min-[70rem]:sticky min-[70rem]:top-7 min-[70rem]:px-6">
        <p className="font-display text-lg leading-tight font-bold text-white">{t.preview}</p>
        <p className="mt-1 text-[13px] text-brand-100">{t.previewSub}</p>
        <div className="mt-5 rounded-t-lg bg-white px-5 pt-6 pb-10 shadow-lift">
          {/* Shrunk like a photo of the page, so it breaks lines where the real one does. */}
          <div className="min-[70rem]:[zoom:0.55]">
            <Letterhead branding={b} reference="CP-1A2B3C4D" date={today} />
          </div>
          <div className="mt-6 space-y-2.5" aria-hidden>
            <div className="mb-4 h-2.5 w-2/5 rounded-full bg-slate-300" />
            {[100, 94, 97, 70].map((w) => (
              <div key={w} className="h-2 rounded-full bg-paper-dark" style={{ width: `${w}%` }} />
            ))}
            {/* Where the two sides sign. */}
            <div className="hidden grid-cols-2 gap-8 pt-16 min-[70rem]:grid">
              <div className="h-px bg-slate-300" />
              <div className="h-px bg-slate-300" />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
