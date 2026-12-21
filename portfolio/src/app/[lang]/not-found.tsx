"use client";

import Link from "next/link";
import { usePagePath } from "@/lib/use-page-path";
import type { Dict, Lang } from "@/lib/i18n";

const text: Dict<{ slip: string; lead: string; body: string; requested: string; back: string }> = {
  en: {
    slip: "Not found — return slip",
    lead: "The page you asked for is not in the collection.",
    body: "It may have been removed, or it may never have existed. The whole site lives at the front page.",
    requested: "requested",
    back: "→ return to the front page",
  },
  no: {
    slip: "Ikke funnet · returlapp",
    lead: "Siden du ba om, finnes ikke i samlingen.",
    body: "Den kan ha blitt fjernet, eller kanskje den aldri har eksistert. Alt innholdet ligger på forsiden.",
    requested: "forespurt",
    back: "→ tilbake til forsiden",
  },
};

// The 404 as a librarian's return slip: a small piece of card stock on the
// desk, with the failed URL written on its ruled line. No green — a dead end
// has not earned the lamp.
export default function NotFound() {
  const pathname = usePagePath();
  // A layout param does not reach not-found, so the language comes from the URL.
  const lang: Lang = /^\/no(\/|$)/.test(pathname ?? "") ? "no" : "en";
  const t = text[lang];

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-5 md:px-8">
      <div className="card-stock max-w-sm -rotate-[0.6deg] p-7">
        <p className="border-b-2 border-[color:var(--paper-ink)] pb-2 font-mono text-[0.6rem] tracking-[0.18em] text-[color:var(--paper-ink-3)] uppercase">
          {t.slip}
        </p>
        <p className="mt-4 text-lg leading-snug text-[color:var(--paper-ink)]">
          {t.lead}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[color:var(--paper-ink-2)]">
          {t.body}
        </p>
        <p className="mt-5 truncate border-b border-[color:var(--paper-ink-3)] pb-1 font-mono text-[0.68rem] text-[color:var(--paper-ink-3)]">
          {t.requested} · {pathname}
        </p>
        <Link
          href={lang === "no" ? "/no/" : "/"}
          className="focus-ring mt-5 inline-block font-mono text-[0.72rem] tracking-[0.06em] text-[color:var(--paper-ink-2)] underline underline-offset-4 hover:text-[color:var(--paper-ink)]"
        >
          {t.back}
        </Link>
      </div>
    </div>
  );
}
