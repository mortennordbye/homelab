import Link from "next/link";
import { Section } from "@/components/primitives/Section";
import { PostPrintGrid } from "@/components/blog/PostPrint";
import { getAllPosts } from "@/lib/posts";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

/**
 * The three newest posts as the same lit prints as /blog, but still: no living
 * covers, tilt or lamp, because the front page already runs the globe
 * (docs/apps/portfolio/brand/decisions.md, logbook). The frame keeps the
 * covers' native 1200x630 ratio; cropping to 16/9 cuts their straplines (§8).
 */
const text: Dict<{ heading: string; description: string; cta: string }> = {
  en: {
    heading: "Blog.",
    description:
      "Long-form notes from running cloud infrastructure, including migrations, post-mortems and the occasional hot take.",
    cta: "Read the blog",
  },
  no: {
    heading: "Blogg.",
    description:
      "Lengre tekster om drift av skyinfrastruktur, blant annet migreringer, postmortems og en og annen bastant mening.",
    cta: "Les bloggen",
  },
};

export function LatestWriting({ lang }: { lang: Lang }) {
  const t = text[lang];
  const all = getAllPosts(lang);
  const posts = all.slice(0, 3);
  if (posts.length === 0) return null;

  return (
    <Section
      id="blog"
      heading={t.heading}
      description={t.description}
      align="between"
      className="section-rule"
      cta={
        <Link
          href={localePath(lang, "/blog/")}
          className="focus-ring text-fg underline decoration-copper underline-offset-[5px] transition-colors hover:text-copper"
        >
          {t.cta}
        </Link>
      }
    >
      <PostPrintGrid posts={posts} all={all} lang={lang} />
    </Section>
  );
}
