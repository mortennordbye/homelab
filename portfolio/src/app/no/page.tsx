import Link from "next/link";
import type { Metadata } from "next";
import { Section } from "@/components/primitives/Section";
import { Button } from "@/components/primitives/Button";
import { Tag } from "@/components/primitives/Tag";
import { InlineGlobe } from "@/components/InlineGlobe";
import { ArrowRight } from "@/components/icons";
import { getWorkBySlug } from "@/lib/work";
import { site } from "@/content/site";
import { no } from "@/content/no";
import { services } from "@/content/services";

const languages = { en: "/", nb: "/no/", "x-default": "/" };

export const metadata: Metadata = {
  title: { absolute: no.title },
  description: no.description,
  alternates: { canonical: "/no/", languages },
  openGraph: {
    url: "/no/",
    title: no.title,
    description: no.description,
    locale: "nb_NO",
    alternateLocale: ["en_GB"],
  },
};

const pageJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${site.url}/no/#webpage`,
  url: `${site.url}/no/`,
  name: no.title,
  description: no.description,
  isPartOf: { "@id": `${site.url}/#website` },
  about: { "@id": `${site.url}/#person` },
  inLanguage: "nb-NO",
};

export default function NorwegianPage() {
  const work = no.workSlugs.flatMap((slug) => getWorkBySlug(slug) ?? []);
  return (
    // The root layout owns <html lang="en">, so the Norwegian part declares its
    // own language for screen readers and search engines.
    <div lang="nb">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageJsonLd) }}
      />

      {/* The same room as the front-page hero: globe, grain and the lit line.
          Phones put the globe in the bottom half of the section, so the extra
          bottom padding keeps it clear of the text. */}
      <section className="relative isolate overflow-hidden pt-32 md:pt-40">
        <InlineGlobe />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-grain opacity-[0.18] mix-blend-overlay" />
        <div
          aria-hidden
          className="absolute -z-10 left-0 right-0 top-0 h-px aurora-line opacity-60"
        />
        <div className="mx-auto grid max-w-[var(--container-wide)] grid-cols-12 gap-y-8 md:gap-x-8 px-6 pb-72 md:px-8 md:pb-28">
          <div className="col-span-12 md:col-span-8">
            <p className="eyebrow flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" />
              {no.eyebrow}
            </p>
            <h1 className="mt-8">
              <span className="block text-sm tracking-[0.01em] text-fg-3">
                {site.firstName} {site.lastName}
              </span>
              <span className="mt-2 block text-display-lg text-fg">{no.headline}</span>
            </h1>
            <p className="mt-8 max-w-2xl text-lg text-fg-2 md:text-xl">{no.sub}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
              <Tag variant="paper">CKA</Tag>
              <Tag variant="paper">AZ-305</Tag>
              <Tag variant="paper">AZ-400</Tag>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <Button
                href={`mailto:${site.email}`}
                variant="primary"
                size="lg"
                iconRight={<ArrowRight size={16} aria-hidden />}
              >
                {no.writeToMe}
              </Button>
              <Button href="/" variant="link" lang="en">
                {no.english}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Section
        id="tjenester"
        heading={no.servicesHeading}
        description={no.servicesDescription}
        className="section-rule bg-bg-2/40"
      >
        <div className="grid gap-6 md:grid-cols-3">
          {no.services.map((s) => {
            const proofSlug = getServiceProof(s.slug);
            return (
              <article key={s.slug} className="lit flex h-full flex-col p-8">
                <span aria-hidden className="lit-rule mb-6 block" />
                <h3 className="text-h3 text-fg">{s.title}</h3>
                <p className="mt-3 flex-1 text-sm text-fg-2 leading-relaxed">{s.blurb}</p>
                <Link
                  href={`/services/${s.slug}/`}
                  className="focus-ring mt-4 inline-block text-xs text-fg-2 underline underline-offset-4 hover:text-fg"
                >
                  {no.readMore}
                  <span className="sr-only">: {s.title}</span>
                </Link>
                <div className="mt-8 border-t border-line pt-5">
                  <p className="eyebrow">Levert</p>
                  <p className="mt-2 text-sm text-fg-2 leading-snug">{s.proof}</p>
                  {proofSlug && (
                    <Link
                      href={`/work/${proofSlug}/`}
                      className="focus-ring mt-3 inline-block text-xs text-copper underline-offset-4 hover:underline"
                    >
                      {no.caseStudy}
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </Section>

      <Section
        heading={no.workHeading}
        description={no.workNote}
        className="section-rule"
      >
        <ul className="grid gap-8 md:grid-cols-2">
          {work.map((w) => (
            <li key={w.slug}>
              <Link href={`/work/${w.slug}/`} className="focus-ring group block" lang="en">
                <h3 className="text-h3 text-fg transition-colors group-hover:text-copper">
                  {w.title}
                </h3>
                <p className="mt-2 text-sm text-fg-2 leading-relaxed">{w.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="kontakt" heading={no.contactHeading} className="section-rule">
        <p className="max-w-xl text-fg-2">{no.contactBody}</p>
        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Button
            href={`mailto:${site.email}`}
            variant="primary"
            size="lg"
            iconRight={<ArrowRight size={16} aria-hidden />}
          >
            {no.writeToMe}
          </Button>
          <Button href={`tel:${site.phone}`} variant="link">
            {site.phoneDisplay}
          </Button>
          <Button href={`https://www.linkedin.com/in/${site.linkedin}`} variant="link">
            LinkedIn
          </Button>
        </div>
      </Section>
    </div>
  );
}

function getServiceProof(slug: string) {
  return services.find((s) => s.slug === slug)?.proof?.workSlug;
}
