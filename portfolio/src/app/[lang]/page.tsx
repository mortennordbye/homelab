import { Hero } from "@/components/sections/Hero";
import { AboutSection } from "@/components/sections/AboutSection";
import { ResumeSection } from "@/components/sections/ResumeSection";
import { FeaturedWork } from "@/components/sections/FeaturedWork";
import { InfrastructureSection } from "@/components/sections/InfrastructureSection";
import { ServicesGrid } from "@/components/sections/ServicesGrid";
import { LatestWriting } from "@/components/sections/LatestWriting";
import { CtaContact } from "@/components/sections/CtaContact";
import { openGraph } from "@/lib/open-graph";
import { getAllWork } from "@/lib/work";
import { formatPostDate, getAllPosts } from "@/lib/posts";
import type { Metadata } from "next";
import { site } from "@/content/site";
import { siteNo } from "@/content/no/site";
import { HTML_LANG, type Lang } from "@/lib/i18n";
import { pageLang, type LangParams } from "@/lib/page-lang";

const home = (lang: Lang) => (lang === "no" ? "/no/" : "/");
const title = (lang: Lang) =>
  `${site.firstName} ${site.lastName} | ${(lang === "no" ? siteNo : site).titleRole}`;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await pageLang(params);
  return {
    alternates: {
      canonical: home(lang),
      languages: { en: "/", nb: "/no/", "x-default": "/" },
      // The Markdown copy is English.
      ...(lang === "en" ? { types: { "text/markdown": "/index.md" } } : {}),
    },
    openGraph: openGraph(lang, {
      url: home(lang),
      title: title(lang),
      description: (lang === "no" ? siteNo : site).description,
    }),
  };
}

// The page's subject is the Person, not an article. ProfilePage + mainEntity
// is what ties this URL to the identity a name query is looking for.
const profileJsonLd = (lang: Lang) => ({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "@id": `${site.url}${home(lang)}#webpage`,
  url: `${site.url}${home(lang)}`,
  name: title(lang),
  isPartOf: { "@id": `${site.url}/#website` },
  about: { "@id": `${site.url}/#person` },
  mainEntity: { "@id": `${site.url}/#person` },
  primaryImageOfPage: `${site.url}/images/profile.webp`,
  inLanguage: HTML_LANG[lang],
});

export default async function Home({ params }: LangParams) {
  const lang = await pageLang(params);
  const work = getAllWork(lang);
  const posts = getAllPosts(lang);
  // The hero's blog stack: the three newest, with the part of each title before a colon.
  const heroPosts = posts.slice(0, 3).map((p) => ({
    slug: p.slug,
    short: p.title.split(":")[0],
    date: formatPostDate(p.date, "short", lang).split(" ").slice(0, 2).join(" "),
    minutes: p.minutes,
  }));
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd(lang)) }}
      />
      <Hero lang={lang} posts={heroPosts} postCount={posts.length} />
      <AboutSection lang={lang} />
      <ResumeSection lang={lang} />
      <FeaturedWork lang={lang} items={work} />
      <LatestWriting lang={lang} />
      <InfrastructureSection lang={lang} />
      <ServicesGrid lang={lang} />
      <CtaContact lang={lang} />
    </>
  );
}
