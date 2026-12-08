"use client";
import Link from "next/link";
import { SolanaSeal, Wordmark } from "@/components/Brand";
import { LangToggle, useLang } from "@/lib/i18n";

export default function Home() {
  const { lang, t } = useLang();
  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-4">
      <header className="flex items-center justify-between">
        <Wordmark />
        <LangToggle />
      </header>

      <h1 className={`mt-10 font-extrabold tracking-tight text-balance ${lang === "ko" ? "text-[1.75rem] leading-[1.3] break-keep" : "text-[2rem] leading-[1.12]"}`}>
        {t.heroTitle}
      </h1>
      <p className={`mt-4 leading-relaxed text-[var(--muted)] ${lang === "ko" ? "break-keep" : ""}`}>{t.heroBody}</p>

      <div className="mt-7 grid gap-3">
        <Link href="/ride" className="btn btn-primary btn-lg w-full">{t.ctaRide}</Link>
        <p className={`-mt-1 text-center text-sm text-[var(--muted)] ${lang === "ko" ? "break-keep" : ""}`}>{t.qrHint}</p>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/verify" className="btn btn-ghost h-auto flex-col gap-0 py-2.5 text-sm">
            {t.verify}<span className="text-xs font-normal text-[var(--muted)]">{t.verifySub}</span>
          </Link>
          <Link href="/city" className="btn btn-ghost h-auto flex-col gap-0 py-2.5 text-sm">
            {t.city}<span className="text-xs font-normal text-[var(--muted)]">{t.citySub}</span>
          </Link>
        </div>
      </div>

      <section aria-labelledby="how" className={`mt-12 ${lang === "ko" ? "break-keep" : ""}`}>
        <h2 id="how" className="text-lg font-bold">{t.howTitle}</h2>
        <ol className="mt-4 space-y-4">
          <Step n={1} t={t.step1} />
          <Step n={2} t={t.step2} seal={t.sealed} />
          <Step n={3} t={t.step3} />
        </ol>
      </section>

      <section aria-labelledby="why" className={`mt-12 ${lang === "ko" ? "break-keep" : ""}`}>
        <h2 id="why" className="text-lg font-bold">{t.whyTitle}</h2>
        <dl className="mt-2 divide-y divide-[var(--line)]">
          {t.facts.map(([n, body, src]) => (
            <div key={src} className="grid grid-cols-[minmax(5.5rem,auto)_1fr] gap-3 py-4">
              <dt className="num text-2xl font-extrabold leading-none text-[var(--accent-fg)]">{n}</dt>
              <dd>
                {body}
                <span className="mt-1 block text-sm text-[var(--muted)]">{src}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}

function Step({ n, t: [title, body], seal }: { n: number; t: string[]; seal?: string }) {
  return (
    <li className="flex gap-4">
      <span aria-hidden className="num flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--on-accent)]">{n}</span>
      <div>
        <p className="font-bold">{title}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-[var(--muted)]">{body}</p>
        {seal && <SolanaSeal className="mt-2">{seal}</SolanaSeal>}
      </div>
    </li>
  );
}
