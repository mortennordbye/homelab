import Link from "next/link";
import type { Metadata } from "next";
import { Section } from "@/components/primitives/Section";
import { formatPostDate, getAllPosts, type Post } from "@/lib/posts";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Notes from running Kubernetes at home and at customers: network policy, observability, ingress migrations, Azure WAF and prompting. Every example is a real file.",
  alternates: { canonical: "/blog/", types: { "application/rss+xml": "/blog/index.xml" } },
  // Hidden until the switch, like the posts.
  robots: { index: false, follow: true },
};

/**
 * The index is a document on the dark ground, like a case study header. The
 * newest post is the one print on the page; the rest are ruled rows, which is
 * how a directory is set and keeps a long list from becoming a card grid
 * (docs/apps/portfolio/brand/decisions.md §12). Each row carries the post's
 * meta description, so the page has words and a link per post.
 */
export default function BlogIndexPage() {
  const posts = getAllPosts();
  const [lead, ...rest] = posts;
  const years = groupByYear(rest);
  const words = posts.reduce((n, p) => n + p.words, 0);
  const first = posts.at(-1);

  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${site.url}/blog/#blog`,
    url: `${site.url}/blog/`,
    name: `${site.firstName} ${site.lastName}, blog`,
    author: { "@id": `${site.url}/#person` },
    blogPost: posts.map((p) => ({ "@id": `${site.url}/blog/${p.slug}/#post` })),
  };

  return (
    <main className="pt-20 [--space-section-y:clamp(2.5rem,5vw,4.5rem)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(blogJsonLd) }} />
      <Section width="wide">
        <p>
          <span className="section-label">blog</span>
        </p>
        <h1 className="mt-4 text-h1 text-fg">Notes from the platform.</h1>
        <p className="mt-5 max-w-xl text-fg-2">
          What I learn running Kubernetes at home and at customers. Every example is a real file in the{" "}
          <a
            href="https://github.com/mortennordbye/Homelab"
            className="focus-ring text-fg underline decoration-copper underline-offset-[5px] hover:text-copper"
          >
            Homelab repo
          </a>
          .
        </p>

        {lead && (
          <Link
            href={`/blog/${lead.slug}/`}
            className="focus-ring group mt-14 grid items-center gap-8 md:grid-cols-12 md:gap-12"
          >
            <figure className="print relative md:col-span-7">
              <div className="relative aspect-[1200/630] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={lead.cover} alt="" className="h-full w-full object-cover" />
              </div>
            </figure>
            <div className="md:col-span-5">
              <p className="eyebrow">
                <time dateTime={lead.date}>{formatPostDate(lead.date, "short")}</time> · {lead.minutes} min · newest
              </p>
              <h2 className="mt-3 text-h2 text-fg transition-colors group-hover:text-copper">{lead.title}</h2>
              <p className="mt-4 text-fg-2 leading-relaxed">{lead.description}</p>
            </div>
          </Link>
        )}

        <div className="mt-16">
          {years.map(([year, list]) => (
            <section key={year} aria-labelledby={`y${year}`}>
              <h2 id={`y${year}`} className="eyebrow mb-1 mt-10">
                {year}
              </h2>
              <ul>
                {list.map((p) => (
                  <li key={p.slug} className="border-t border-line">
                    <Link
                      href={`/blog/${p.slug}/`}
                      className="focus-ring group grid gap-2 py-5 md:grid-cols-[8rem_1fr_6rem] md:gap-6"
                    >
                      <time dateTime={p.date} className="eyebrow pt-1">
                        {formatPostDate(p.date, "short")}
                      </time>
                      <span>
                        <span className="block text-h3 text-fg transition-colors group-hover:text-copper">
                          {p.title}
                        </span>
                        <span className="mt-1.5 block text-sm text-fg-2 leading-relaxed">{p.description}</span>
                      </span>
                      <span className="eyebrow pt-1 md:text-right">{p.minutes} min</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <p className="eyebrow mt-10">
          {posts.length} posts · {words.toLocaleString("en-GB")} words
          {first && <> · first {formatPostDate(first.date, "short")}</>}
        </p>
      </Section>
    </main>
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
