import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { getAllWork } from "@/lib/work";
import { getAllPosts } from "@/lib/posts";
import { services } from "@/content/services";
import { localePath } from "@/lib/i18n";

export const dynamic = "force-static";

// trailingSlash is on, so every entry needs the slash the site actually
// serves or the sitemap points at a redirect.
const STATIC_PATHS = ["/fun/", "/api/", "/infrastructure/", "/brand/"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const languages = { en: `${site.url}/`, nb: `${site.url}/no/` };

  return [
    {
      url: `${site.url}/`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 1,
      alternates: { languages },
    },
    {
      url: `${site.url}/no/`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.9,
      alternates: { languages },
    },
    ...services.flatMap((s) => {
      const path = `/services/${s.slug}/`;
      const alternates = {
        languages: { en: `${site.url}${path}`, nb: `${site.url}${localePath("no", path)}` },
      };
      return [path, localePath("no", path)].map((p) => ({
        url: `${site.url}${p}`,
        lastModified,
        changeFrequency: "yearly" as const,
        priority: 0.8,
        alternates,
      }));
    }),
    ...getAllWork().map((w) => ({
      url: `${site.url}/work/${w.slug}/`,
      lastModified,
      changeFrequency: "yearly" as const,
      priority: 0.8,
    })),
    {
      url: `${site.url}/blog/`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    },
    ...getAllPosts().map((p) => ({
      url: `${site.url}/blog/${p.slug}/`,
      lastModified: new Date(`${p.date}T00:00:00Z`),
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
    ...STATIC_PATHS.map((p) => ({
      url: `${site.url}${p}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
