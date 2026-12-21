import { blogFeed } from "@/lib/feed";

// Same path as the Hugo feed, so the redirect from blog.nordbye.it/index.xml
// lands readers' feed apps on a feed and not on a page.
export const dynamic = "force-static";

export function GET() {
  return blogFeed("en");
}
