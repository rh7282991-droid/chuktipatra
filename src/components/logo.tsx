/** Brand mark: a green sheet with a signature stroke and a red seal (`onDark`: a white sheet, for green backgrounds). */
export function LogoMark({ size = 32, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect x="2" y="2" width="28" height="28" rx="8" fill={onDark ? "#fff" : "#006a4e"} />
      <path d="M9 10h11M9 14h8" stroke={onDark ? "#6fc7a2" : "#aadfc6"} strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M8 22c2.5-3.2 4-3.6 4.6-2.4.6 1.3-.8 3 .6 3 1.6 0 2.6-3.6 4.2-3.6 1.3 0 .6 2.6 2 2.6"
        fill="none"
        stroke={onDark ? "#006a4e" : "#fff"}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="22" r="3.2" fill="#e5394b" />
    </svg>
  );
}

export function Logo({ name, size = 32, onDark = false }: { name: string; size?: number; onDark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} onDark={onDark} />
      <span className={`font-display text-[1.15rem] font-semibold tracking-[-0.02em] ${onDark ? "text-white" : "text-ink"}`}>{name}</span>
    </span>
  );
}
