import { site } from "@/content/site";
import { getAllPosts } from "@/lib/posts";
import { localePath, type Lang } from "@/lib/i18n";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CHANNEL: Record<Lang, { title: string; description: string; language: string }> = {
  en: { title: "blog", description: "Notes from running Kubernetes at home and at customers.", language: "en-gb" },
  no: { title: "blogg", description: "Notater fra drift av Kubernetes hjemme og hos kunder.", language: "nb" },
};

/** The RSS feed of the blog in one language. */
export function blogFeed(lang: Lang): Response {
  const c = CHANNEL[lang];
  const items = getAllPosts(lang)
    .map((p) => {
      const url = `${site.url}${localePath(lang, `/blog/${p.slug}/`)}`;
      return `    <item>
      <title>${esc(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
      <enclosure url="${site.url}${p.cover}" type="image/png" length="0" />
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${site.firstName} ${site.lastName}, ${c.title}`)}</title>
    <link>${site.url}${localePath(lang, "/blog/")}</link>
    <description>${esc(c.description)}</description>
    <language>${c.language}</language>
    <atom:link href="${site.url}${localePath(lang, "/blog/index.xml")}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
