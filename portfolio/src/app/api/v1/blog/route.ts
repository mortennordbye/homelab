import { json } from "@/lib/api";
import { site } from "@/content/site";
import { getAllPosts } from "@/lib/posts";

// The posts in src/content/blog. Static: refreshed on each deploy.
export const dynamic = "force-static";

// Six rather than five: the board in /place lays them out three across, and five
// leaves a hole in the grid.
const LIMIT = 6;

export function GET() {
  const posts = getAllPosts()
    .slice(0, LIMIT)
    .map((p) => {
      const at = new Date(`${p.date}T00:00:00Z`);
      return {
        title: p.title,
        url: `${site.url}/blog/${p.slug}/`,
        publishedAt: at.toISOString(),
        published: at.toUTCString(),
        image: `${site.url}${p.cover}`,
        summary: p.description,
      };
    });

  return json({ source: `${site.url}/blog/index.xml`, count: posts.length, posts });
}
