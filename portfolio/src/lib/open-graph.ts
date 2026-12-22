import type { Metadata } from "next";
import { site } from "@/content/site";
import type { Lang } from "@/lib/i18n";

type OpenGraph = NonNullable<Metadata["openGraph"]>;

/**
 * A page's `openGraph` replaces the layout's as a whole, image included. So every
 * page that sets one goes through here, or its shared link has no preview.
 */
export function openGraph(lang: Lang, page: OpenGraph = {}): OpenGraph {
  return {
    type: "website",
    siteName: `${site.firstName} ${site.lastName}`,
    locale: lang === "no" ? "nb_NO" : "en_GB",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${site.name}, ${site.role}` }],
    ...page,
  };
}
