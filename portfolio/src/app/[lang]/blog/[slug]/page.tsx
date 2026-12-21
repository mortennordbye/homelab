import Link from "next/link";
import { pageTitle } from "@/lib/page-title";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { compileMDX } from "next-mdx-remote/rsc";
import { Section } from "@/components/primitives/Section";
import { postComponents } from "@/components/blog/post-components";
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

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = getPostBySlug(slug);
  if (!p) return {};
  const url = `/blog/${p.slug}/`;
  return {
    title: pageTitle(p.title),
    description: p.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: p.title,
      description: p.description,
      publishedTime: p.date,
      tags: p.tags,
      images: [{ url: p.cover, width: 1200, height: 630 }],
    },
  };
}

export default async function PostPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  await pageLang(params, ["en"]);
  const { slug } = await params;
  const p = getPostBySlug(slug);
  if (!p) notFound();
  const related = getRelatedPosts(p.slug);
  const topics = topicTags(p.tags);
  const headings: PostHeading[] = [];
  const { content } = await compileMDX({
    source: p.body,
    components: postComponents,
    options: { mdxOptions: postMdxOptions(headings) },
  });
  const { older, newer } = getAdjacentPosts(p.slug);
  const draft = newer ? undefined : getNextDraft();
  const url = `${site.url}/blog/${p.slug}/`;

  const postJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${site.url}/blog/${p.slug}/#post`,
    mainEntityOfPage: `${site.url}/blog/${p.slug}/`,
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
    isPartOf: { "@id": `${site.url}/blog/#blog` },
    inLanguage: "en-GB",
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: `${site.firstName} ${site.lastName}`, item: `${site.url}/` },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${site.url}/blog/` },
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
        <PostZoom />

        <div className="post-grid">
          <header className="post-head">
            <nav aria-label="Breadcrumb" className="post-crumbs">
              <ol>
                <li>
                  <Link href="/">Home</Link>
                </li>
                <li>
                  <Link href="/blog/">Blog</Link>
                </li>
                <li aria-current="page">{p.title}</li>
              </ol>
            </nav>
            <h1>{p.title}</h1>
            <p className="post-desc">{p.description}</p>
            <p className="post-meta">
              <time dateTime={p.date}>{formatPostDate(p.date)}</time>
              <span>{p.minutes} min read</span>
              <span>{p.words.toLocaleString("en-GB")} words</span>
              <span>
                By{" "}
                <Link href="/" rel="author">
                  {site.firstName} {site.lastName}
                </Link>
              </span>
            </p>
            {p.draws_on && (
              <p className="post-draws">
                Draws on{" "}
                {p.draws_on.map((slug, i) => (
                  <Fragment key={slug}>
                    {i > 0 && ", "}
                    <Link href={`/work/${slug}/`}>{getWorkBySlug(slug)?.title}</Link>
                  </Fragment>
                ))}
              </p>
            )}
            {headings.length > 0 && <PostTocFolded headings={headings} />}
            <div className="post-cover">
              {/* `make covers` writes the WebP; the PNG stays the share image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.cover.replace(/\.png$/, ".webp")} alt="" width={1200} height={630} decoding="async" />
            </div>
          </header>

          {headings.length > 0 && (
            <aside className="post-toc-col">
              <PostToc headings={headings} />
            </aside>
          )}

          <article id="post-body" className="post-prose">
            {content}
          </article>

          <footer className="post-end">
            <section className="post-end__block" aria-labelledby="post-tags">
              <h2 className="post-end__label" id="post-tags">
                Tags
              </h2>
              <div className="post-tags">
                {p.tools.map((k) => (
                  <Link key={k} href={`/blog/?tool=${k}`} className="bi-chip" style={toolColour(BLOG_TOOLS[k])}>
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
                {p.words.toLocaleString("en-GB")} words · {p.minutes} min ·{" "}
                <a href={`https://github.com/mortennordbye/Homelab/blob/main/portfolio/src/content/blog/${p.slug}.mdx`}>
                  source on GitHub
                </a>
              </p>
            </section>

            <section className="post-end__block" aria-labelledby="post-author">
              <h2 className="post-end__label" id="post-author">
                Written by
              </h2>
              <div className="post-author">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/profile.webp" alt="" width={72} height={72} loading="lazy" decoding="async" />
                <div>
                  <p className="post-author__name">
                    {site.firstName} {site.lastName}
                  </p>
                  <p className="post-author__role">{site.role}</p>
                  <p className="post-author__bio">I write about Kubernetes, infrastructure, and making things work.</p>
                  <p className="post-author__links">
                    {site.socials
                      .filter((l) => l.label !== "Blog")
                      .map((l) => (
                        <a key={l.label} href={l.href} rel="me noopener noreferrer" target="_blank">
                          {l.label}
                        </a>
                      ))}
                    <Link href="/">{site.homepage}</Link>
                  </p>
                </div>
              </div>
            </section>

            <section className="post-end__block" aria-labelledby="post-share">
              <h2 className="post-end__label" id="post-share">
                Share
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
                <CopyButton what="link" className="post-btn" />
              </div>
            </section>

            <nav className="post-end__block" aria-labelledby="post-pager">
              <h2 className="post-end__label" id="post-pager">
                Keep reading
              </h2>
              <div className="post-pager">
                {older ? (
                  <Link href={`/blog/${older.slug}/`} prefetch={false} rel="prev">
                    <span className="post-pager__dir">← Previous</span>
                    <span className="post-pager__title">{older.title}</span>
                  </Link>
                ) : (
                  <div className="is-empty">
                    <span className="post-pager__dir">← Previous</span>
                    <span className="post-pager__title">The first post.</span>
                  </div>
                )}
                {newer ? (
                  <Link href={`/blog/${newer.slug}/`} prefetch={false} rel="next" className="is-next">
                    <span className="post-pager__dir">Next →</span>
                    <span className="post-pager__title">{newer.title}</span>
                  </Link>
                ) : (
                  <div className="is-next is-empty">
                    <span className="post-pager__dir">Next →</span>
                    <span className="post-pager__title">
                      {draft ? `The newest post. ${draft.title} is out on ${formatPostDate(draft.date)}.` : "The newest post."}
                    </span>
                  </div>
                )}
              </div>
            </nav>

            <section className="post-end__block" aria-labelledby="post-comments">
              <h2 className="post-end__label" id="post-comments">
                Comments
              </h2>
              <Comments />
            </section>
          </footer>
        </div>
      </div>

      {related.length > 0 && (
        <Section
          heading="More from the blog."
          description="Posts that share a tool with this one come first."
          align="between"
          className="section-rule"
          cta={
            <Link
              href="/blog/"
              className="focus-ring text-fg underline decoration-copper underline-offset-[5px] transition-colors hover:text-copper"
            >
              All posts
            </Link>
          }
        >
          <PostPrintGrid posts={related} all={getAllPosts()} />
        </Section>
      )}
    </>
  );
}
