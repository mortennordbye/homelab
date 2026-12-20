import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import { Section } from "@/components/primitives/Section";
import { BlogIndexMotion } from "@/components/blog/BlogIndexMotion";
import { BLOG_TOOLS, BLOG_TOOL_KEYS, type BlogTool } from "@/content/blog-tools";
import { formatPostDate, getAllPosts, getNextDraft, type Post } from "@/lib/posts";
import { site } from "@/content/site";
import "./blog-index.css";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Notes from running Kubernetes at home and at customers: network policy, observability, ingress migrations, Azure WAF and prompting. Every example is a real file.",
  alternates: { canonical: "/blog/", types: { "application/rss+xml": "/blog/index.xml" } },
  // Hidden until the switch, like the posts.
  robots: { index: false, follow: true },
};

/**
 * The posts as lit prints on a timeline, newest at the top. Every post, title
 * and description is in the HTML and works without JavaScript; BlogIndexMotion
 * adds the light, the tilt, the filter and the living covers on top.
 * Rules and history: docs/apps/portfolio/brand/decisions.md (logbook, /blog).
 */
export default function BlogIndexPage() {
  const posts = getAllPosts();
  const next = getNextDraft();
  const words = posts.reduce((n, p) => n + p.words, 0);
  const first = posts.at(-1);
  const tools = BLOG_TOOL_KEYS.filter((k) => posts.some((p) => p.tools.includes(k)));

  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${site.url}/blog/#blog`,
    url: `${site.url}/blog/`,
    name: `${site.firstName} ${site.lastName}, blog`,
    author: { "@id": `${site.url}/#person` },
    blogPost: posts.map((p) => ({ "@id": `${site.url}/blog/${p.slug}/#post` })),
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
              <span className="section-label">blog</span>
            </p>
            <h1 className="bi-h1" aria-label="Notes from the platform.">
              <span aria-hidden>
                {letters("Notes from", 0)}
                <br />
                {letters("the ", 10)}
                <em className="bi-ch" style={delay(14)}>
                  platform.
                </em>
              </span>
            </h1>
            <p className="bi-lede">
              What I learn running Kubernetes at home and at customers. Every example is a real file in the{" "}
              <a
                href="https://github.com/mortennordbye/Homelab"
                className="focus-ring text-fg underline decoration-copper underline-offset-[5px] hover:text-copper"
              >
                Homelab repo
              </a>
              .
            </p>
          </div>
          <dl className="bi-counters">
            <div>
              <dd data-count={posts.length}>{posts.length}</dd>
              <dt>posts</dt>
            </div>
            <div>
              <dd data-count={words}>{words.toLocaleString("en-GB")}</dd>
              <dt>words</dt>
            </div>
            {first && (
              <div>
                <dd>{first.date.slice(0, 4)}</dd>
                <dt>since</dt>
              </div>
            )}
          </dl>
        </header>
        <div className="bi-rule" aria-hidden />

        <div className="bi-chips" role="group" aria-label="Filter posts by tool">
          <span className="eyebrow">Filter</span>
          {tools.map((k) => (
            <button key={k} type="button" className="bi-chip" data-tool={k} aria-pressed="false" style={tc(BLOG_TOOLS[k])}>
              <Mark tool={BLOG_TOOLS[k]} className="bi-chip-mark" />
              {BLOG_TOOLS[k].name}
            </button>
          ))}
        </div>

        <section className="bi-tl" aria-label="Posts by date">
          <div className="bi-spine" aria-hidden>
            <span className="bi-fill" />
            <span className="bi-spark" />
          </div>
          {next && (
            <div className="bi-next">
              <p className="eyebrow bi-next-k">Next · in the press</p>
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
                        <Item key={p.slug} post={p} order={index.get(p.slug)!} total={posts.length} />
                      ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {first && <p className="bi-end eyebrow">{formatPostDate(first.date, "short")} · first post</p>}
        </section>

        <p className="bi-foot eyebrow">
          <span>
            {posts.length} posts · {words.toLocaleString("en-GB")} words
            {first && <> · since {formatPostDate(first.date, "short")}</>}
          </span>
          <a href="/blog/index.xml" className="focus-ring hover:text-copper">
            RSS feed
          </a>
        </p>
      </Section>
      <BlogIndexMotion />
    </main>
  );
}

function Item({ post: p, order, total }: { post: Post; order: number; total: number }) {
  const latest = order === 0;
  const no = total - order;
  const tool = BLOG_TOOLS[p.tools[0]];
  const [day, month] = formatPostDate(p.date, "short").split(" ");
  return (
    <article className="bi-ti" style={{ ...tc(tool), "--i": order } as CSSProperties} data-tools={p.tools.join(" ")}>
      <Link href={`/blog/${p.slug}/`} className="bi-piece">
        <div className="bi-stage">
          <div className="bi-print" data-cover={`/blog/${p.slug}/cover.svg`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.cover} alt="" width={1200} height={630} loading={order < 2 ? "eager" : "lazy"} decoding="async" />
            <span className="bi-sheen" />
            <span className="bi-glare" />
          </div>
          <span className="bi-pool" aria-hidden />
          <span className="bi-die" aria-hidden title={tool.name}>
            <Mark tool={tool} className="bi-die-mark" />
          </span>
          <span className="bi-conn" aria-hidden>
            <span className="bi-when">
              <b>{day}</b> {month}
            </span>
            <span className="bi-dot" />
          </span>
        </div>
        <div className="bi-cap">
          <p className="bi-kicker">
            {latest ? (
              <span className="bi-no">
                <span className="bi-lit" />
                Latest
              </span>
            ) : (
              <span className="bi-no">No. {String(no).padStart(2, "0")}</span>
            )}
            <span className="bi-tn">{tool.name}</span>
            <time dateTime={p.date}>{formatPostDate(p.date, "short")}</time>
            <span>{p.minutes} min</span>
          </p>
          <h3 className="bi-title">{p.title}</h3>
          <p className="bi-desc">{p.description}</p>
        </div>
      </Link>
    </article>
  );
}

function Mark({ tool, className }: { tool: BlogTool; className: string }) {
  return (
    <svg viewBox={tool.viewBox} className={className} aria-hidden>
      <path d={tool.d} />
    </svg>
  );
}

const tc = (tool: BlogTool) => ({ "--tc": tool.color }) as CSSProperties;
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
