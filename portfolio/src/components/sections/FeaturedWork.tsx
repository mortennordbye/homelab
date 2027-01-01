import Link from "next/link";
import { Section } from "@/components/primitives/Section";
import { Reveal } from "@/components/primitives/Reveal";
import { WorkCardCover } from "@/components/work/WorkCardCover";
import { WorkShelf, type ShelfItem } from "@/components/work/WorkShelf";
import { ShelfStamp } from "@/components/work/ShelfStamp";
import type { WorkMeta } from "@/lib/work";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

// The measurement line carries this many stack entries; a spec line, not
// chips, so the rest is simply not printed rather than counted.
const STACK_LIMIT = 4;

// Entries shown per shelf before the reader asks for the rest.
const ABOVE_THE_FOLD = 3;

const SHELVES = ["professional", "homelab"] as const;

const text: Dict<{
  heading: string;
  description: string;
  shelfHint: string;
  shelves: Record<(typeof SHELVES)[number], string>;
  more: (n: number) => string;
  fewer: string;
}> = {
  en: {
    heading: "Portfolio.",
    description:
      "Selected case studies from client engagements and the homelab. Each one carries the design rationale, the trade-offs, and what shipped.",
    shelfHint: "Pull a volume off the shelf to open it.",
    shelves: { professional: "Client engagements", homelab: "Homelab" },
    more: (n) => `Show ${n} more ${n === 1 ? "project" : "projects"}`,
    fewer: "Show fewer",
  },
  no: {
    heading: "Prosjekter.",
    description:
      "Et utvalg fra kundeoppdrag og fra homelaben min. Hvert prosjekt viser hvorfor løsningen ble som den ble, hva som ble valgt bort og hva som ble levert.",
    shelfHint: "Ta et bind ut av hylla for å åpne det.",
    shelves: { professional: "Kundeoppdrag", homelab: "Homelab" },
    more: (n) => `Vis ${n} ${n === 1 ? "prosjekt" : "prosjekter"} til`,
    fewer: "Vis færre",
  },
};

function shelfItem({ slug, title, kind, client, period, summary, stack, arch }: WorkMeta): ShelfItem {
  return {
    slug, title, kind, client, period, summary, stack,
    arch: arch && { ...arch, nodes: arch.nodes.map((n) => ({ ...n, detail: undefined })) },
  };
}

/** The list entries of one shelf. `from` continues the numbering past the fold. */
function entries(items: WorkMeta[], lang: Lang, from = 0) {
  return items.map((w, i) => (
    <Reveal key={w.slug} delay={i * 0.06} as="li">
      <Link
        href={localePath(lang, `/work/${w.slug}/`)}
        className="focus-ring group flex flex-col gap-5 py-8 md:flex-row md:items-center md:gap-8"
      >
        <span className="font-mono text-xs text-fg-3 md:w-8 md:shrink-0">
          {String(from + i + 1).padStart(2, "0")}
        </span>

        {/* The cover as a mounted print, like the blog covers:
            paper border, contact shadow, no bounding card. */}
        <figure className="print relative w-full shrink-0 md:w-64">
          <div className="relative aspect-[16/9] overflow-hidden">
            <WorkCardCover work={w} lang={lang} />
          </div>
        </figure>

        <div className="flex-1">
          <h4 className="text-h2 text-fg transition-colors group-hover:text-copper">
            {w.title}
          </h4>
          <p className="mt-2 max-w-2xl text-fg-2">{w.summary}</p>
          <p className="mt-3 font-mono text-xs text-fg-3">
            {[w.period, ...w.stack.slice(0, STACK_LIMIT)].join(" · ")}
          </p>
        </div>
      </Link>
    </Reveal>
  ));
}

/**
 * The portfolio, as a bookcase; the client/homelab split is the two shelves.
 * The list underneath must stay: it is what phones and reduced-motion
 * visitors get, and the only crawlable links to the case studies from this
 * page — a canvas has no anchors in it.
 */
export function FeaturedWork({ items, lang }: { items: WorkMeta[]; lang: Lang }) {
  const t = text[lang];
  return (
    <Section
      id="portfolio"
      heading={t.heading}
      description={
        <>
          {t.description}
          {/* Only where the shelf itself is shown; see `bleed`. */}
          <span className="hidden lg:inline motion-reduce:lg:hidden"> {t.shelfHint}</span>
        </>
      }
      bleed={
        <>
          <div className="hidden lg:block motion-reduce:lg:hidden">
            <WorkShelf items={items.map(shelfItem)} lang={lang} />
          </div>
          <div className="px-6 lg:mt-10 motion-reduce:lg:mt-0">
            <div className="mx-auto max-w-[var(--container-wide)]">
              <ShelfStamp items={items} lang={lang} />
            </div>
          </div>
        </>
      }
    >
      <div className="lg:hidden motion-reduce:lg:block">
        {SHELVES.map((kind) => {
          const shelf = items.filter((w) =>
            kind === "homelab" ? w.kind === "homelab" : w.kind !== "homelab",
          );
          if (!shelf.length) return null;
          const rest = shelf.slice(ABOVE_THE_FOLD);
          return (
            <section key={kind} className="mb-14 last:mb-0">
              <h3 className="mb-1 font-mono text-xs uppercase tracking-[0.18em] text-fg-3">
                {t.shelves[kind]}
              </h3>
              <ul className="divide-y divide-line border-y border-line">
                {entries(shelf.slice(0, ABOVE_THE_FOLD), lang)}
              </ul>
              {/* A <details>, like the fold on the CV: no client JS, and the
                  links stay in the DOM for crawlers. */}
              {rest.length > 0 && (
                <details className="group/fold [&_summary::-webkit-details-marker]:hidden">
                  <summary className="focus-ring mt-8 flex cursor-pointer list-none justify-center">
                    <span className="inline-flex items-center gap-3 rounded-[2px] border border-fg px-5 py-3.5 font-mono text-xs uppercase tracking-[0.14em] text-fg transition-colors hover:border-copper hover:text-copper">
                      <span className="group-open/fold:hidden">{t.more(rest.length)}</span>
                      <span className="hidden group-open/fold:inline">{t.fewer}</span>
                    </span>
                  </summary>
                  <ul className="mt-8 divide-y divide-line border-y border-line">
                    {entries(rest, lang, ABOVE_THE_FOLD)}
                  </ul>
                </details>
              )}
            </section>
          );
        })}
      </div>
    </Section>
  );
}
