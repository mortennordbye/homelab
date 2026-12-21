import type { Metadata, Viewport } from "next";
import { Fragment_Mono, Source_Serif_4 } from "next/font/google";
import Script from "next/script";
import "../globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { CommandPalette } from "@/components/CommandPalette";
import { site } from "@/content/site";
import { certs } from "@/content/resume";
import { getAllWork } from "@/lib/work";
import { getAllPosts } from "@/lib/posts";
import { services } from "@/content/services";
import { services as servicesNo } from "@/content/no/services";
import { siteNo } from "@/content/no/site";
import { HTML_LANG, LANGS, isLang, localePath, type Lang } from "@/lib/i18n";
import { notFound } from "next/navigation";

// Inline before-paint script: force the dark palette class on <html> before
// first paint. The site is dark-only; the legacy localStorage 'theme' key
// (set by the now-removed toggle) is ignored — anyone with 'light' stored
// from before still lands on dark.
const themeBoot = `document.documentElement.classList.add('dark');document.documentElement.dataset.theme='dark';`;

/*
 * Two faces, no sans — see `theme` and `fonts` in content/brand.ts. Source
 * Serif carries headings and body alike via its optical-size axis: display
 * classes in globals.css ask for a light cut at opsz 60, prose a sturdy 12.
 */
const body = Source_Serif_4({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz"],
});

const mono = Fragment_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
  weight: ["400"],
});

// No separate display face any more. globals.css maps --font-display-face onto
// --font-body, so headings and prose share the family and differ only by the
// optical size the display classes request.

type Params = { params: Promise<{ lang: string }> };

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

// Only the two languages: /xx/ is a 404, not a third copy of the site.
export const dynamicParams = false;

function text(lang: Lang) {
  return lang === "no" ? siteNo : site;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return {
    ...baseMetadata,
    title: {
      default: `${site.firstName} ${site.lastName} | ${text(lang).titleRole}`,
      template: `%s | ${site.firstName} ${site.lastName}`,
    },
    description: text(lang).description,
    openGraph: { ...baseMetadata.openGraph, locale: lang === "no" ? "nb_NO" : "en_GB" },
  };
}

