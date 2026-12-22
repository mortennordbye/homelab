import Link from "next/link";
import { Fragment } from "react";
import { site } from "@/content/site";
import { FooterStamp } from "@/components/FooterStamp";
import { ArrowUpRight } from "@/components/icons";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

const buildSha = (process.env.NEXT_PUBLIC_BUILD_SHA ?? "dev").slice(0, 7);
const buildYear = new Date().getFullYear();

const REPO = "https://github.com/mortennordbye/homelab";

const linkClass =
  "focus-ring text-fg underline decoration-accent decoration-2 underline-offset-4 hover:text-accent";
const rowLinkClass =
  "focus-ring underline decoration-line underline-offset-4 hover:text-accent hover:decoration-accent";

/**
 * The colophon, in a printer's order: type first, then press. Every line must
 * be true of the repository, not remembered — and deliberately no version
 * numbers: Renovate moves those weekly, and the live ones belong on
 * /infrastructure where they are read from the cluster.
 */
type Row = { label: string; value: React.ReactNode };

const rowLink = (href: string, label: string) => (
  <Link href={href} className={rowLinkClass}>
    {label}
  </Link>
);

const source = (
  <a href={REPO} target="_blank" rel="noopener noreferrer" className={rowLinkClass}>
    mortennordbye/homelab
  </a>
);

const COLOPHON: Dict<Row[]> = {
  en: [
    { label: "set in", value: "Source Serif 4 · Fragment Mono" },
    { label: "designed to", value: rowLink("/brand/", "the brand spec") },
    { label: "built with", value: "Next.js · React · Tailwind · TypeScript" },
    { label: "runs as", value: "distroless Node · non-root · read-only root" },
    { label: "runs on", value: rowLink("/infrastructure/", "a six-node Talos cluster in Oslo") },
    { label: "delivered by", value: "GitHub Actions → GHCR → Kargo → ArgoCD" },
    { label: "source", value: source },
    { label: "readable as", value: rowLink("/api/", "JSON over the public API") },
    { label: "askable as", value: rowLink("/api/#mcp", "an MCP server") },
  ],
  no: [
    { label: "satt med", value: "Source Serif 4 · Fragment Mono" },
    { label: "designet etter", value: rowLink("/brand/", "designspesifikasjonen") },
    { label: "bygget med", value: "Next.js · React · Tailwind · TypeScript" },
    { label: "kjører som", value: "distroless Node · ikke root · skrivebeskyttet rotfilsystem" },
    {
      label: "kjører på",
      value: rowLink(localePath("no", "/infrastructure/"), "et Talos-cluster med seks noder i Oslo"),
    },
    { label: "levert av", value: "GitHub Actions → GHCR → Kargo → Argo CD" },
    { label: "kildekode", value: source },
    { label: "kan leses som", value: rowLink("/api/", "JSON fra det åpne API-et") },
    { label: "kan spørres som", value: rowLink("/api/#mcp", "en MCP-server") },
  ],
};

const text: Dict<{
  plate: string;
  heading: string;
  note: string;
  room: string;
  elsewhere: string;
  other: { label: string; href: string; lang: string };
  location: string;
}> = {
  en: {
    plate: "how this is made",
    heading: "Built and shipped from a six-node Talos cluster in Oslo.",
    note: "The note a printer leaves at the back of a book, naming the type, the press and the paper. This one is for a site that deploys itself. If you would rather look around than read, you can see the same work at",
    room: "my place",
    elsewhere: "elsewhere",
    other: { label: "Norsk", href: "/no/", lang: "nb" },
    location: site.location,
  },
  no: {
    plate: "slik er siden laget",
    heading: "Bygget og levert fra et Talos-cluster med seks noder i Oslo.",
    note: "Kolofonen er notatet trykkeriet legger bakerst i en bok. Det forteller om skrift, presse og papir. Denne hører til en nettside som ruller seg selv ut. Vil du heller se deg om enn å lese, finner du det samme arbeidet",
    room: "hjemme hos meg",
    elsewhere: "andre steder",
    other: { label: "English", href: "/", lang: "en" },
    location: "Oslo, Norge",
  },
};

export function Footer({ lang }: { lang: Lang }) {
  const t = text[lang];
  return (
    <footer className="mt-32 section-rule bg-bg-2">
      <div className="mx-auto grid max-w-[var(--container-wide)] gap-12 px-6 py-16 md:grid-cols-12 md:gap-8 md:px-8">
        <div className="md:col-span-7">
          {/* The brass rule, like every other section head on the site. The
              bare .eyebrow this used to carry is the label for post dates and
              proof blocks, one level down from a section of its own. */}
          <p><span className="section-label">{t.plate}</span></p>
          <h2 className="mt-4 text-h2 text-fg">
            {t.heading}
          </h2>
          <p className="mt-4 max-w-md text-fg-2">
            {t.note}{" "}
            <Link href={localePath(lang, "/place/")} className={linkClass}>
              {t.room}
            </Link>
            .
          </p>

          <dl className="mt-8 grid max-w-lg grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 font-mono text-xs">
            {COLOPHON[lang].map((row) => (
              <Fragment key={row.label}>
                <dt className="whitespace-nowrap uppercase tracking-[0.14em] text-fg-3">
                  {row.label}
                </dt>
                <dd className="text-fg-2">{row.value}</dd>
              </Fragment>
            ))}
          </dl>
        </div>

        <div className="md:col-span-5">
          <p><span className="section-label">{t.elsewhere}</span></p>
          <ul className="mt-4 space-y-2">
            {site.socials.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring text-fg-2 hover:text-fg"
                >
                  {s.label}{" "}
                  <ArrowUpRight size={14} className="inline-block align-baseline" />
                </a>
              </li>
            ))}
            <li>
              <Link
                href={t.other.href}
                hrefLang={t.other.lang}
                lang={t.other.lang}
                className="focus-ring text-fg-2 hover:text-fg"
              >
                {t.other.label}
              </Link>
            </li>
            <li>
              <a
                href={`mailto:${site.email}`}
                className="focus-ring text-fg-2 hover:text-fg"
              >
                {site.email}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="section-rule">
        <div className="mx-auto flex max-w-[var(--container-wide)] flex-col gap-2 px-6 py-6 font-mono text-xs text-fg-3 md:flex-row md:items-center md:justify-between md:px-8">
          <p>
            © {buildYear} {site.name}. {t.location}.
          </p>
          <FooterStamp buildSha={buildSha} repo={REPO} />
        </div>
      </div>
    </footer>
  );
}
