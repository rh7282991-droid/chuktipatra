"use client";

/* eslint-disable @next/next/no-img-element -- local data URL preview */
import { useActionState, useRef, useState } from "react";
import { saveSettings, type CrmState } from "@/app/actions/crm";
import { Letterhead } from "@/components/agreement";
import type { Dict } from "@/lib/i18n";
import type { Branding } from "@/lib/types";

/** Downscales an image file to at most 480 px and returns a data URL
 *  (PNG keeps transparency; falls back to JPEG if the PNG is too big). */
async function toLogoDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, w, h);
    let data = canvas.toDataURL("image/png");
    if (data.length > 380_000) {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      data = canvas.toDataURL("image/jpeg", 0.85);
    }
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Crops an image to a centred square of 256 px and returns a JPEG data URL (profile picture). */
async function toAvatarDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function SettingsForm({
  initial,
  initialAvatar,
  t,
}: {
  initial: Branding;
  initialAvatar: string | null;
  t: Dict["crm"]["settings"];
}) {
  const [avatar, setAvatar] = useState<string | null>(initialAvatar);
  const [avatarError, setAvatarError] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState<CrmState, FormData>(saveSettings, {});
  const [b, setB] = useState<Branding>(initial);
  const [logoError, setLogoError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Branding) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setB((prev) => ({ ...prev, [k]: e.target.value }));

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">{t.business}</h2>

          <div>
            <span className="label">{t.logo}</span>
            <div className="flex flex-wrap items-center gap-4">
              <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-paper">
                {b.logo ? (
                  <img src={b.logo} alt="" className="max-h-full max-w-full object-contain p-1.5" />
                ) : (
                  <span className="text-xs text-slate-400">PNG/JPG</span>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary px-4 py-2 text-sm">
                    {t.uploadLogo}
                  </button>
                  {b.logo && (
                    <button type="button" onClick={() => setB((p) => ({ ...p, logo: null }))} className="btn-ghost px-3 py-2 text-sm text-seal-700">
                      {t.removeLogo}
                    </button>
                  )}
                </div>
                <p className="hint">{t.logoHint}</p>
                {logoError && <p className="text-sm text-seal-700">{t.badLogo}</p>}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    const data = await toLogoDataUrl(file);
                    setLogoError(false);
                    setB((p) => ({ ...p, logo: data }));
                  } catch {
                    setLogoError(true);
                  }
                }}
              />
              <input type="hidden" name="logo" value={b.logo ?? ""} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="s-business">{t.businessName}</label>
            <input id="s-business" name="business_name" value={b.business_name} onChange={set("business_name")} maxLength={200} className="input" />
            <p className="hint mt-1">{t.businessHint}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-phone">Phone</label>
              <input id="s-phone" name="phone" type="tel" value={b.phone} onChange={set("phone")} maxLength={60} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="s-web">Website</label>
              <input id="s-web" name="website" value={b.website} onChange={set("website")} maxLength={300} className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="s-address">{t.address}</label>
            <input id="s-address" name="address" value={b.address} onChange={set("address")} maxLength={300} className="input" />
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">{t.profile}</h2>
          <div>
            <span className="label">{t.avatar}</span>
            <div className="flex flex-wrap items-center gap-4">
              <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-ink text-sm font-semibold text-paper">
                {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : (b.full_name.trim()[0] ?? "?").toUpperCase()}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => avatarRef.current?.click()} className="btn-secondary px-4 py-2 text-sm">
                    {t.uploadAvatar}
                  </button>
                  {avatar && (
                    <button type="button" onClick={() => setAvatar(null)} className="btn-ghost px-3 py-2 text-sm text-seal-700">
                      {t.removeAvatar}
                    </button>
                  )}
                </div>
                <p className="hint">{t.avatarHint}</p>
                {avatarError && <p className="text-sm text-seal-700">{t.badLogo}</p>}
              </div>
              <input
                ref={avatarRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    setAvatar(await toAvatarDataUrl(file));
                    setAvatarError(false);
                  } catch {
                    setAvatarError(true);
                  }
                }}
              />
              <input type="hidden" name="avatar" value={avatar ?? ""} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="s-name">Full name <span className="text-seal-600">*</span></label>
            <input id="s-name" name="full_name" required value={b.full_name} onChange={set("full_name")} maxLength={200} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-email">Email</label>
            <input id="s-email" value={b.email} disabled className="input bg-paper text-slate-500" />
          </div>
        </section>

        {state.error && <p className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">{state.error}</p>}
        <div className="flex items-center gap-3">
          <button disabled={pending} className="btn-primary px-5 py-2.5">{t.save}</button>
          {state.ok && <span className="pill">{t.saved}</span>}
        </div>
      </div>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <p className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">{t.preview}</p>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-6 pt-8 pb-10 shadow-paper sm:px-9">
          <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-800 via-brand-600 to-brand-800" />
          <Letterhead branding={b} reference="CP-1A2B3C4D" date="10 December 2026" />
          <p className="mt-8 text-center font-doc text-xl font-bold tracking-[0.12em] uppercase">Freelance Service Agreement</p>
          <div className="mt-6 space-y-2.5" aria-hidden>
            {[100, 94, 97, 70].map((w, i) => (
              <div key={i} className="h-2 rounded-full bg-slate-100" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