const baseMetadata: Metadata = {
  metadataBase: new URL(site.url),
  applicationName: `${site.firstName} ${site.lastName}`,
  authors: [
    { name: `${site.firstName} ${site.lastName}`, url: site.url },
    { name: site.name, url: site.url },
  ],
  creator: `${site.firstName} ${site.lastName}`,
  publisher: `${site.firstName} ${site.lastName}`,
  keywords: [
    `${site.firstName} ${site.lastName}`,
    site.name,
    "Morten V. Nordbye",
    "Nordbye",
    ...site.keywords,
  ],
  openGraph: {
    // Only the values that are genuinely site-wide. A literal title or url
    // here overrides every child route, so a shared case study previews as
    // the homepage. Title and description fall through from each page.
    type: "website",
    locale: "en_GB",
    siteName: `${site.firstName} ${site.lastName}`,
  },
  twitter: {
    card: "summary_large_image",
  },
  // No canonical here. metadata.alternates inherits into every child route,
  // so a value set on the layout points the whole site at "/" and deindexes
  // every case study. Each route declares its own.
  icons: {
    icon: [
      { url: "/favicon/favicon-32x32.png", sizes: "32x32" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16" },
    ],
    apple: "/favicon/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  robots: { index: true, follow: true },
  verification: {
    // Google Search Console site-ownership verification, carried over from the
    // previous portfolio so the existing Search Console property keeps working.
    google: "pW0Dln3ShXs7R0R610g7fo0jeDAkiSQfmzgLI_KJolE",
  },
};

export const viewport: Viewport = {
  // Dark only — the boot script forces .dark, so a light entry would paint
  // browser chrome that never matches the page.
  themeColor: "#0f1410",
  width: "device-width",
  initialScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": `${site.url}/#person`,
  name: `${site.firstName} ${site.lastName}`,
  alternateName: [site.name, "Morten V. Nordbye"],
  givenName: "Morten",
  additionalName: "Victor",
  familyName: site.lastName,
  jobTitle: site.role,
  description: site.description,
  url: site.url,
  image: `${site.url}/images/profile.webp`,
  email: `mailto:${site.email}`,
  nationality: { "@type": "Country", name: "Norway" },
  address: {
    "@type": "PostalAddress",
    addressLocality: "Oslo",
    addressRegion: "Oslo",
    addressCountry: "NO",
  },
  worksFor: {
    "@type": "Organization",
    name: "Nimtech",
    url: "https://nimtech.no",
  },
  // Generated from `certs`, never hand-listed. The hand-maintained version
  // drifted: it carried 4 of 7 credentials and appended exam codes the page
  // does not render, so the markup claimed strings no reader could see.
  hasCredential: certs.map((c) => ({
    "@type": "EducationalOccupationalCredential",
    name: c.title,
    credentialCategory: "certification",
    ...(c.credentialId ? { identifier: c.credentialId } : {}),
    ...(c.url ? { url: c.url } : {}),
    recognizedBy: { "@type": "Organization", name: c.issuer },
  })),
  sameAs: [...site.socials.map((s) => s.href), ...site.profiles],
  knowsAbout: site.keywords,
  knowsLanguage: [
    { "@type": "Language", name: "Norwegian", alternateName: "nb" },
    { "@type": "Language", name: "English", alternateName: "en" },
  ],
};

const websiteJsonLd = (lang: Lang) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${site.url}/#website`,
  url: site.url,
  // This is the site-name mechanism Google reads for the name shown above a
  // result, not a place for a tagline — "Name — Role" is the shape its
  // guidance says may be dropped. alternateName is where the shorter forms
  // go, and it is the only structured place the bare surname is declared.
  name: `${site.firstName} ${site.lastName}`,
  alternateName: [site.name, `${site.lastName}`, "Morten V. Nordbye"],
  inLanguage: lang === "no" ? ["nb-NO", "en-GB"] : ["en-GB", "nb-NO"],
  publisher: { "@id": `${site.url}/#person` },
});

export default async function RootLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode } & Params>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const workLite = getAllWork(lang).map((w) => ({ slug: w.slug, title: w.title }));
  const servicesLite = (lang === "no" ? servicesNo : services).map((s) => ({
    slug: s.slug,
    title: s.title,
  }));
  const postsLite = getAllPosts(lang).map((p) => ({ slug: p.slug, title: p.title }));
  return (
    <html
      lang={HTML_LANG[lang]}
      suppressHydrationWarning
      className={`${body.variable} ${mono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
        {/* In the head and not in metadata.alternates: a route that sets its own
            alternates replaces the layout's, and the feed link would vanish there. */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title={lang === "no" ? `${site.firstName} ${site.lastName}, blogg` : `${site.firstName} ${site.lastName}: blog`}
          href={localePath(lang, "/blog/index.xml")}
        />
        {/* Next's <Image priority> on the Hero portrait already emits a
            high-priority preload for /images/profile.webp — no explicit
            <link> needed here. Texture preloads were removed because the
            globe is mobile-gated + idle-deferred. */}
      </head>
      <body className="bg-bg text-fg min-h-screen flex flex-col">
        <Header lang={lang} />
        <main className="relative flex-1">{children}</main>
        <Footer lang={lang} />
        <ScrollToTop lang={lang} />
        <CommandPalette lang={lang} work={workLite} services={servicesLite} posts={postsLite} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({ ...jsonLd, description: text(lang).description }) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd(lang)) }}
        />
        {/* Cloudflare Web Analytics — token carried over from the previous
            portfolio so analytics continue on the same CF Analytics property. */}
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          strategy="afterInteractive"
          data-cf-beacon='{"token": "2451029669d244fe95bc0fb7635a985b"}'
        />
      </body>
    </html>
  );
}
