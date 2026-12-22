import Link from "next/link";
import { openGraph } from "@/lib/open-graph";
import { pageTitle } from "@/lib/page-title";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import { Section } from "@/components/primitives/Section";
import { Button } from "@/components/primitives/Button";
import { CoverImage } from "@/components/work/Gallery";
import { StackTiles } from "@/components/work/StackTiles";
import { ArchitectureSection } from "@/components/work/ArchitectureSection";
import { mdxComponents } from "@/components/work/mdx-components";
import { getAllWork, getWorkBySlug } from "@/lib/work";
import { formatPostDate, getPostsAbout } from "@/lib/posts";
import { site } from "@/content/site";
import { ArrowLeft } from "@/components/icons";
import { pageLang } from "@/lib/page-lang";
import { HTML_LANG, localePath, type Dict, type Lang } from "@/lib/i18n";

type Params = { params: Promise<{ lang: string; slug: string }> };

const text: Dict<{
  client: string;
  homelab: string;
  caseStudy: string;
  by: string;
  allWork: string;
  role: string;
  clientLabel: string;
  period: string;
  results: string;
  shipped: string;
  architecture: string;
  fits: string;
  fitsHint: string;
  writeUp: string;
  howItWent: string;
  onBlog: string;
  writtenAbout: string;
  cover: string;
}> = {
  en: {
    client: "client",
    homelab: "homelab",
    caseStudy: "case study",
    by: "By",
    allWork: "All work",
    role: "Role",
    clientLabel: "Client",
    period: "Period",
    results: "results",
    shipped: "What shipped.",
    architecture: "architecture",
    fits: "How it fits together.",
    fitsHint:
      "Hover a node to highlight its connections. Click one to read what it does and why it is there.",
    writeUp: "the write-up",
    howItWent: "How it went.",
    onBlog: "on the blog",
    writtenAbout: "Written about this.",
    cover: "cover",
  },
  no: {
    client: "kundeoppdrag",
    homelab: "homelab",
    caseStudy: "prosjekt",
    by: "Av",
    allWork: "Alle prosjekter",
    role: "Rolle",
    clientLabel: "Kunde",
    period: "Periode",
    results: "resultater",
    shipped: "Dette ble levert.",
    architecture: "arkitektur",
    fits: "Slik henger det sammen.",
    fitsHint:
      "Hold pekeren over en boks for å se hva den er koblet til. Klikk for å lese hva den gjør og hvorfor den er der.",
    writeUp: "gjennomgangen",
    howItWent: "Slik gikk det.",
    onBlog: "på bloggen",
    writtenAbout: "Skrevet om dette.",
    cover: "omslag",
  },
};

