"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import { saveBusiness, type CrmState } from "@/app/actions/crm";
import { Letterhead } from "@/components/agreement";
import { ImageField, toLogo } from "@/components/settings/image-field";
import { Card, SaveBar } from "@/components/settings/parts";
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
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
      <form onSubmit={submitWithoutReset(action)}>
        <Card title={t.business} sub={t.businessSub}>
          <div className="space-y-5 px-5 py-5 sm:px-6">
            <ImageField
              name="logo"
              label={t.logo}
              hint={t.logoHint}
              value={b.logo}
              onChange={(logo) => setB((p) => ({ ...p, logo }))}
              read={toLogo}
              empty={t.logo}
              text={{ upload: t.uploadLogo, change: t.change, remove: t.removeLogo, bad: t.badLogo }}
            />
            <div>
              <label className="label" htmlFor="s-business">
                {t.businessName}
              </label>
              <input id="s-business" name="business_name" value={b.business_name} onChange={set("business_name")} maxLength={200} autoComplete="organization" className="input" />
              <p className="hint">{t.businessHint}</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="s-phone">
                  {t.phone}
                </label>
                <input id="s-phone" name="phone" type="tel" value={b.phone} onChange={set("phone")} maxLength={60} autoComplete="tel" placeholder="01XXXXXXXXX" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="s-web">
                  {t.website}
                </label>
                <input id="s-web" name="website" value={b.website} onChange={set("website")} maxLength={300} autoComplete="url" inputMode="url" placeholder="example.com" className="input" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="s-address">
                {t.address}
              </label>
              <input id="s-address" name="address" value={b.address} onChange={set("address")} maxLength={300} autoComplete="street-address" className="input" />
            </div>
          </div>
          <SaveBar state={state} dirty={dirty} pending={pending} t={t} />
        </Card>
      </form>

      <aside className="xl:sticky xl:top-8">
        <p className="mb-2.5 text-[13px] font-medium text-slate-500">{t.preview}</p>
        <div className="relative overflow-hidden rounded-xl border border-line bg-white px-6 pt-8 pb-8 shadow-paper">
          <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-brand-700" />
          {/* Shrunk like a photo of the page, so it breaks lines where the real one does. */}
          <div className="xl:[zoom:0.6]">
            <Letterhead branding={b} reference="CP-1A2B3C4D" date={today} />
          </div>
          <div className="mt-7 space-y-2.5" aria-hidden>
            {[100, 94, 97, 70].map((w) => (
              <div key={w} className="h-2 rounded-full bg-paper-dark" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
