import { site } from "@/content/site";
import { getAllPosts } from "@/lib/posts";

// Same path as the Hugo feed, so the redirect from blog.nordbye.it/index.xml
// lands readers' feed apps on a feed and not on a page.
export const dynamic = "force-static";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function GET() {
  const posts = getAllPosts();
  const items = posts
    .map((p) => {
      const url = `${site.url}/blog/${p.slug}/`;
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
    <title>${esc(`${site.firstName} ${site.lastName}, blog`)}</title>
    <link>${site.url}/blog/</link>
    <description>Notes from running Kubernetes at home and at customers.</description>
    <language>en-gb</language>
    <atom:link href="${site.url}/blog/index.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
