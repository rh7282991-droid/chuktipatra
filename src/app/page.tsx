import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import waiting from "@/assets/waiting-for-payment.jpg";
import { Solution } from "@/components/solution";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";

const serif = "font-[family-name:var(--font-serif-bn)] font-bold";

/** One problem, one fix, one button. */
export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  const { t } = await getDict();
  const L = t.landing;

  return (
    <>
      {/* ---------------- The problem ---------------- */}
      <section className="relative overflow-hidden bg-[#070808] text-white">
        <div className="relative h-[21rem] sm:h-[30rem] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[74%]">
          <Image
            src={waiting}
            alt={L.photoAlt}
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 1024px) 74vw, 100vw"
            className="object-cover object-[55%_22%] lg:object-[50%_30%]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-[#070808] via-transparent to-transparent lg:bg-linear-to-r lg:via-[#070808]/30 lg:via-25%" />
        </div>

        <div className="relative mx-auto flex max-w-6xl flex-col gap-12 px-4 pb-14 sm:px-6 lg:min-h-[min(50rem,calc(100svh-4rem))] lg:flex-row lg:items-end lg:justify-between lg:pt-20 lg:pb-20">
          <div className="-mt-10 lg:mt-0 lg:self-center">
            <h1 className={`${serif} text-[3.4rem] leading-[1.25] sm:text-8xl sm:leading-[1.25] xl:text-[6.5rem]`}>
              {L.titleTop}
              <br />
              {L.titleBottom}
            </h1>
            <p className="mt-6 max-w-md text-xl leading-relaxed text-white/80">{L.text}</p>
            <Link
              href="/signup"
              className="mt-9 inline-block rounded-xl bg-white px-8 py-4 text-lg font-bold text-brand-900 transition-colors hover:bg-brand-100"
            >
              {L.start}
            </Link>
          </div>

          {/* The chat every freelancer knows */}
          <ol className="flex w-full max-w-xs flex-col gap-2.5 text-[15px] lg:mb-2" aria-label={L.chatLabel}>
            {L.chat.map((m, i) => (
              <li key={i} className={`flex flex-col ${m.me ? "items-end" : "items-start"}`}>
                {m.when && <span className="mt-2 mb-1.5 self-center text-sm text-white/60">{m.when}</span>}
                <span
                  className={`rounded-2xl px-4 py-2.5 ${
                    m.me ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-white text-ink"
                  }`}
                >
                  {m.text}
                </span>
                {m.seen && <span className="mt-1.5 text-sm text-white/60">{m.seen}</span>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- The fix ---------------- */}
      <Solution t={L.fix} />

      {/* ---------------- Start ---------------- */}
      <section className="-mb-16 bg-brand-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 sm:py-32">
          <h2 className={`${serif} text-4xl leading-[1.4] sm:text-6xl sm:leading-[1.4]`}>{L.end}</h2>
          <Link
            href="/signup"
            className="mt-10 inline-block rounded-xl bg-white px-8 py-4 text-lg font-bold text-brand-900 transition-colors hover:bg-brand-100"
          >
            {L.start}
          </Link>
        </div>
      </section>
    </>
  );
}
