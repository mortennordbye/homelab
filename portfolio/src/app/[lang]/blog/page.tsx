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

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Notes from running Kubernetes at home and at customers: network policy, observability, ingress migrations, Azure WAF and prompting. Every example is a real file.",
  alternates: { canonical: "/blog/" },
};

/**
 * The posts as lit prints on a timeline, newest at the top. Every post, title
 * and description is in the HTML and works without JavaScript; BlogIndexMotion
 * adds the light, the tilt, the filter and the living covers on top.
 * Rules and history: docs/apps/portfolio/brand/decisions.md (logbook, /blog).
 */
export default async function BlogIndexPage({ params }: LangParams) {
  await pageLang(params, ["en"]);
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
            <button key={k} type="button" className="bi-chip" data-tool={k} aria-pressed="false" style={toolColour(BLOG_TOOLS[k])}>
              <ToolMark tool={BLOG_TOOLS[k]} className="bi-chip-mark" />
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
                        <PostPrint key={p.slug} post={p} order={index.get(p.slug)!} total={posts.length} thread eager={index.get(p.slug)! < 2} />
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
