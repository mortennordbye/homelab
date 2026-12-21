import { blogFeed } from "@/lib/feed";

// A static "no" segment beside app/[lang]: it holds only this route, so every
// other /no/ path still goes to [lang]. The proxy skips paths with a file extension.
export const dynamic = "force-static";

export function GET() {
  return blogFeed("no");
}
