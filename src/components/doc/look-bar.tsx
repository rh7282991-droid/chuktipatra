"use client";

import { IconCheck } from "@/components/icons";
import { FONT_PAIRS, THEMES, type Look } from "@/lib/doc/restyle";
import { fontStack } from "@/lib/doc/model";
import type { Dict, Lang } from "@/lib/i18n";

/** Colours and lettering for a whole design, one click each. */
export function LookBar({
  look,
  onChange,
  script,
  lang,
  t,
  narrow = false,
}: {
  look: Look;
  onChange: (look: Look) => void;
  /** The letters the design is written in: only fonts for those are offered. */
  script: "latin" | "bengali";
  lang: Lang;
  t: Dict["builder"]["whole"];
  /** In the designer's side panel. */
  narrow?: boolean;
}) {
  const pairs = FONT_PAIRS.filter((p) => p.script === script);
  const fonts = pairs.some((p) => p.id === look.fonts) ? look.fonts : "";
  const own = look.theme.startsWith("#");
  const ring = (on: boolean) => (on ? "ring-2 ring-brand-700 ring-offset-2" : "ring-1 ring-slate-900/10 hover:ring-2 hover:ring-brand-400 hover:ring-offset-2");
  const chip = (on: boolean) =>
    `rounded-lg text-left transition-colors ${on ? "bg-brand-800 text-white" : "bg-white text-ink ring-1 ring-inset ring-slate-300/80 hover:bg-brand-50 hover:ring-brand-300"}`;

  return (
    <div className={narrow ? "space-y-5" : "grid gap-x-10 gap-y-5 rounded-xl bg-paper p-4 sm:p-5"}>
      <div role="radiogroup" aria-label={t.colors}>
        <p className="mb-2.5 text-[13px] font-semibold text-slate-700">{t.colors}</p>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="radio"
            aria-checked={!look.theme}
            onClick={() => onChange({ ...look, theme: "" })}
            className={`${chip(!look.theme)} h-9 px-3 text-[13px] font-semibold`}
          >
            {t.asDesigned}
          </button>
          {THEMES.map((th) => (
            <button
              key={th.id}
              type="button"
              role="radio"
              aria-checked={look.theme === th.id}
              title={th.name[lang]}
              aria-label={th.name[lang]}
              onClick={() => onChange({ ...look, theme: th.id })}
              style={{ backgroundColor: th.main }}
              className={`relative size-9 rounded-full transition-shadow ${ring(look.theme === th.id)}`}
            >
              <span style={{ backgroundColor: th.pop }} className="absolute right-0.5 bottom-0.5 size-3 rounded-full" />
            </button>
          ))}
          <label
            title={t.own}
            className={`relative grid size-9 cursor-pointer place-items-center rounded-full bg-[conic-gradient(#e5484d,#f5a524,#46a758,#0091ff,#8e4ec6,#e5484d)] ${ring(own)}`}
          >
            {own && (
              <span style={{ backgroundColor: look.theme }} className="grid size-6 place-items-center rounded-full text-white">
                <IconCheck size={12} strokeWidth={3} />
              </span>
            )}
            <input
              type="color"
              aria-label={t.own}
              value={own ? look.theme : "#0b4a36"}
              onChange={(e) => onChange({ ...look, theme: e.target.value })}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>
      <div role="radiogroup" aria-label={t.fonts}>
        <p className="mb-2.5 text-[13px] font-semibold text-slate-700">{t.fonts}</p>
        <div className={narrow ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2.5"}>
          <button
            type="button"
            role="radio"
            aria-checked={!fonts}
            onClick={() => onChange({ ...look, fonts: "" })}
            className={`${chip(!fonts)} min-h-9 px-3 py-1.5 text-[13px] font-semibold`}
          >
            {t.asDesigned}
          </button>
          {pairs.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={fonts === p.id}
              onClick={() => onChange({ ...look, fonts: p.id })}
              className={`${chip(fonts === p.id)} flex min-h-9 items-center gap-2 px-3 py-1.5 text-[13px] font-semibold`}
            >
              <span aria-hidden style={{ fontFamily: fontStack(p.display) }} className="text-lg leading-none font-bold">
                {script === "bengali" ? "অআ" : "Aa"}
              </span>
              {p.name[lang]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
