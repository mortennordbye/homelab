import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { postFrontmatterSchema, type PostFrontmatter } from "@/content/schemas";
import { isBlogTool, type BlogToolKey } from "@/content/blog-tools";
import type { Lang } from "@/lib/i18n";
import { getWorkBySlug } from "@/lib/work";

const POSTS_DIR = path.join(process.cwd(), "src/content/blog");
const WORDS_PER_MINUTE = 230;

export type Post = Omit<PostFrontmatter, "tools"> & {
  tools: BlogToolKey[];
  body: string;
  words: number;
  minutes: number;
};

let cache: Post[] | null = null;

/** Published posts, newest first. Drafts are left out of every list and route. */
export function getAllPosts(): Post[] {
  return readPosts().filter((p) => !p.draft);
}

/** The newest draft, which /blog shows as the next post without a link. */
export function getNextDraft(): Post | undefined {
  return readPosts().find((p) => p.draft);
}

function readPosts(): Post[] {
  if (cache) return cache;
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".mdx"));
  const posts = files.map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
    const { data, content } = matter(raw);
    const fm = postFrontmatterSchema.parse(data);
    // The file name is the URL: a slug that differs would 404 its own link.
    if (`${fm.slug}.mdx` !== file) throw new Error(`${file}: slug "${fm.slug}" does not match the file name`);
    const tools = fm.tools.filter(isBlogTool);
    if (tools.length !== fm.tools.length) throw new Error(`${file}: tools must be keys of BLOG_TOOLS, got ${fm.tools.join(", ")}`);
    for (const slug of fm.draws_on ?? []) {
      if (!getWorkBySlug(slug)) throw new Error(`${file}: draws_on names "${slug}", which is not a case study in src/content/work`);
    }
    const words = content.split(/\s+/).filter(Boolean).length;
    return { ...fm, tools, body: content, words, minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)) };
  });
  cache = posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return cache;
}

/** Published posts that name this case study in `draws_on`, newest first. */
export function getPostsAbout(workSlug: string): Post[] {
  return getAllPosts().filter((p) => p.draws_on?.includes(workSlug));
}

/** Up to `n` other published posts: the most shared tools first, then the newest. */
export function getRelatedPosts(slug: string, n = 3): Post[] {
  const all = getAllPosts();
  const self = all.find((p) => p.slug === slug);
  if (!self) return [];
  const shared = (p: Post) => p.tools.filter((t) => self.tools.includes(t)).length;
  // A stable sort over a newest-first list keeps the newest first within a tie.
  return all
    .filter((p) => p.slug !== slug)
    .sort((a, b) => shared(b) - shared(a))
    .slice(0, n);
}

/** The published posts just before and after this one by date. */
export function getAdjacentPosts(slug: string): { older?: Post; newer?: Post } {
  const all = getAllPosts();
  const i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return {};
  return { newer: all[i - 1], older: all[i + 1] };
}

export function getPostBySlug(slug: string): Post | undefined {
  return getAllPosts().find((p) => p.slug === slug);
}

/** "2026-12-20" -> "20 December 2026", fixed to UTC so the build host's zone cannot shift it. */
export function formatPostDate(
  date: string,
  month: "long" | "short" = "long",
  lang: Lang = "en",
): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(lang === "no" ? "nb-NO" : "en-GB", {
    day: "numeric",
    month,
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Tags without the skill level, which is for readers filtering, not a topic. */
export function topicTags(tags: readonly string[]): string[] {
  return tags.filter((t) => !["beginner", "intermediate", "advanced"].includes(t));
}
