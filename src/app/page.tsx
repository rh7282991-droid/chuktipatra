import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { DealChat } from "@/components/deal-chat";
import { LinkDemo } from "@/components/link-demo";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";

const h2 = "text-3xl leading-[1.3] font-extrabold tracking-tight text-ink sm:text-[2.6rem]";
const wrap = "mx-auto max-w-6xl px-4 sm:px-6";

// Who does what: one row per lane on wide screens, one indented list on phones.
const laneStyle = {
  you: { row: 1, block: "bg-brand-800 text-white", who: "text-brand-200" },
  client: { row: 2, block: "bg-white text-ink ring-1 ring-slate-300 ring-inset max-md:ml-8", who: "text-slate-500" },
  auto: { row: 3, block: "bg-brand-200 text-brand-950 max-md:ml-16", who: "text-brand-800" },
} as const;

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  const { t } = await getDict();
  const L = t.landing;
  const lanes = { you: L.how.you, client: L.how.client, auto: L.how.auto };

  return (
    <>
      {/* ---------------- The promise, and the link itself to try ---------------- */}
      <section className="relative">
        <div className="absolute inset-x-0 top-0 bottom-28 bg-brand-800 lg:bottom-14" aria-hidden />
        <div className={`relative ${wrap} pt-12 sm:pt-16`}>
          <h1 className="text-[2.75rem] leading-[1.2] font-extrabold tracking-tight text-white sm:text-7xl sm:leading-[1.2] lg:text-[5.5rem]">
            {L.title}
          </h1>
          <div className="mt-6 grid gap-10 sm:mt-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
            <div>
              <p className="max-w-lg text-lg leading-relaxed text-brand-100">{L.text}</p>
              <Link
                href="/signup"
                className="mt-7 inline-block rounded-lg bg-white px-6 py-3.5 text-base font-bold text-brand-800 transition-colors hover:bg-brand-100"
              >
                {L.start}
              </Link>
              <p className="mt-3 text-sm text-brand-200">{L.startNote}</p>
            </div>
            <LinkDemo t={L.demo} />
          </div>
        </div>
      </section>

      {/* ---------------- One deal, told as a chat ---------------- */}
      <section>
        <div
          className={`${wrap} grid gap-10 py-20 sm:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}
        >
          <div className="self-start lg:sticky lg:top-28">
            <h2 className={h2}>
              <span className="block text-slate-500">{L.chat.titleTop}</span>
              <span className="block">{L.chat.titleBottom}</span>
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-slate-600">{L.chat.text}</p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500">{L.chat.aside}</p>
          </div>
          <DealChat t={L.chat} />
        </div>
      </section>

      {/* ---------------- Who does what ---------------- */}
      <section id="how" className="scroll-mt-16 bg-brand-50">
        <div className={`${wrap} py-20 sm:py-24`}>
          <h2 className={`${h2} max-w-3xl`}>{L.how.title}</h2>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{L.how.text}</p>
          <div className="relative mt-12 md:grid md:grid-cols-[5.5rem_repeat(6,minmax(0,1fr))] md:gap-x-2 md:gap-y-4">
            {(["you", "client", "auto"] as const).map((k) => (
              <div
                key={k}
                style={{ gridRow: laneStyle[k].row }}
                className="col-span-full col-start-1 hidden min-h-28 items-center border-b border-brand-200 pb-4 font-bold text-brand-900 md:flex"
                aria-hidden
              >
                {lanes[k]}
              </div>
            ))}
            <ol className="space-y-3 md:contents">
              {L.how.steps.map((s, i) => {
                const lane = laneStyle[s.lane as keyof typeof laneStyle];
                return (
                  <li
                    key={s.text}
                    style={{ "--cell": `${lane.row} / ${i + 2}` } as CSSProperties}
                    className={`rounded-lg px-4 py-3.5 leading-snug font-semibold md:mb-4 md:flex md:items-center md:px-3.5 md:[grid-area:var(--cell)] ${lane.block}`}
                  >
                    <span className={`mb-0.5 block text-sm font-normal md:sr-only ${lane.who}`}>
                      {lanes[s.lane as keyof typeof lanes]}
                    </span>
                    {s.text}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* ---------------- What is in it ---------------- */}
      <section id="features" className="scroll-mt-16 bg-white">
        <div className={`${wrap} py-20 sm:py-24`}>
          <h2 className={`${h2} max-w-4xl`}>{L.tools.title}</h2>
          <div className="mt-12 grid gap-x-8 gap-y-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div>
              <DesignerPicture t={L.tools.designer} />
              <h3 className="mt-6 text-xl font-bold text-ink">{L.tools.designer.title}</h3>
              <p className="mt-2 max-w-xl leading-relaxed text-slate-600">{L.tools.designer.text}</p>
            </div>
            <div>
              <InkPicture t={L.tools.ink} />
              <h3 className="mt-6 text-xl font-bold text-ink">{L.tools.ink.title}</h3>
              <p className="mt-2 max-w-xl leading-relaxed text-slate-600">{L.tools.ink.text}</p>
            </div>
          </div>
          <dl className="mt-16 grid gap-x-16 border-t border-slate-200 md:grid-cols-2">
            {L.tools.more.map((m) => (
              <div key={m.title} className="border-b border-slate-200 py-6">
                <dt className="text-lg font-bold text-ink">{m.title}</dt>
                <dd className="mt-1.5 leading-relaxed text-slate-600">{m.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------------- Proof: the slip kept with each signature ---------------- */}
      <section className="bg-brand-100">
        <div className={`${wrap} grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-2 lg:gap-20`}>
          <ProofSlip t={L.proof} />
          <div className="max-lg:order-first">
            <h2 className={h2}>{L.proof.title}</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-700">{L.proof.text}</p>
          </div>
        </div>
      </section>

      {/* ---------------- Questions, all answered in the open ---------------- */}
      <section id="faq" className="scroll-mt-16">
        <div className={`${wrap} py-20 sm:py-24`}>
          <h2 className={h2}>{L.faq.title}</h2>
          <dl className="mt-10 gap-16 md:columns-2">
            {L.faq.items.map((f) => (
              <div key={f.q} className="mb-9 break-inside-avoid">
                <dt className="text-lg leading-snug font-bold text-ink">{f.q}</dt>
                <dd className="mt-2 leading-relaxed text-slate-600">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------------- Last word: sign here ---------------- */}
      <section className="-mb-16 bg-brand-800 text-white">
        <div className={`${wrap} flex flex-col gap-12 py-16 sm:py-20 lg:flex-row lg:items-end lg:justify-between`}>
          <h2 className="max-w-2xl text-4xl leading-[1.3] font-extrabold tracking-tight sm:text-5xl sm:leading-[1.3]">
            {L.end.title}
          </h2>
          <div className="w-full lg:max-w-xs">
            <Link
              href="/signup"
              className="block rounded-t-lg bg-white px-6 py-4 text-center text-lg font-bold text-brand-800 transition-colors hover:bg-brand-100"
            >
              {L.start}
            </Link>
            <p className="border-t-2 border-seal-500 pt-2 text-sm text-brand-200">{L.end.line}</p>
          </div>
        </div>
      </section>
    </>
  );
}

/** A page being arranged: one block is picked up, its place is marked. */
function DesignerPicture({ t }: { t: { heading: string; moving: string; colours: string } }) {
  const bar = (w: string) => <span className={`block h-2 rounded-full bg-slate-200 ${w}`} />;
  return (
    <div className="relative h-80 overflow-hidden rounded-xl bg-brand-700" aria-hidden>
      <div className="absolute top-8 left-6 h-96 w-[64%] rounded-t-md bg-white p-5 sm:left-12 sm:p-7">
        <p className="text-xl font-extrabold text-brand-800 sm:text-2xl">{t.heading}</p>
        <div className="mt-4 space-y-2.5">
          {bar("w-full")}
          {bar("w-4/5")}
        </div>
        <div className="mt-5 h-16 rounded border-2 border-dashed border-brand-400 bg-brand-50" />
        <div className="mt-5 space-y-2.5">
          {bar("w-11/12")}
          {bar("w-full")}
          {bar("w-3/5")}
        </div>
      </div>
      <div className="absolute top-[8.5rem] right-4 flex w-[56%] items-center gap-3 rounded-md bg-white px-4 py-4 shadow-[0_14px_28px_-10px_rgb(5_36_28/0.6)] ring-2 ring-brand-400 sm:right-16 sm:w-[48%]">
        <svg viewBox="0 0 10 16" className="h-5 shrink-0 text-slate-400">
          {[2, 8, 14].flatMap((y) => [2, 8].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" fill="currentColor" />))}
        </svg>
        <span className="font-bold text-ink">{t.moving}</span>
      </div>
      <div className="absolute right-4 bottom-6 flex items-center gap-2 rounded-md bg-brand-950 px-3.5 py-2.5 text-sm text-white sm:right-16">
        {t.colours}
        {["bg-brand-400", "bg-sky-500", "bg-seal-500", "bg-white"].map((c) => (
          <span key={c} className={`size-4 rounded-full ${c}`} />
        ))}
      </div>
    </div>
  );
}

/** The same signature twice: photographed on paper, then as clean ink. */
function InkPicture({ t }: { t: { photo: string; clean: string } }) {
  const ink = (
    <path
      d="M14 62c14-38 34-52 40-38s-18 44 4 36 26-46 44-34-10 36 14 28 28-28 54-16 22 6 46-8M30 78c50-8 112-10 160-6"
      fill="none"
      stroke="#0f205a"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
  return (
    <div className="grid h-80 grid-rows-2 overflow-hidden rounded-xl text-sm" aria-hidden>
      <div className="relative bg-[#b9ab97]">
        <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className="size-full">
          <path d="M40 22 372 4l14 170H54Z" fill="#8d806d" />
          <path d="M32 14 364-4l14 170H46Z" fill="#f4efe4" />
          <path d="M32 14 190 5 250 166H46Z" fill="#ded5c4" />
          <g transform="translate(92 34) rotate(-3)">{ink}</g>
        </svg>
        <span className="absolute bottom-3 left-4 rounded bg-brand-950 px-2 py-0.5 text-white">{t.photo}</span>
      </div>
      <div className="relative bg-brand-50">
        <svg viewBox="0 0 400 160" className="size-full">
          <g transform="translate(92 34)">{ink}</g>
        </svg>
        <span className="absolute bottom-3 left-4 rounded bg-brand-700 px-2 py-0.5 text-white">{t.clean}</span>
      </div>
    </div>
  );
}

/** The record kept with a signature, drawn as a torn-off slip with a red stamp. */
function ProofSlip({ t }: { t: { slip: string; rows: { k: string; v: string }[]; stamp: string; sample: string } }) {
  const teeth: CSSProperties = {
    maskImage:
      "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg), linear-gradient(#000 0 0)",
    maskSize: "16px 8px, 100% calc(100% - 8px)",
    maskPosition: "bottom, top",
    maskRepeat: "repeat-x, no-repeat",
  };
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="bg-white px-6 pt-7 pb-12 sm:px-8" style={{ ...teeth, transform: "none" }}>
        <p className="text-xl font-extrabold text-ink">{t.slip}</p>
        <dl className="mt-4 text-[15px]">
          {t.rows.map((r) => (
            <div key={r.k} className="flex justify-between gap-4 border-b border-dashed border-slate-300 py-2.5">
              <dt className="shrink-0 text-slate-600">{r.k}</dt>
              <dd className="min-w-0 text-right font-semibold break-words text-ink">{r.v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-slate-500">{t.sample}</p>
      </div>
      <span className="absolute right-6 bottom-6 rounded-md border-[3px] border-seal-600 px-3 py-1 text-lg font-extrabold text-seal-600 [transform:rotate(-8deg)]">
        {t.stamp}
      </span>
    </div>
  );
}
