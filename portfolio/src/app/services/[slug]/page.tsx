import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { Section } from "@/components/primitives/Section";
import { Button } from "@/components/primitives/Button";
import { CtaContact } from "@/components/sections/CtaContact";
import { services } from "@/content/services";
import { getWorkBySlug } from "@/lib/work";
import { site } from "@/content/site";
import { ArrowLeft } from "@/components/icons";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

function getService(slug: string) {
  return services.find((s) => s.slug === slug);
}

function describe(blurb: string) {
  return `${blurb} ${site.role} in ${site.location}.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const s = getService(slug);
  if (!s) return {};
  const url = `/services/${s.slug}/`;
  return {
    title: pageTitle(s.seoTitle),
    description: describe(s.blurb),
    alternates: { canonical: url },
    openGraph: { url, title: s.seoTitle, description: describe(s.blurb) },
  };
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const s = getService(slug);
  if (!s) notFound();
  const proofWork = s.proof?.workSlug ? getWorkBySlug(s.proof.workSlug) : undefined;
  const others = services.filter((o) => o.slug !== s.slug);
  const url = `${site.url}/services/${s.slug}/`;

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
        item: `${site.url}/`,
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
              <span className="section-label">service · {site.location}</span>
            </p>
            <h1 className="mt-4 text-h1 text-fg">{s.title}</h1>
            <p className="mt-5 max-w-xl text-fg-2">{s.summary}</p>
            <p className="eyebrow mt-5">
              By{" "}
              <Link href="/" rel="author" className="text-fg-2 underline underline-offset-4 hover:text-fg">
                {site.firstName} {site.lastName}
              </Link>
              , {site.role}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Button href={`mailto:${site.email}`} variant="primary" size="md">
                Write to me
              </Button>
              <Button
                href="/#services"
                variant="ghost"
                size="sm"
                iconLeft={<ArrowLeft size={14} aria-hidden />}
              >
                All services
              </Button>
            </div>
          </div>

          {s.proof && (
            <div className="md:col-span-5">
              <div className="lit p-7">
                <span aria-hidden className="lit-rule mb-5 block" />
                <p className="eyebrow">Shipped</p>
                <p className="mt-2 text-fg-2 leading-snug">{s.proof.label}</p>
                {proofWork && (
                  <Link
                    href={`/work/${proofWork.slug}/`}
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
        eyebrow="scope"
        heading="What the work covers."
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
          {site.hero.sub}
        </p>
      </Section>

      <Section width="wide" eyebrow="also" heading="Other services." className="section-rule">
        <ul className="grid gap-8 md:grid-cols-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={`/services/${o.slug}/`} className="focus-ring group block">
                <h3 className="text-h3 text-fg transition-colors group-hover:text-copper">
                  {o.title}
                </h3>
                <p className="mt-2 text-sm text-fg-2 leading-relaxed">{o.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <CtaContact />
    </div>
  );
}
