import type { CSSProperties } from "react";

/**
 * Landing hero picture: the three documents of one deal laid on top of each
 * other — a proposal (accepted), the contract (signing itself) and the advance
 * invoice it produced. Purely decorative.
 */
export function HeroFlow() {
  const line = (w: string) => <div className="h-1.5 rounded-full bg-slate-200" style={{ width: w }} />;
  return (
    <div className="relative mx-auto w-full max-w-[30rem] pt-6 pb-10 sm:pb-14" aria-hidden>
      {/* Contract, behind on the right */}
      <div className="absolute top-0 right-0 w-[62%] rotate-[5deg] rounded-xl bg-white p-4 shadow-[0_20px_40px_-20px_rgb(0_0_0/0.55)] sm:p-5">
        <p className="text-[9px] font-bold tracking-[0.18em] text-slate-500">SERVICE AGREEMENT</p>
        <div className="mt-3 space-y-1.5">
          {line("90%")}
          {line("75%")}
          {line("84%")}
        </div>
        <svg viewBox="2 6 80 34" className="mt-4 h-9 w-auto">
          <path
            d="M6 30c4-10 12-18 16-12s-8 16 0 14 12-22 20-16-4 14 6 12 10-6 16-4"
            fill="none"
            stroke="#0f205a"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw"
            style={{ "--len": 180, "--delay": "0.9s" } as CSSProperties}
          />
        </svg>
        <div className="border-t border-slate-300 pt-1 text-[8px] font-bold tracking-widest text-slate-400">CLIENT</div>
      </div>

      {/* Proposal, in front */}
      <div className="relative mt-10 w-[78%] -rotate-[2deg] overflow-hidden rounded-xl bg-white shadow-[0_30px_60px_-24px_rgb(0_0_0/0.6)]">
        <div className="bg-brand-800 px-5 py-4 text-white">
          <p className="text-[9px] font-bold tracking-[0.2em] text-amber-300">PROPOSAL</p>
          <p className="mt-1 text-base leading-tight font-bold">Website redesign</p>
          <p className="text-[11px] text-brand-200">for Dhaka Bites Ltd</p>
        </div>
        <div className="space-y-2 px-5 py-4 text-[11px] text-slate-700">
          <div className="flex justify-between">
            <span>Design & build</span>
            <span className="font-semibold tabular-nums">BDT 28,000</span>
          </div>
          <div className="flex justify-between">
            <span>Content setup</span>
            <span className="font-semibold tabular-nums">BDT 7,000</span>
          </div>
          <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-[12px] font-bold text-ink">
            <span>Total</span>
            <span className="tabular-nums">BDT 35,000</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-slate-500">50% advance</span>
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
              ✓ Accepted
            </span>
          </div>
        </div>
      </div>

      {/* Advance invoice, bottom right */}
      <div className="animate-rise absolute right-0 bottom-0 w-[55%]" style={{ "--delay": "2.2s" } as CSSProperties}>
      <div className="-rotate-3 rounded-xl bg-white p-4 shadow-[0_24px_48px_-20px_rgb(0_0_0/0.6)] ring-2 ring-amber-400">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11px] font-bold text-ink">INV-0004</p>
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">AUTO</span>
        </div>
        <p className="mt-1 text-[10px] text-slate-500">Advance (50%)</p>
        <p className="mt-2 text-lg leading-none font-extrabold text-brand-800 tabular-nums">BDT 17,500</p>
      </div>
      </div>
    </div>
  );
}
