/**
 * Heading ids for a post, from two sides that must agree: `getPostHeadings` reads
 * the Markdown for the table of contents, and `rehypeHeadingIds` (lib/post-mdx.ts)
 * stamps the same ids on the rendered headings. Both walk h2-h4 in document order
 * through one `createSlugger`, so a duplicate title gets the same `-1` on each side.
 * The smoke test checks that every table of contents link finds its heading.
 */

export type PostHeading = { depth: 2 | 3 | 4; text: string; id: string };

export function createSlugger() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base =
      text
        .toLowerCase()
        .trim()
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .replace(/\s+/g, "-") || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
}

/** The text a reader sees for a Markdown heading line: code, links and bold unwrapped. */
function headingText(md: string): string {
  return md
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|\*)(.+?)\1/g, "$2")
    .trim();
}

export function getPostHeadings(body: string): PostHeading[] {
  const slug = createSlugger();
  const out: PostHeading[] = [];
  // A heading inside a fenced code block is code, not a heading.
  let fence: { char: string; len: number } | null = null;
  for (const line of body.split("\n")) {
    const f = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if (f) {
      const marker = { char: f[1][0], len: f[1].length };
      if (!fence) fence = marker;
      else if (marker.char === fence.char && marker.len >= fence.len && !f[2].trim()) fence = null;
      continue;
    }
    if (fence) continue;
    const m = line.match(/^(#{2,4})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const text = headingText(m[2]);
    out.push({ depth: m[1].length as 2 | 3 | 4, text, id: slug(text) });
  }
  return out;
}
