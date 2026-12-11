/* eslint-disable @next/next/no-img-element -- logos and signatures are data URLs */
import { toBlocks } from "@/lib/contract/blocks";
import { contractRef, formatDate, formatMoney } from "@/lib/format";
import type { Branding, Contract, Signature } from "@/lib/types";

export type AgreementContract = Pick<
  Contract,
  "id" | "status" | "project_name" | "client_name" | "client_email" | "total_amount" | "currency" | "deadline" | "created_at" | "content"
>;

/** Business name shown on the letterhead (falls back to the person's name). */
export function brandName(b: Branding) {
  return b.business_name.trim() || b.full_name.trim() || "Freelancer";
}

/** Logo image, or a monogram when there is none. */
export function BrandMark({ branding, size = 56 }: { branding: Branding; size?: number }) {
  if (branding.logo) {
    return (
      <img
        src={branding.logo}
        alt=""
        style={{ maxHeight: size, maxWidth: size * 2.6 }}
        className="h-auto w-auto shrink-0 object-contain"
      />
    );
  }
  const letters = brandName(branding)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className="grid shrink-0 place-items-center rounded-xl bg-brand-800 font-doc font-semibold tracking-wide text-[#f3e6bf] ring-1 ring-brand-900 ring-offset-2"
    >
      {letters}
    </span>
  );
}

