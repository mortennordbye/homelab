import Link from "next/link";
import { Section } from "@/components/primitives/Section";
import { Reveal } from "@/components/primitives/Reveal";
import { services } from "@/content/services";
import { services as servicesNo } from "@/content/no/services";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

/**
 * The three service areas, as lit sheets — the same sheet About uses
 * (docs/apps/portfolio/brand/decisions.md §12: everything is an object or a document, a card is
 * neither). Proof links are copper, not green: §2 allows green once per view.
 */
const text: Dict<{
  heading: string;
  description: string;
  readMore: string;
  about: string;
  shipped: string;
  caseStudy: string;
  before: string;
  link: string;
  after: string;
}> = {
  en: {
    heading: "Services I provide.",
    description:
      "Three areas I work in. Each one is grounded in something that has already shipped, with the case study linked underneath it.",
    readMore: "Read more",
    about: "about",
    shipped: "Shipped",
    caseStudy: "Read the case study",
    before: "Open to consulting and platform engagements. To ask about one, ",
    link: "send me a message",
    after: ".",
  },
  no: {
    heading: "Dette kan jeg hjelpe med.",
    description:
      "Hvert av de tre områdene bygger på noe som allerede er levert, og prosjektet er lenket under.",
    readMore: "Les mer",
    about: "om",
    shipped: "Levert",
    caseStudy: "Les om prosjektet",
    before: "Jeg tar gjerne nye oppdrag. ",
    link: "Send meg en melding",
    after: ", så tar vi en prat.",
  },
};

export function ServicesGrid({ lang }: { lang: Lang }) {
  const t = text[lang];
  return (
    <Section
      id="services"
      heading={t.heading}
      description={t.description}
      className="section-rule bg-bg-2/40"
    >
      <div className="grid gap-6 md:grid-cols-3">
        {(lang === "no" ? servicesNo : services).map((s, i) => (
          <Reveal key={s.slug} delay={i * 0.08}>
            <article className="lit flex h-full flex-col p-8">
              <span aria-hidden className="lit-rule mb-6 block" />

              <h3 className="text-h3 text-fg">{s.title}</h3>
              <p className="mt-3 flex-1 text-sm text-fg-2 leading-relaxed">{s.blurb}</p>
              <Link
                href={localePath(lang, `/services/${s.slug}/`)}
                className="focus-ring mt-4 inline-block text-xs text-fg-2 underline underline-offset-4 hover:text-fg"
              >
                {t.readMore}
                <span className="sr-only">
                  {" "}
                  {t.about} {s.title}
                </span>
              </Link>

              {s.proof && (
                <div className="mt-8 border-t border-line pt-5">
                  <p className="eyebrow">{t.shipped}</p>
                  <p className="mt-2 text-sm text-fg-2 leading-snug">{s.proof.label}</p>
                  {s.proof.workSlug && (
                    <Link
                      href={localePath(lang, `/work/${s.proof.workSlug}/`)}
                      className="focus-ring mt-3 inline-block text-xs text-copper underline-offset-4 hover:underline"
                    >
                      {t.caseStudy}
                    </Link>
                  )}
                </div>
              )}
            </article>
          </Reveal>
        ))}
      </div>

      <p className="mt-10 max-w-2xl text-sm text-fg-2 leading-relaxed">
        {t.before}
        {/* Underlined, not colour alone: copper on this body text is 1.1:1, so
            a link inside a sentence needs a second cue (WCAG 1.4.1). */}
        <Link
          href={localePath(lang, "/#contact")}
          className="focus-ring text-copper underline underline-offset-4"
        >
          {t.link}
        </Link>
        {t.after}
      </p>
    </Section>
  );
}