export function generateStaticParams() {
  return getAllWork().map((w) => ({ slug: w.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const lang = await pageLang(params);
  const { slug } = await params;
  const w = getWorkBySlug(slug, lang);
  if (!w) return {};
  const path = `/work/${w.slug}/`;
  const url = localePath(lang, path);
  return {
    title: pageTitle(w.title),
    description: w.summary,
    alternates: {
      canonical: url,
      languages: { en: path, nb: localePath("no", path), "x-default": path },
      // The Markdown copy is English.
      ...(lang === "en" ? { types: { "text/markdown": `/work/${w.slug}.md` } } : {}),
    },
    openGraph: openGraph(lang, {
      type: "article",
      url,
      title: w.title,
      description: w.summary,
      images: [w.cover],
    }),
  };
}

export default async function WorkDetailPage({ params }: Params) {
  const lang: Lang = await pageLang(params);
  const { slug } = await params;
  const w = getWorkBySlug(slug, lang);
  if (!w) notFound();
  const t = text[lang];
  const pageUrl = `${site.url}${localePath(lang, `/work/${w.slug}/`)}`;
  const posts = getPostsAbout(w.slug, lang);

  // CreativeWork, not Article: these pages carry no publication date, and
  // `period` is when the engagement ran, not when the write-up was published.
  // Article without datePublished is ineligible anyway, so claim the type the
  // page can actually support.
  const workJsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": `${pageUrl}#case-study`,
    mainEntityOfPage: pageUrl,
    name: w.title,
    headline: w.title,
    description: w.summary,
    image: `${site.url}${w.cover}`,
    author: {
      "@type": "Person",
      "@id": `${site.url}/#person`,
      name: `${site.firstName} ${site.lastName}`,
      url: site.url,
    },
    publisher: { "@id": `${site.url}/#person` },
    isPartOf: { "@id": `${site.url}/#website` },
    inLanguage: HTML_LANG[lang],
    about: w.stack,
    temporalCoverage: w.period,
  };

  // Two levels, not three: there is no /work index route to point a middle
  // crumb at, and the visible "All work" link goes to a homepage fragment.
  // A crumb pointing at a fragment is not a page, so it does not get one.
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${pageUrl}#breadcrumb`,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: `${site.firstName} ${site.lastName}`,
        item: `${site.url}${localePath(lang, "/")}`,
      },
      { "@type": "ListItem", position: 2, name: w.title },
    ],
  };

  return (
    // Halved section padding for this route only; the two-column hero keeps
    // meta + stack on the fold instead of pushing the body down.
    <main
      className="pt-20 [--space-section-y:clamp(2.5rem,5vw,4.5rem)]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(workJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {/* 1. Header — title left, meta + stack right */}
      <Section width="wide">
        <div className="grid gap-12 md:grid-cols-12 md:gap-16">
          <div className="md:col-span-7">
            {/* The brass rule, not the bare .eyebrow. Every other page and
                section on the site opens with it, and a case study was the one
                place that did not — including against its own two headed
                sections further down. */}
            <p>
              <span className="section-label">
                {w.kind === "professional" ? t.client : t.homelab} · {t.caseStudy}
              </span>
            </p>
            <h1 className="mt-4 text-h1 text-fg">{w.title}</h1>
            <p className="mt-5 max-w-xl text-fg-2">{w.summary}</p>
            <p className="eyebrow mt-5">
              {t.by}{" "}
              <Link href={localePath(lang, "/")} rel="author" className="text-fg-2 hover:text-fg">
                {site.firstName} {site.lastName}
              </Link>
            </p>
            <div className="mt-8">
              <Button
                href={localePath(lang, "/#portfolio")}
                variant="ghost"
                size="sm"
                iconLeft={<ArrowLeft size={14} aria-hidden />}
              >
                {t.allWork}
              </Button>
            </div>
          </div>

          <aside className="md:col-span-5">
            <dl className="grid gap-5 sm:grid-cols-3 md:grid-cols-1 md:gap-4">
              <Row label={t.role}>{w.role}</Row>
              <Row label={t.clientLabel}>{w.client}</Row>
              <Row label={t.period}>{w.period}</Row>
            </dl>
            <div className="mt-6 border-t border-line pt-2">
              <StackTiles stack={w.stack} />
            </div>
          </aside>
        </div>
      </Section>

      {/* 2. Outcomes — lit sheets, one per outcome */}
      {w.outcomes && w.outcomes.length > 0 && (
        <Section
          width="wide"
          eyebrow={t.results}
          heading={t.shipped}
          className="section-rule bg-bg-2/40"
        >
          {/* Was a `gap-px` grid over `bg-line`, faking dividers with the
              container's own background. Four outcomes in three columns leaves
              two empty cells, and the gutter colour filled them as a slab. A
              plain gap between lit sheets cannot do that, and §12 wanted the
              card grid converted anyway — the /01 counters go with it. */}
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {w.outcomes.map((o, i) => (
              <li key={i} className="lit p-5">
                <div className="lit-rule mb-4" />
                <p className="text-sm text-fg-2 leading-snug">{o}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* 3. Architecture — interactive diagram in its own section */}
      {w.arch && (
        <Section
          width="wide"
          eyebrow={t.architecture}
          heading={t.fits}
          description={t.fitsHint}
          className="section-rule"
        >
          <ArchitectureSection arch={w.arch} lang={lang} />
        </Section>
      )}

      {/* Static cover image fallback for case studies without arch data */}
      {!w.arch && w.cover && (
        <Section width="wide" className="section-rule">
          <CoverImage src={w.cover} title={w.title} alt={`${w.title} · ${t.cover}`} />
        </Section>
      )}

      {/* 4. The write-up, as a sheet of paper on the desk.

          It was a 65ch column centred in the viewport, so the reading edge
          jumped about 340px right of every edge above it and the page stopped
          being the same page. It is now the fourth material instead: §12 has
          it that everything is either an object or a document, and §13 settled
          that the object is the way to the artifact while reading happens in
          the document. The shelf is the object; this is what you opened.

          Left-aligned in the wide container with its own measure, so the sheet
          sets the line length without moving the edge. */}
      <Section
        width="wide"
        eyebrow={t.writeUp}
        heading={t.howItWent}
        className="section-rule"
      >
        <article className="sheet max-w-[47rem] px-8 py-10 md:px-16 md:py-14">
          <p className="paper-head">
            {w.title} · {t.caseStudy}
          </p>
          <div className="paper-prose mt-7">
            <MDXRemote source={w.body} components={mdxComponents} />
          </div>
        </article>
      </Section>

      {/* Built from the posts' draws_on, so the link is written once, on the post. */}
      {posts.length > 0 && (
        <Section width="wide" eyebrow={t.onBlog} heading={t.writtenAbout} className="section-rule">
          <ul className="grid max-w-[47rem] gap-8">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link
                  href={localePath(lang, `/blog/${p.slug}/`)}
                  prefetch={false}
                  className="focus-ring group block"
                >
                  <p className="eyebrow">
                    <time dateTime={p.date}>{formatPostDate(p.date, "short", lang)}</time> · {p.minutes} min
                  </p>
                  <h3
                    lang={lang === "no" && p.lang === "en" ? "en" : undefined}
                    className="mt-2 text-h3 text-fg leading-tight transition-colors group-hover:text-copper"
                  >
                    {p.title}
                  </h3>
                  <p lang={lang === "no" && p.lang === "en" ? "en" : undefined} className="mt-2 text-sm text-fg-2 leading-relaxed">
                    {p.description}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </main>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1.5 text-fg">{children}</dd>
    </div>
  );
}