/** Letterhead strip: logo + business details on the left, reference on the right. */
export function Letterhead({
  branding,
  reference,
  date,
}: {
  branding: Branding;
  reference?: string;
  date?: string;
}) {
  const contact = [branding.email, branding.phone, branding.website.replace(/^https?:\/\//, "")].filter(Boolean);
  return (
    <header>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <BrandMark branding={branding} />
          <div className="min-w-0">
            <p className="font-doc text-xl leading-tight font-bold text-ink sm:text-2xl">{brandName(branding)}</p>
            {branding.business_name.trim() && branding.full_name.trim() && (
              <p className="font-doc text-sm text-slate-600 italic">{branding.full_name}</p>
            )}
            {contact.length > 0 && (
              <p className="mt-1 text-xs break-words text-slate-500">{contact.join("  ·  ")}</p>
            )}
            {branding.address && <p className="text-xs text-slate-500">{branding.address}</p>}
          </div>
        </div>
        {(reference || date) && (
          <dl className="shrink-0 text-xs sm:text-right">
            <dt className="font-semibold tracking-[0.2em] text-brand-800 uppercase">Agreement</dt>
            {reference && (
              <dd className="mt-1 font-mono text-slate-600">
                Ref. <span className="font-semibold text-ink">{reference}</span>
              </dd>
            )}
            {date && <dd className="text-slate-600">{date}</dd>}
          </dl>
        )}
      </div>
      {/* Double rule: green, then a thin gold line */}
      <div className="mt-6 h-[3px] rounded-full bg-brand-800" />
      <div className="mt-[3px] h-px bg-[#c9a227]/70" />
    </header>
  );
}

function SignatureLine({ label, name, sig }: { label: string; name: string; sig?: Signature }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">{label}</p>
      <div className="mt-2 flex h-20 items-end border-b border-slate-400">
        {sig?.signature_image ? (
          <img src={sig.signature_image} alt={`Signature of ${sig.signer_name}`} className="max-h-[4.5rem] w-auto max-w-full object-contain" />
        ) : sig ? (
          <span className="pb-1 font-doc text-2xl text-ink italic">{sig.signer_name}</span>
        ) : (
          <span className="pb-1.5 text-xs text-slate-400 italic">Awaiting signature</span>
        )}
      </div>
      <p className="mt-2 font-doc font-semibold text-ink">{sig?.signer_name || name}</p>
      <p className="text-xs text-slate-500">
        {sig ? `Signed ${formatDate(sig.signed_at)}` : "Date: ____________"}
      </p>
    </div>
  );
}

/** The agreement as a formal document: letterhead, key terms, body, signatures. */
export function AgreementDocument({
  contract,
  branding,
  signatures = [],
  content,
}: {
  contract: AgreementContract;
  branding: Branding;
  signatures?: Signature[];
  /** Overrides contract.content (used by the live editor preview). */
  content?: string;
}) {
  const blocks = toBlocks(content ?? contract.content);
  const ref = contractRef(contract.id);
  const freelancerSig = signatures.find((s) => s.party === "freelancer");
  const clientSig = signatures.find((s) => s.party === "client");
  const terms = [
    { k: "Client", v: contract.client_name },
    { k: "Project", v: contract.project_name },
    { k: "Contract value", v: formatMoney(contract.total_amount, contract.currency) },
    { k: "Deadline", v: contract.deadline ? formatDate(contract.deadline) : "—" },
  ];

  return (
    <article
      lang="en"
      className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-5 py-8 shadow-paper sm:px-12 sm:py-12"
    >
      {/* Corner accent */}
      <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-800 via-brand-600 to-brand-800" />

      <Letterhead branding={branding} reference={ref} date={formatDate(contract.created_at)} />

      <div className="font-doc text-[15.5px] leading-[1.8] text-slate-800 sm:text-[16.5px]">
        {blocks.map((b, i) => {
          switch (b.type) {
            case "title":
              return (
                <div key={i} className="mt-10 mb-8 text-center">
                  <h2 className="text-2xl font-bold tracking-[0.12em] text-ink uppercase sm:text-[1.75rem]">{b.text}</h2>
                  <div aria-hidden className="mx-auto mt-4 flex w-40 items-center gap-2 text-[#c9a227]">
                    <span className="h-px flex-1 bg-current" />
                    <span className="size-1.5 rotate-45 bg-current" />
                    <span className="h-px flex-1 bg-current" />
                  </div>
                  {/* Key terms at a glance */}
                  <dl className="mx-auto mt-8 grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-paper/70 text-left font-sans sm:grid-cols-4">
                    {terms.map((x, j) => (
                      <div
                        key={x.k}
                        className={`px-4 py-3 ${j % 2 ? "border-l" : ""} ${j > 1 ? "border-t sm:border-t-0" : ""} ${j === 2 ? "sm:border-l" : ""} border-slate-200`}
                      >
                        <dt className="text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">{x.k}</dt>
                        <dd className="mt-0.5 text-sm leading-snug font-semibold break-words text-ink">{x.v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            case "heading": {
              const m = /^(\d+)\.\s*(.*)$/.exec(b.text);
              return (
                <h3 key={i} className="mt-8 mb-2 flex items-baseline gap-3 text-ink">
                  {m && <span className="font-semibold text-brand-700 tabular-nums">{m[1].padStart(2, "0")}</span>}
                  <span className="text-[0.95em] font-bold tracking-[0.08em] uppercase">{m ? m[2] : b.text}</span>
                </h3>
              );
            }
            case "item":
              return (
                <p key={i} className="my-1.5 flex gap-3 pl-4">
                  <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rotate-45 bg-brand-700" />
                  <span>{b.text}</span>
                </p>
              );
            default:
              return (
                <p key={i} className="my-3 text-pretty">
                  {b.text}
                </p>
              );
          }
        })}
      </div>

      {/* Execution block */}
      <section className="relative mt-12 border-t border-slate-200 pt-8">
        {contract.status === "signed" && (
          <span
            aria-hidden
            className="pointer-events-none absolute -top-5 right-0 rotate-[-10deg] rounded-lg border-[3px] border-seal-600/75 bg-white/80 px-3 py-0.5 font-doc text-lg font-bold tracking-[0.25em] text-seal-600/80 sm:text-xl"
          >
            EXECUTED
          </span>
        )}
        <p className="text-center font-doc text-sm text-slate-600 italic">
          IN WITNESS WHEREOF, the parties have executed this Agreement as of the dates written below.
        </p>
        <div className="mt-8 grid gap-10 sm:grid-cols-2">
          <SignatureLine label="For the Freelancer" name={branding.full_name} sig={freelancerSig} />
          <SignatureLine label="For the Client" name={contract.client_name} sig={clientSig} />
        </div>
      </section>

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
        <span className="font-mono">Ref. {ref}</span>
        <span>Prepared and e-signed with Chuktipatra</span>
      </footer>
    </article>
  );
}
