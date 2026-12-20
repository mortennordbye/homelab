import Link from "next/link";
import { Section } from "@/components/primitives/Section";
import { Reveal } from "@/components/primitives/Reveal";
import { PostPrint } from "@/components/blog/PostPrint";
import { getAllPosts } from "@/lib/posts";

/**
 * The three newest posts as the same lit prints as /blog, but still: no living
 * covers, tilt or lamp, because the front page already runs the globe
 * (docs/apps/portfolio/brand/decisions.md, logbook). The frame keeps the
 * covers' native 1200x630 ratio; cropping to 16/9 cuts their straplines (§8).
 */
export function LatestWriting() {
  const all = getAllPosts();
  const posts = all.slice(0, 3);
  if (posts.length === 0) return null;

  return (
    <Section
      id="blog"
      heading="Blog."
      description="Long-form notes from running cloud infrastructure, including migrations, post-mortems and the occasional hot take."
      align="between"
      className="section-rule"
      cta={
        <Link
          href="/blog/"
          className="focus-ring text-fg underline decoration-copper underline-offset-[5px] transition-colors hover:text-copper"
        >
          Read the blog
        </Link>
      }
    >
      <ul className="bi-grid grid gap-12 md:grid-cols-3 md:gap-10">
        {posts.map((p, i) => (
          <Reveal key={p.slug} delay={i * 0.08} as="li">
            <PostPrint post={p} order={i} total={all.length} />
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
