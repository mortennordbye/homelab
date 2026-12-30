import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { openGraph } from "@/lib/open-graph";
import { pageTitle } from "@/lib/page-title";
import { Section } from "@/components/primitives/Section";
import { Button } from "@/components/primitives/Button";
import { CtaContact } from "@/components/sections/CtaContact";
import { services } from "@/content/services";
import { services as servicesNo } from "@/content/no/services";
import { siteNo } from "@/content/no/site";
import { HTML_LANG, localePath, type Dict, type Lang } from "@/lib/i18n";
import { pageLang } from "@/lib/page-lang";
import { getWorkBySlug } from "@/lib/work";
import { site } from "@/content/site";
import { ArrowLeft } from "@/components/icons";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

type Params = { params: Promise<{ lang: string; slug: string }> };

const list = (lang: Lang) => (lang === "no" ? servicesNo : services);

function getService(slug: string, lang: Lang) {
  return list(lang).find((s) => s.slug === slug);
}

const text: Dict<{
  place: string;
  label: string;
  by: string;
  write: string;
  all: string;
  shipped: string;
  scope: string;
  covers: string;
  experience: string;
  engagements: string;
  customers: string;
  also: string;
  others: string;
}> = {
  en: {
    place: `in ${site.location}`,
    label: `service · ${site.location}`,
    by: "By",
    write: "Write to me",
    all: "All services",
    shipped: "Shipped",
    scope: "scope",
    covers: "What the work covers.",
    experience: "experience",
    engagements: "Relevant engagements.",
    customers:
      "I take on work in the private and public sector, in Oslo and remotely. My customers have been large organisations in sectors such as transport, healthcare and aviation. Engagements run through Nimtech, where I am employed as a Senior Platform Engineer.",
    also: "also",
    others: "Other services.",
  },
  no: {
    place: "i Oslo",
    label: "tjeneste · Oslo",
    by: "Av",
    write: "Skriv til meg",
    all: "Alle tjenester",
    shipped: "Levert",
    scope: "omfang",
    covers: "Hva arbeidet omfatter.",
    experience: "erfaring",
    engagements: "Relevante oppdrag.",
    customers:
      "Jeg tar oppdrag i privat og offentlig sektor, i Oslo og remote. Kundene har vært store virksomheter innen blant annet transport, helse og luftfart. Innleie går gjennom Nimtech, og der er jeg ansatt som Senior Platform Engineer.",
    also: "også",
    others: "Andre tjenester.",
  },
};

function describe(blurb: string, lang: Lang) {
  return `${blurb} ${site.role} ${text[lang].place}.`;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const lang = await pageLang(params);
  const { slug } = await params;
  const s = getService(slug, lang);
  if (!s) return {};
  const path = `/services/${s.slug}/`;
  const url = localePath(lang, path);
  return {
    title: pageTitle(s.seoTitle),
    description: describe(s.blurb, lang),
    alternates: {
      canonical: url,
      languages: { en: path, nb: localePath("no", path), "x-default": path },
      ...(lang === "en" ? { types: { "text/markdown": `/services/${s.slug}.md` } } : {}),
    },
    openGraph: openGraph(lang, { url, title: s.seoTitle, description: describe(s.blurb, lang) }),
  };
}

export default async function ServicePage({ params }: Params) {
  const lang = await pageLang(params);
  const { slug } = await params;
  const s = getService(slug, lang);
  if (!s) notFound();
  const t = text[lang];
  const proofWork = s.proof?.workSlug ? getWorkBySlug(s.proof.workSlug, lang) : undefined;
  const others = list(lang).filter((o) => o.slug !== s.slug);
  const url = `${site.url}${localePath(lang, `/services/${s.slug}/`)}`;

  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    url,
    name: s.title,
    serviceType: s.title,
    description: s.summary,
    provider: { "@id": `${site.url}/#person` },
    areaServed: { "@type": "Country", name: "Norway" },
    availableLanguage: ["nb", "en"],
    inLanguage: HTML_LANG[lang],
  };

  // Two levels: the services list is a homepage fragment, not a page.
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: `${site.firstName} ${site.lastName}`,
        item: `${site.url}${localePath(lang, "/")}`,
      },
      { "@type": "ListItem", position: 2, name: s.title },
    ],
  };

  return (
    <div className="pt-20 [--space-section-y:clamp(2.5rem,5vw,4.5rem)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <Section width="wide">
        <div className="grid gap-12 md:grid-cols-12 md:gap-16">
          <div className="md:col-span-7">
            <p>
              <span className="section-label">{t.label}</span>
            </p>
            <h1 className="mt-4 text-h1 text-fg">{s.title}</h1>
            <p className="mt-5 max-w-xl text-fg-2">{s.summary}</p>
            <p className="eyebrow mt-5">
              {t.by}{" "}
              <Link href={localePath(lang, "/")} rel="author" className="text-fg-2 underline underline-offset-4 hover:text-fg">
                {site.firstName} {site.lastName}
              </Link>
              , {site.role}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Button href={`mailto:${site.email}`} variant="primary" size="md">
                {t.write}
              </Button>
              <Button
                href={localePath(lang, "/#services")}
                variant="ghost"
                size="sm"
                iconLeft={<ArrowLeft size={14} aria-hidden />}
              >
                {t.all}
              </Button>
            </div>
          </div>

          {s.proof && (
            <div className="md:col-span-5">
              <div className="lit p-7">
                <span aria-hidden className="lit-rule mb-5 block" />
                <p className="eyebrow">{t.shipped}</p>
                <p className="mt-2 text-fg-2 leading-snug">{s.proof.label}</p>
                {proofWork && (
                  <Link
                    href={localePath(lang, `/work/${proofWork.slug}/`)}
                    className="focus-ring mt-4 inline-block text-sm text-copper underline underline-offset-4"
                  >
                    {proofWork.title}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </Section>

      <Section
        width="wide"
        eyebrow={t.scope}
        heading={t.covers}
        className="section-rule bg-bg-2/40"
      >
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {s.bullets.map((b) => (
            <li key={b} className="lit p-5">
              <div className="lit-rule mb-4" />
              <p className="text-sm text-fg-2 leading-snug">{b}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-2xl text-sm text-fg-2 leading-relaxed">
          {(lang === "no" ? siteNo : site).hero.sub}
        </p>
      </Section>

      {s.engagements && (
        <Section width="wide" eyebrow={t.experience} heading={t.engagements} className="section-rule">
          <p className="max-w-2xl text-fg-2 leading-relaxed">{t.customers}</p>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {s.engagements.items.map((e) => (
              <li key={e.workSlug}>
                <Link href={localePath(lang, `/work/${e.workSlug}/`)} className="focus-ring group block">
                  <h3 className="text-h3 text-fg transition-colors group-hover:text-copper">
                    {getWorkBySlug(e.workSlug, lang)?.title}
                  </h3>
                  <p className="mt-2 text-sm text-fg-2 leading-relaxed">{e.text}</p>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-10 max-w-2xl text-sm text-fg-2 leading-relaxed">{s.engagements.certs}</p>
        </Section>
      )}

      <Section width="wide" eyebrow={t.also} heading={t.others} className="section-rule">
        <ul className="grid gap-8 md:grid-cols-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={localePath(lang, `/services/${o.slug}/`)} className="focus-ring group block">
                <h3 className="text-h3 text-fg transition-colors group-hover:text-copper">
                  {o.title}
                </h3>
                <p className="mt-2 text-sm text-fg-2 leading-relaxed">{o.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <CtaContact lang={lang} />
    </div>
  );
}
