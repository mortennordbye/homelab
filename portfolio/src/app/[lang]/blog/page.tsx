import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import { Section } from "@/components/primitives/Section";
import { BlogIndexMotion } from "@/components/blog/BlogIndexMotion";
import { PostPrint, ToolMark, toolColour } from "@/components/blog/PostPrint";
import { BLOG_TOOLS, BLOG_TOOL_KEYS } from "@/content/blog-tools";
import { formatPostDate, getAllPosts, getNextDraft, type Post } from "@/lib/posts";
import { site } from "@/content/site";
import "./blog-index.css";
import { pageLang, type LangParams } from "@/lib/page-lang";
import { HTML_LANG, localePath, type Dict, type Lang } from "@/lib/i18n";

const text: Dict<{
  title: string;
  description: string;
  label: string;
  h1: [string, string, string];
  ledeBefore: string;
  ledeLink: string;
  ledeAfter: string;
  posts: string;
  words: string;
  since: string;
  filterGroup: string;
  filter: string;
  byDate: string;
  next: string;
  firstPost: string;
  feed: string;
  feedTitle: string;
}> = {
  en: {
    title: "Blog",
    description:
      "Notes from running Kubernetes at home and at customers: network policy, observability, ingress migrations, Azure WAF and prompting. Every example is a real file.",
    label: "blog",
    h1: ["Notes from", "the ", "platform."],
    ledeBefore: "What I learn running Kubernetes at home and at customers. Every example is a real file in the",
    ledeLink: "Homelab repo",
    ledeAfter: ".",
    posts: "posts",
    words: "words",
    since: "since",
    filterGroup: "Filter posts by tool",
    filter: "Filter",
    byDate: "Posts by date",
    next: "Next · in the press",
    firstPost: "first post",
    feed: "RSS feed",
    feedTitle: "blog",
  },
  no: {
    title: "Blogg",
    description:
      "Notater fra drift av Kubernetes hjemme og hos kunder. Nettverkspolicyer, overvåking, ingress-migreringer, Azure WAF og prompting. Alle eksemplene er ekte filer.",
    label: "blogg",
    h1: ["Notater fra", "", "plattformen."],
    ledeBefore: "Det jeg lærer av å drifte Kubernetes hjemme og hos kunder. Alle eksemplene er ekte filer i",
    ledeLink: "Homelab-repoet",
    ledeAfter: ".",
    posts: "innlegg",
    words: "ord",
    since: "siden",
    filterGroup: "Filtrer innlegg etter verktøy",
    filter: "Filter",
    byDate: "Innlegg etter dato",
    next: "Neste · i trykken",
    firstPost: "første innlegg",
    feed: "RSS-feed",
    feedTitle: "blogg",
  },
};

const NUMBER_LOCALE: Record<Lang, string> = { en: "en-GB", no: "nb-NO" };

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await pageLang(params);
  const t = text[lang];
  return {
    title: t.title,
    description: t.description,
    alternates: {
      canonical: localePath(lang, "/blog/"),
      languages: { en: "/blog/", nb: "/no/blog/", "x-default": "/blog/" },
    },
  };
}

/**
 * The posts as lit prints on a timeline, newest at the top. Every post, title
 * and description is in the HTML and works without JavaScript; BlogIndexMotion
 * adds the light, the tilt, the filter and the living covers on top.
 * Rules and history: docs/apps/portfolio/brand/decisions.md (logbook, /blog).
 */
