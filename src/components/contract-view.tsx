import { toBlocks } from "@/lib/contract/blocks";

/** Read-only rendering of the contract text. */
export function ContractView({ content }: { content: string }) {
  return (
    <article lang="en" className="space-y-3 text-[15px] leading-relaxed text-slate-800">
      {toBlocks(content).map((b, i) => {
        switch (b.type) {
          case "title":
            return (
              <h2
                key={i}
                className="mb-4 border-b-2 border-double border-slate-200 pb-4 text-center font-doc text-xl font-bold tracking-wide text-ink sm:text-2xl"
              >
                {b.text}
              </h2>
            );
          case "heading":
            return (
              <h3 key={i} className="pt-4 font-bold text-brand-900">
                {b.text}
              </h3>
            );
          case "item":
            return (
              <p key={i} className="flex gap-2 pl-2">
                <span aria-hidden>•</span>
                <span>{b.text}</span>
              </p>
            );
          default:
            return <p key={i}>{b.text}</p>;
        }
      })}
    </article>
  );
}
