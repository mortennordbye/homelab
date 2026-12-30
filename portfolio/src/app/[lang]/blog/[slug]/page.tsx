import Link from "next/link";
import { openGraph } from "@/lib/open-graph";
import { pageTitle } from "@/lib/page-title";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { compileMDX } from "next-mdx-remote/rsc";
import { Section } from "@/components/primitives/Section";
import { postComponentsFor } from "@/components/blog/post-components";
import { postMdxOptions } from "@/lib/post-mdx";
import {
  formatPostDate,
  getAdjacentPosts,
  getAllPosts,
  getNextDraft,
  getPostBySlug,
  getRelatedPosts,
  topicTags,
} from "@/lib/posts";
import type { PostHeading } from "@/lib/post-headings";
import { postAppearanceBoot } from "@/lib/post-appearance";
import { PostPrintGrid, ToolMark, toolColour } from "@/components/blog/PostPrint";
import { PostToc, PostTocFolded } from "@/components/blog/PostToc";
import { ReadingProgress } from "@/components/blog/ReadingProgress";
import { PostZoom } from "@/components/blog/PostZoom";
import { PostAppearanceSync } from "@/components/blog/PostAppearanceSync";
import { CopyButton } from "@/components/blog/CopyButton";
import { Comments } from "@/components/blog/Comments";
import { BLOG_TOOLS, isBlogTool } from "@/content/blog-tools";
import { getWorkBySlug } from "@/lib/work";
import { site } from "@/content/site";
import "@/app/[lang]/blog/post.css";
import { pageLang } from "@/lib/page-lang";
import { HTML_LANG, localePath, type Dict, type Lang } from "@/lib/i18n";

type Params = { params: Promise<{ lang: string; slug: string }> };

const text: Dict<{
  home: string;
  blog: string;
  minRead: string;
  words: string;
  by: string;
  drawsOn: string;
  tags: string;
  source: string;
  writtenBy: string;
  bio: string;
  share: string;
  keepReading: string;
  previous: string;
  next: string;
  firstPost: string;
  newest: string;
  outOn: (title: string, date: string) => string;
  comments: string;
  more: string;
  moreHint: string;
  allPosts: string;
  inEnglish: string;
}> = {
  en: {
    home: "Home",
    blog: "Blog",
    minRead: "min read",
    words: "words",
    by: "By",
    drawsOn: "Draws on",
    tags: "Tags",
    source: "source on GitHub",
    writtenBy: "Written by",
    bio: "I write about Kubernetes, infrastructure, and making things work.",
    share: "Share",
    keepReading: "Keep reading",
    previous: "← Previous",
    next: "Next →",
    firstPost: "The first post.",
    newest: "The newest post.",
    outOn: (title, date) => `The newest post. ${title} is out on ${date}.`,
    comments: "Comments",
    more: "More from the blog.",
    moreHint: "Posts that share a tool with this one come first.",
    allPosts: "All posts",
    inEnglish: "",
  },
  no: {
    home: "Hjem",
    blog: "Blogg",
    minRead: "min lesetid",
    words: "ord",
    by: "Av",
    drawsOn: "Bygger på",
    tags: "Stikkord",
    source: "kilden på GitHub",
    writtenBy: "Skrevet av",
    bio: "Jeg skriver om Kubernetes, infrastruktur og det å få ting til å fungere.",
    share: "Del",
    keepReading: "Les videre",
    previous: "← Forrige",
    next: "Neste →",
    firstPost: "Det første innlegget.",
    newest: "Det nyeste innlegget.",
    outOn: (title, date) => `Det nyeste innlegget. ${title} kommer ${date}.`,
    comments: "Kommentarer",
    more: "Mer fra bloggen.",
    moreHint: "Innlegg som bruker de samme verktøyene, kommer først.",
    allPosts: "Alle innlegg",
    inEnglish: "Dette innlegget finnes bare på engelsk.",
  },
};

const NUMBER_LOCALE: Record<Lang, string> = { en: "en-GB", no: "nb-NO" };

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const lang = await pageLang(params);
  const { slug } = await params;
  const p = getPostBySlug(slug, lang);
  if (!p) return {};
  const path = `/blog/${p.slug}/`;
  const url = localePath(lang, path);
  return {
    title: pageTitle(p.title),
    description: p.description,
    alternates: {
      canonical: url,
      languages: { en: path, nb: localePath("no", path), "x-default": path },
      // The Markdown copy is English.
      ...(lang === "en" ? { types: { "text/markdown": `/blog/${p.slug}.md` } } : {}),
    },
    openGraph: openGraph(lang, {
      type: "article",
      url,
      title: p.title,
      description: p.description,
      publishedTime: p.date,
      tags: p.tags,
      images: [{ url: p.cover, width: 1200, height: 630 }],
    }),
  };
}

