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
  /** The language the post is written in. A Norwegian list shows an English post until it has a <slug>.no.mdx. */
  lang: Lang;
};

const cache: Partial<Record<Lang, Post[]>> = {};

/** Published posts, newest first. Drafts are left out of every list and route. */
export function getAllPosts(lang: Lang = "en"): Post[] {
  return readPosts(lang).filter((p) => !p.draft);
}

/** The newest draft, which /blog shows as the next post without a link. */
export function getNextDraft(lang: Lang = "en"): Post | undefined {
  return readPosts(lang).find((p) => p.draft);
}

function readPosts(lang: Lang): Post[] {
  const hit = cache[lang];
  if (hit) return hit;
  if (lang === "no") {
    // A translation has the same frontmatter as its English post except title and description.
    const posts = readPosts("en").map((en) => {
      const file = path.join(POSTS_DIR, `${en.slug}.no.mdx`);
      if (!fs.existsSync(file)) return en;
      const no = readPost(file, `${en.slug}.no.mdx`, "no");
      for (const k of ["date", "cover", "draft", "tags", "tools", "draws_on"] as const) {
        if (JSON.stringify(no[k]) !== JSON.stringify(en[k])) throw new Error(`${en.slug}.no.mdx: ${k} differs from ${en.slug}.mdx`);
      }
      return no;
    });
    cache.no = posts;
    return posts;
  }
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".mdx") && !f.endsWith(".no.mdx"));
  const posts = files.map((file) => readPost(path.join(POSTS_DIR, file), file, "en"));
  cache.en = posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return cache.en;
}

function readPost(fullPath: string, file: string, lang: Lang): Post {
  const raw = fs.readFileSync(fullPath, "utf8");
  const { data, content } = matter(raw);
  const fm = postFrontmatterSchema.parse(data);
  // The file name is the URL: a slug that differs would 404 its own link.
  if (file.replace(/(\.no)?\.mdx$/, "") !== fm.slug) throw new Error(`${file}: slug "${fm.slug}" does not match the file name`);
  const tools = fm.tools.filter(isBlogTool);
  if (tools.length !== fm.tools.length) throw new Error(`${file}: tools must be keys of BLOG_TOOLS, got ${fm.tools.join(", ")}`);
  for (const slug of fm.draws_on ?? []) {
    if (!getWorkBySlug(slug)) throw new Error(`${file}: draws_on names "${slug}", which is not a case study in src/content/work`);
  }
  const words = content.split(/\s+/).filter(Boolean).length;
  return { ...fm, tools, body: content, words, minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)), lang };
}

/** Published posts that name this case study in `draws_on`, newest first. */
export function getPostsAbout(workSlug: string, lang: Lang = "en"): Post[] {
  return getAllPosts(lang).filter((p) => p.draws_on?.includes(workSlug));
}

/** Up to `n` other published posts: the most shared tools first, then the newest. */
export function getRelatedPosts(slug: string, n = 3, lang: Lang = "en"): Post[] {
  const all = getAllPosts(lang);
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
export function getAdjacentPosts(slug: string, lang: Lang = "en"): { older?: Post; newer?: Post } {
  const all = getAllPosts(lang);
  const i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return {};
  return { newer: all[i - 1], older: all[i + 1] };
}

export function getPostBySlug(slug: string, lang: Lang = "en"): Post | undefined {
  return getAllPosts(lang).find((p) => p.slug === slug);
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
