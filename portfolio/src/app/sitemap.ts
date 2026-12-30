import fs from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { getAllWork } from "@/lib/work";
import { getAllPosts } from "@/lib/posts";
import { services } from "@/content/services";
import { hasNorwegian, localePath, type Lang } from "@/lib/i18n";

export const dynamic = "force-static";

type Freq = "weekly" | "monthly" | "yearly";

// trailingSlash is on, so every path needs the slash the site actually
// serves or the sitemap points at a redirect.
const STATIC_PAGES = {
  "/place/": ["src/components/place/"],
  "/api/": ["src/content/api.", "src/app/[lang]/api/"],
  "/infrastructure/": ["src/content/infrastructure.", "src/content/hardware.", "src/content/no/infrastructure.", "src/content/no/hardware."],
  "/brand/": ["src/content/brand.", "src/app/[lang]/brand/"],
};

/** Last commit date of each file in src. CI writes it from git (build-portfolio.yaml); a local build has none. */
const LASTMOD = path.join(process.cwd(), "src/lastmod.json");
const changes: Record<string, string> = fs.existsSync(LASTMOD) ? JSON.parse(fs.readFileSync(LASTMOD, "utf8")) : {};

/** The newest change in a page's source files. No date is better than the build date: search engines
 *  stop trusting a sitemap where every page changes with every build. */
function lastChange(sources: string[], lang: Lang): string | undefined {
  const files = Object.keys(changes).filter((f) => sources.some((s) => f.startsWith(s)));
  const norwegian = files.filter((f) => /\/no\/|\.no\./.test(f));
  const own = lang === "no" && norwegian.length ? norwegian : files.filter((f) => !norwegian.includes(f));
  return own.map((f) => new Date(changes[f]).toISOString()).sort().at(-1);
}


/** A page, plus its Norwegian version and the hreflang pair when it has one. */
function entries(path: string, changeFrequency: Freq, priority: number, sources: string[], published?: string) {
  const page = (p: string, lang: Lang) => ({
    url: `${site.url}${p}`,
    lastModified: lastChange(sources, lang) ?? published,
    changeFrequency,
    priority: lang === "en" ? priority : Math.round(priority * 90) / 100,
  });
  if (!hasNorwegian(path)) return [page(path, "en")];
  const no = localePath("no", path);
  const alternates = { languages: { en: `${site.url}${path}`, nb: `${site.url}${no}` } };
  return [
    { ...page(path, "en"), alternates },
    { ...page(no, "no"), alternates },
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...entries("/", "monthly", 1, ["src/content/"]),
    ...services.flatMap((s) =>
      entries(`/services/${s.slug}/`, "yearly", 0.8, ["src/content/services.", "src/content/no/services."]),
    ),
    ...getAllWork().flatMap((w) => entries(`/work/${w.slug}/`, "yearly", 0.8, [`src/content/work/${w.slug}.`])),
    ...entries("/blog/", "weekly", 0.8, ["src/content/blog/"]),
    ...getAllPosts().flatMap((p) =>
      entries(`/blog/${p.slug}/`, "yearly", 0.7, [`src/content/blog/${p.slug}.`], `${p.date}T00:00:00.000Z`),
    ),
    ...Object.entries(STATIC_PAGES).flatMap(([p, sources]) => entries(p, "monthly", 0.5, sources)),
  ];
}