export default async function PostPage({ params }: Params) {
  const lang: Lang = await pageLang(params);
  const t = text[lang];
  const { slug } = await params;
  const p = getPostBySlug(slug, lang);
  if (!p) notFound();
  // Until a post has a <slug>.no.mdx, the Norwegian page shows the English text.
  const english = lang === "no" && p.lang === "en";
  const en = english ? "en" : undefined;
  const related = getRelatedPosts(p.slug, 3, lang);
  const topics = topicTags(p.tags);
  const headings: PostHeading[] = [];
  const { content } = await compileMDX({
    source: p.body,
    components: postComponentsFor(lang),
    options: { mdxOptions: postMdxOptions(headings) },
  });
  const { older, newer } = getAdjacentPosts(p.slug, lang);
  const draft = newer ? undefined : getNextDraft(lang);
  const url = `${site.url}${localePath(lang, `/blog/${p.slug}/`)}`;

  const postJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#post`,
    mainEntityOfPage: url,
    headline: p.title,
    description: p.description,
    image: `${site.url}${p.cover}`,
    datePublished: p.date,
    wordCount: p.words,
    keywords: topics,
    author: {
      "@type": "Person",
      "@id": `${site.url}/#person`,
      name: `${site.firstName} ${site.lastName}`,
      url: site.url,
    },
    publisher: { "@id": `${site.url}/#person` },
    isPartOf: { "@id": `${site.url}${localePath(lang, "/blog/")}#blog` },
    inLanguage: HTML_LANG[p.lang],
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: `${site.firstName} ${site.lastName}`, item: `${site.url}${localePath(lang, "/")}` },
      { "@type": "ListItem", position: 2, name: t.blog, item: `${site.url}${localePath(lang, "/blog/")}` },
      { "@type": "ListItem", position: 3, name: p.title },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(postJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      {/* The boot script sets data-appearance before first paint; React keeps it. */}
      <div className="post-page" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: postAppearanceBoot }} />
        <PostAppearanceSync />
        <ReadingProgress targetId="post-body" />
        <PostZoom lang={lang} />

        <div className="post-grid">
          <header className="post-head">
            <nav aria-label="Breadcrumb" className="post-crumbs">
              <ol>
                <li>
                  <Link href={localePath(lang, "/")}>{t.home}</Link>
                </li>
                <li>
                  <Link href={localePath(lang, "/blog/")}>{t.blog}</Link>
                </li>
                <li aria-current="page" lang={en}>
                  {p.title}
                </li>
              </ol>
            </nav>
            <h1 lang={en}>{p.title}</h1>
            <p className="post-desc" lang={en}>
              {p.description}
            </p>
            {english && <p className="post-desc">{t.inEnglish}</p>}
            <p className="post-meta">
              <time dateTime={p.date}>{formatPostDate(p.date, "long", lang)}</time>
              <span>
                {p.minutes} {t.minRead}
              </span>
              <span>
                {p.words.toLocaleString(NUMBER_LOCALE[lang])} {t.words}
              </span>
              <span>
                {t.by}{" "}
                <Link href={localePath(lang, "/")} rel="author">
                  {site.firstName} {site.lastName}
                </Link>
              </span>
            </p>
            {p.draws_on && (
              <p className="post-draws">
                {t.drawsOn}{" "}
                {p.draws_on.map((slug, i) => (
                  <Fragment key={slug}>
                    {i > 0 && ", "}
                    <Link href={localePath(lang, `/work/${slug}/`)}>{getWorkBySlug(slug, lang)?.title}</Link>
                  </Fragment>
                ))}
              </p>
            )}
            {headings.length > 0 && <PostTocFolded headings={headings} lang={lang} />}
            <div className="post-cover">
              {/* `make covers` writes the WebP; the PNG stays the share image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.cover.replace(/\.png$/, ".webp")} alt="" width={1200} height={630} decoding="async" />
            </div>
          </header>

          {headings.length > 0 && (
            <aside className="post-toc-col">
              <PostToc headings={headings} lang={lang} />
            </aside>
          )}

          <article id="post-body" className="post-prose" lang={en}>
            {content}
          </article>

          <footer className="post-end">
            <section className="post-end__block" aria-labelledby="post-tags">
              <h2 className="post-end__label" id="post-tags">
                {t.tags}
              </h2>
              <div className="post-tags">
                {p.tools.map((k) => (
                  <Link key={k} href={`${localePath(lang, "/blog/")}?tool=${k}`} className="bi-chip" style={toolColour(BLOG_TOOLS[k])}>
                    <ToolMark tool={BLOG_TOOLS[k]} className="bi-chip-mark" />
                    {BLOG_TOOLS[k].name}
                  </Link>
                ))}
                {topics
                  .filter((t) => !isBlogTool(t))
                  .map((t) => (
                    <span key={t} className="post-tag">
                      {t}
                    </span>
                  ))}
              </div>
              <p className="post-source">
                {p.words.toLocaleString(NUMBER_LOCALE[lang])} {t.words} · {p.minutes} min ·{" "}
                <a
                  href={`https://github.com/mortennordbye/Homelab/blob/main/portfolio/src/content/blog/${p.slug}${p.lang === "no" ? ".no" : ""}.mdx`}
                >
                  {t.source}
                </a>
              </p>
            </section>

            <section className="post-end__block" aria-labelledby="post-author">
              <h2 className="post-end__label" id="post-author">
                {t.writtenBy}
              </h2>
              <div className="post-author">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/profile.webp?v=2" alt="" width={72} height={72} loading="lazy" decoding="async" />
                <div>
                  <p className="post-author__name">
                    {site.firstName} {site.lastName}
                  </p>
                  <p className="post-author__role">{site.role}</p>
                  <p className="post-author__bio">{t.bio}</p>
                  <p className="post-author__links">
                    {site.socials
                      .filter((l) => l.label !== "Blog")
                      .map((l) => (
                        <a key={l.label} href={l.href} rel="me noopener noreferrer" target="_blank">
                          {l.label}
                        </a>
                      ))}
                    <Link href={localePath(lang, "/")}>{site.homepage}</Link>
                  </p>
                </div>
              </div>
            </section>

            <section className="post-end__block" aria-labelledby="post-share">
              <h2 className="post-end__label" id="post-share">
                {t.share}
              </h2>
              <div className="post-share">
                <a className="post-btn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
                  LinkedIn
                </a>
                <a
                  className="post-btn"
                  href={`https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(p.title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Reddit
                </a>
                <CopyButton what="link" className="post-btn" lang={lang} />
              </div>
            </section>

            <nav className="post-end__block" aria-labelledby="post-pager">
              <h2 className="post-end__label" id="post-pager">
                {t.keepReading}
              </h2>
              <div className="post-pager">
                {older ? (
                  <Link href={localePath(lang, `/blog/${older.slug}/`)} prefetch={false} rel="prev">
                    <span className="post-pager__dir">{t.previous}</span>
                    <span className="post-pager__title" lang={lang === "no" && older.lang === "en" ? "en" : undefined}>
                      {older.title}
                    </span>
                  </Link>
                ) : (
                  <div className="is-empty">
                    <span className="post-pager__dir">{t.previous}</span>
                    <span className="post-pager__title">{t.firstPost}</span>
                  </div>
                )}
                {newer ? (
                  <Link href={localePath(lang, `/blog/${newer.slug}/`)} prefetch={false} rel="next" className="is-next">
                    <span className="post-pager__dir">{t.next}</span>
                    <span className="post-pager__title" lang={lang === "no" && newer.lang === "en" ? "en" : undefined}>
                      {newer.title}
                    </span>
                  </Link>
                ) : (
                  <div className="is-next is-empty">
                    <span className="post-pager__dir">{t.next}</span>
                    <span className="post-pager__title">
                      {draft ? t.outOn(draft.title, formatPostDate(draft.date, "long", lang)) : t.newest}
                    </span>
                  </div>
                )}
              </div>
            </nav>

            <section className="post-end__block" aria-labelledby="post-comments">
              <h2 className="post-end__label" id="post-comments">
                {t.comments}
              </h2>
              {/* Both languages share one discussion per post. */}
              <Comments term={`blog/${p.slug}/`} lang={lang} />
            </section>
          </footer>
        </div>
      </div>

      {related.length > 0 && (
        <Section
          heading={t.more}
          description={t.moreHint}
          align="between"
          className="section-rule"
          cta={
            <Link
              href={localePath(lang, "/blog/")}
              className="focus-ring text-fg underline decoration-copper underline-offset-[5px] transition-colors hover:text-copper"
            >
              {t.allPosts}
            </Link>
          }
        >
          <PostPrintGrid posts={related} all={getAllPosts(lang)} lang={lang} />
        </Section>
      )}
    </>
  );
}
