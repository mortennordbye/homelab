import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { getAllWork } from "@/lib/work";
import { getAllPosts } from "@/lib/posts";
import { services } from "@/content/services";
import { hasNorwegian, localePath } from "@/lib/i18n";

export const dynamic = "force-static";

type Freq = "weekly" | "monthly" | "yearly";

// trailingSlash is on, so every path needs the slash the site actually
// serves or the sitemap points at a redirect.
const STATIC_PATHS = ["/place/", "/api/", "/infrastructure/", "/brand/"] as const;

/** A page, plus its Norwegian version and the hreflang pair when it has one. */
function entries(path: string, changeFrequency: Freq, priority: number, lastModified: Date) {
  if (!hasNorwegian(path)) {
    return [{ url: `${site.url}${path}`, lastModified, changeFrequency, priority }];
  }
  const no = localePath("no", path);
  const alternates = { languages: { en: `${site.url}${path}`, nb: `${site.url}${no}` } };
  return [path, no].map((p) => ({
    url: `${site.url}${p}`,
    lastModified,
    changeFrequency,
    priority: p === path ? priority : Math.round(priority * 90) / 100,
    alternates,
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...entries("/", "monthly", 1, now),
    ...services.flatMap((s) => entries(`/services/${s.slug}/`, "yearly", 0.8, now)),
    ...getAllWork().flatMap((w) => entries(`/work/${w.slug}/`, "yearly", 0.8, now)),
    ...entries("/blog/", "weekly", 0.8, now),
    ...getAllPosts().flatMap((p) =>
      entries(`/blog/${p.slug}/`, "yearly", 0.7, new Date(`${p.date}T00:00:00Z`)),
    ),
    ...STATIC_PATHS.flatMap((p) => entries(p, "monthly", 0.5, now)),
  ];
}