export default async function BlogIndexPage({ params }: LangParams) {
  const lang: Lang = await pageLang(params);
  const t = text[lang];
  const posts = getAllPosts(lang);
  const next = getNextDraft(lang);
  const blogUrl = `${site.url}${localePath(lang, "/blog/")}`;
  const words = posts.reduce((n, p) => n + p.words, 0);
  const first = posts.at(-1);
  const tools = BLOG_TOOL_KEYS.filter((k) => posts.some((p) => p.tools.includes(k)));

  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${blogUrl}#blog`,
    url: blogUrl,
    name: `${site.firstName} ${site.lastName}, ${t.feedTitle}`,
    inLanguage: HTML_LANG[lang],
    author: { "@id": `${site.url}/#person` },
    blogPost: posts.map((p) => ({ "@id": `${site.url}${localePath(lang, `/blog/${p.slug}/`)}#post` })),
  };

  const index = new Map(posts.map((p, i) => [p.slug, i]));

  return (
    <main className="bi pt-20" data-blog-index>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(blogJsonLd) }} />
      <div className="bi-lamp" aria-hidden />
      <Section width="wide">
        <header className="bi-mast">
          <div>
            <p>
              <span className="section-label">{t.label}</span>
            </p>
            <h1 className="bi-h1" aria-label={`${t.h1[0]} ${t.h1[1]}${t.h1[2]}`}>
              <span aria-hidden>
                {letters(t.h1[0], 0)}
                <br />
                {letters(t.h1[1], t.h1[0].length)}
                <em className="bi-ch" style={delay(t.h1[0].length + t.h1[1].length)}>
                  {t.h1[2]}
                </em>
              </span>
            </h1>
            <p className="bi-lede">
              {t.ledeBefore}{" "}
              <a
                href="https://github.com/mortennordbye/Homelab"
                className="focus-ring text-fg underline decoration-copper underline-offset-[5px] hover:text-copper"
              >
                {t.ledeLink}
              </a>
              {t.ledeAfter}
            </p>
          </div>
          <dl className="bi-counters">
            <div>
              <dd data-count={posts.length}>{posts.length}</dd>
              <dt>{t.posts}</dt>
            </div>
            <div>
              <dd data-count={words}>{words.toLocaleString(NUMBER_LOCALE[lang])}</dd>
              <dt>{t.words}</dt>
            </div>
            {first && (
              <div>
                <dd>{first.date.slice(0, 4)}</dd>
                <dt>{t.since}</dt>
              </div>
            )}
          </dl>
        </header>
        <div className="bi-rule" aria-hidden />

        <div className="bi-chips" role="group" aria-label={t.filterGroup}>
          <span className="eyebrow">{t.filter}</span>
          {tools.map((k) => (
            <button key={k} type="button" className="bi-chip" data-tool={k} aria-pressed="false" style={toolColour(BLOG_TOOLS[k])}>
              <ToolMark tool={BLOG_TOOLS[k]} className="bi-chip-mark" />
              {BLOG_TOOLS[k].name}
            </button>
          ))}
        </div>

        <section className="bi-tl" aria-label={t.byDate}>
          <div className="bi-spine" aria-hidden>
            <span className="bi-fill" />
            <span className="bi-spark" />
          </div>
          {next && (
            <div className="bi-next">
              <p className="eyebrow bi-next-k">{t.next}</p>
              <p className="bi-next-t" data-type>
                {next.title}
              </p>
              <span className="bi-ndot" aria-hidden />
            </div>
          )}
          {groupByYear(posts).map(([year, list]) => (
            <div key={year} className="bi-yeargroup">
              <h2 className="bi-year">{year}</h2>
              <div className="bi-cols">
                {[0, 1].map((side) => (
                  <div key={side} className={side ? "bi-col bi-col--r" : "bi-col bi-col--l"}>
                    {list
                      .filter((_, i) => i % 2 === side)
                      .map((p) => (
                        <PostPrint
                          key={p.slug}
                          post={p}
                          order={index.get(p.slug)!}
                          total={posts.length}
                          thread
                          eager={index.get(p.slug)! < 2}
                          lang={lang}
                        />
                      ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {first && (
            <p className="bi-end eyebrow">
              {formatPostDate(first.date, "short", lang)} · {t.firstPost}
            </p>
          )}
        </section>

        <p className="bi-foot eyebrow">
          <span>
            {posts.length} {t.posts} · {words.toLocaleString(NUMBER_LOCALE[lang])} {t.words}
            {first && (
              <>
                {" "}
                · {t.since} {formatPostDate(first.date, "short", lang)}
              </>
            )}
          </span>
          <a href={localePath(lang, "/blog/index.xml")} className="focus-ring hover:text-copper">
            {t.feed}
          </a>
        </p>
      </Section>
      <BlogIndexMotion />
    </main>
  );
}

const delay = (i: number) => ({ animationDelay: `${0.15 + i * 0.045}s` }) as CSSProperties;

function letters(text: string, start: number): ReactNode[] {
  let i = start;
  return [...text].map((ch, k) =>
    ch === " " ? (
      " "
    ) : (
      <span key={k} className="bi-ch" style={delay(i++)}>
        {ch}
      </span>
    ),
  );
}

function groupByYear(posts: Post[]): [string, Post[]][] {
  const map = new Map<string, Post[]>();
  for (const p of posts) {
    const y = p.date.slice(0, 4);
    map.set(y, [...(map.get(y) ?? []), p]);
  }
  return [...map.entries()];
}
