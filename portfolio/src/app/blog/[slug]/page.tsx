import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import { Section } from "@/components/primitives/Section";
import { Button } from "@/components/primitives/Button";
import { StackTiles } from "@/components/work/StackTiles";
import { postComponents } from "@/components/blog/post-components";
import { postMdxOptions } from "@/lib/post-mdx";
import { formatPostDate, getAllPosts, getPostBySlug, getRelatedPosts, topicTags } from "@/lib/posts";
import { PostPrintGrid } from "@/components/blog/PostPrint";
import { getWorkBySlug } from "@/lib/work";
import { site } from "@/content/site";
import { ArrowLeft } from "@/components/icons";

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
    title: p.title,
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

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getPostBySlug(slug);
  if (!p) notFound();
  const related = getRelatedPosts(p.slug);
  const topics = topicTags(p.tags);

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
    <main className="pt-20 [--space-section-y:clamp(2.5rem,5vw,4.5rem)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(postJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <Section width="wide">
        <div className="grid gap-12 md:grid-cols-12 md:gap-16">
          <div className="md:col-span-7">
            <p>
              <span className="section-label">blog{topics[0] ? ` · ${topics[0]}` : ""}</span>
            </p>
            <h1 className="mt-4 text-h1 text-fg">{p.title}</h1>
            <p className="mt-5 max-w-xl text-fg-2">{p.description}</p>
            <p className="eyebrow mt-5">
              By{" "}
              <Link href="/" rel="author" className="text-fg-2 hover:text-fg">
                {site.firstName} {site.lastName}
              </Link>
            </p>
            <div className="mt-8">
              <Button href="/blog/" variant="ghost" size="sm" iconLeft={<ArrowLeft size={14} aria-hidden />}>
                All posts
              </Button>
            </div>
          </div>
          <aside className="md:col-span-5">
            <dl className="grid gap-5 sm:grid-cols-3 md:grid-cols-1 md:gap-4">
              <Row label="Published">
                <time dateTime={p.date}>{formatPostDate(p.date)}</time>
              </Row>
              <Row label="Reading time">{p.minutes} minutes</Row>
              {p.draws_on && (
                <Row label="Draws on">
                  {p.draws_on.map((slug) => (
                    <Link
                      key={slug}
                      href={`/work/${slug}/`}
                      className="block underline decoration-copper underline-offset-4 hover:text-copper"
                    >
                      {getWorkBySlug(slug)?.title}
                    </Link>
                  ))}
                </Row>
              )}
            </dl>
            <div className="mt-6 border-t border-line pt-2">
              <StackTiles stack={topics} />
            </div>
          </aside>
        </div>
      </Section>

      <Section width="wide" className="section-rule">
        <article className="sheet max-w-[47rem] px-8 py-10 md:px-16 md:py-14">
          <p className="paper-head">{p.title} · blog</p>
          <div className="paper-prose mt-7">
            <MDXRemote source={p.body} components={postComponents} options={{ mdxOptions: postMdxOptions }} />
          </div>
        </article>
        <p className="eyebrow mt-6">
          {p.words.toLocaleString("en-GB")} words · {p.minutes} min ·{" "}
          <a
            href={`https://github.com/mortennordbye/Homelab/blob/main/portfolio/src/content/blog/${p.slug}.mdx`}
            className="text-fg-2 underline decoration-copper underline-offset-4 hover:text-fg"
          >
            source
          </a>
        </p>
      </Section>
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
