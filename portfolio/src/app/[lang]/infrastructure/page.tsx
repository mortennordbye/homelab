import type { Metadata } from "next";
import { pageMeta } from "@/content/pages";
import { Section } from "@/components/primitives/Section";
import { Reveal } from "@/components/primitives/Reveal";
import { LiveStatus } from "@/components/infrastructure/LiveStatus";
import { Pipeline } from "@/components/infrastructure/Pipeline";
import * as en from "@/content/infrastructure";
import * as no from "@/content/no/infrastructure";
import type { ClusterStatus } from "@/lib/cluster-feed";
import { readClusterStatus } from "@/lib/cluster-status";
import type { Dict, Lang } from "@/lib/i18n";
import { pageLang, type LangParams } from "@/lib/page-lang";

const path = (lang: Lang) => (lang === "no" ? "/no/infrastructure/" : "/infrastructure/");

const text: Dict<{
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  intro: string;
  requestEyebrow: string;
  requestHeading: string;
  requestDescription: string;
  deployEyebrow: string;
  deployHeading: string;
  deployBefore: string;
  deployAfter: string;
  numbersEyebrow: string;
  numbersHeading: string;
  feedBefore: string;
  fallback: string;
  decisions: string;
  credentials: string;
  timestamp: string;
  refreshed: string;
  example: string;
  platformEyebrow: string;
  platformHeading: string;
  platformBefore: string;
  repo: string;
}> = {
  en: {
    ...pageMeta.infrastructure,
    eyebrow: "infrastructure",
    heading: "The machinery behind the page.",
    intro:
      "The page you are reading was built by CI, pushed to a registry, and reconciled by ArgoCD onto a self-hosted Talos Kubernetes cluster in Oslo. The instrument below is reading that cluster.",
    requestEyebrow: "the request path",
    requestHeading: "How this page reached you.",
    requestDescription: "Every request crosses this chain. Each hop maps to a manifest in the repo.",
    deployEyebrow: "the deploy path",
    deployHeading: "How a commit becomes this page.",
    deployBefore: "Nothing is applied by hand. A push to",
    deployAfter: " is the only deploy action that exists. ArgoCD reconciles the rest.",
    numbersEyebrow: "how the numbers get here",
    numbersHeading: "A live pulse, no cluster keys in the open.",
    feedBefore:
      "This site runs as a Next.js server, but the pod serving it still has no access to the Kubernetes API. A small CronJob inside the cluster gathers the facts every few minutes, from the Kubernetes API, ArgoCD, and cert-manager, and writes them to a ConfigMap. The API reads that ConfigMap and serves it at",
    fallback:
      "The page fetches that endpoint client-side. If the fetch fails, the screen falls back to a build-time snapshot and says so. The page never breaks because the homelab is having a bad day.",
    decisions: "design decisions",
    credentials:
      "Serving a status endpoint doesn't mean handing it cluster credentials. The web pod only reads a ConfigMap the publisher writes; it holds no Kubernetes API access of its own. The publisher's RBAC reads the objects it reports on, pinned to resource names where the API allows it, and writes one ConfigMap.",
    timestamp:
      "The screen checks the timestamp too. Data older than 15 minutes is reported as stale rather than shown as operational.",
    refreshed: "refreshed every 5 min",
    example: "example \u2014 feed unavailable",
    platformEyebrow: "the platform underneath",
    platformHeading: "What keeps it honest.",
    platformBefore: "The moving parts behind the diagrams above. Every manifest lives in",
    repo: "the homelab repo",
  },
  no: {
    title: "Infrastruktur",
    description:
      "Denne nettsiden kjører på et eget Kubernetes-cluster med Talos, og Argo CD ruller ut endringene. Her ser du veien en forespørsel tar, pipelinen for utrulling og status fra clusteret i sanntid.",
    eyebrow: "infrastruktur",
    heading: "Maskineriet bak siden.",
    intro:
      "Siden du leser nå, er bygget i CI, lagt i et registry og rullet ut av Argo CD til et eget Kubernetes-cluster med Talos, her i Oslo. Instrumentet under viser status fra det samme clusteret.",
    requestEyebrow: "veien inn",
    requestHeading: "Slik kom denne siden fram til deg.",
    requestDescription:
      "Hver forespørsel går gjennom denne kjeden. Hvert ledd svarer til et manifest i repoet.",
    deployEyebrow: "veien ut",
    deployHeading: "Slik blir en commit til denne siden.",
    deployBefore: "Jeg endrer ingenting i clusteret for hånd. En push til",
    deployAfter: " er den eneste måten å rulle ut på, og Argo CD synkroniserer resten.",
    numbersEyebrow: "slik kommer tallene hit",
    numbersHeading: "Status i sanntid, uten å gi bort nøklene til clusteret.",
    feedBefore:
      "Nettsiden kjører som en Next.js-server, men poden som serverer den, har ingen tilgang til Kubernetes-API-et. En liten CronJob i clusteret henter status med noen minutters mellomrom fra Kubernetes-API-et, Argo CD og cert-manager, og skriver den til et ConfigMap. API-et leser dette ConfigMap-et og serverer det på",
    fallback:
      "Siden henter dette endepunktet i nettleseren. Hvis kallet feiler, viser skjermen et øyeblikksbilde fra bygget og sier det rett ut. Siden går aldri i stykker fordi homelaben har en dårlig dag.",
    decisions: "designvalg",
    credentials:
      "Et statusendepunkt skal ikke gi nettsiden tilgang til clusteret. Web-poden leser bare et ConfigMap som jobben skriver, og har ingen egen tilgang til Kubernetes-API-et. Jobben har RBAC som gir lesetilgang til objektene den rapporterer om, låst til ressursnavn der API-et tillater det, og skrivetilgang til ett ConfigMap.",
    timestamp:
      "Skjermen sjekker også tidsstempelet. Data som er eldre enn 15 minutter, blir vist som gamle og ikke som i drift.",
    refreshed: "oppdateres hvert 5. minutt",
    example: "eksempel · får ikke hentet statusdata",
    platformEyebrow: "plattformen under",
    platformHeading: "Det som holder alt på plass.",
    platformBefore: "Komponentene bak diagrammene over. Alle manifestene ligger i",
    repo: "repoet for homelaben",
  },
};

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await pageLang(params);
  return {
    title: text[lang].title,
    description: text[lang].description,
    alternates: {
      canonical: path(lang),
      languages: {
        en: "/infrastructure/",
        nb: "/no/infrastructure/",
        "x-default": "/infrastructure/",
      },
      // The Markdown copy is English.
      ...(lang === "en" ? { types: { "text/markdown": "/infrastructure.md" } } : {}),
    },
  };
}

// The block below is captioned as this endpoint's response and says it
// refreshes every five minutes, so it is rendered from the same ConfigMap the
// endpoint reads rather than a pasted string. A pasted one was three months
// stale and about to publish an expired certificate as current cluster state.
// `history` is truncated to its first entry; the real array is 30 days long.
function renderStatusJson(s: ClusterStatus): string {
  const line = (k: string, v: unknown) => `  ${JSON.stringify(k)}: ${v}`;
  const parts = [
    line("generatedAt", JSON.stringify(s.generatedAt ?? null)),
    line("build", JSON.stringify(s.build ?? null)),
    line("deployedAt", JSON.stringify(s.deployedAt ?? null)),
    line(
      "argocd",
      `{\n    "sync": ${JSON.stringify(s.argocd?.sync ?? null)},\n    "health": ${JSON.stringify(s.argocd?.health ?? null)},\n    "syncedAt": ${JSON.stringify(s.argocd?.syncedAt ?? null)}\n  }`,
    ),
    line(
      "nodes",
      `{ "ready": ${s.nodes?.ready ?? 0}, "total": ${s.nodes?.total ?? 0} }`,
    ),
    line(
      "versions",
      `{ "talos": ${JSON.stringify(s.versions?.talos ?? null)}, "kubernetes": ${JSON.stringify(s.versions?.kubernetes ?? null)} }`,
    ),
    line("cert", `{ "notAfter": ${JSON.stringify(s.cert?.notAfter ?? null)} }`),
  ];
  const first = s.history?.[0];
  if (first) {
    parts.push(
      line(
        "history",
        `[{ "d": ${JSON.stringify(first.d)}, "ok": ${first.ok}, "total": ${first.total} }, ...]`,
      ),
    );
  }
  return `{\n${parts.join(",\n")}\n}`;
}

// Two inks, no hue: the payload is a document, and the page's only colour
// lives inside the instrument's glass.
function JsonCode({ code }: { code: string }) {
  return (
    <>
      {code.split(/("[^"]*":|"[^"]*"|\d+)/g).map((part, i) => {
        if (part.endsWith('":')) {
          return (
            <span key={i}>
              <span className="text-fg">{part.slice(0, -1)}</span>:
            </span>
          );
        }
        if (part.startsWith('"') || /^\d+$/.test(part)) {
          return (
            <span key={i} className="text-fg-2">
              {part}
            </span>
          );
        }
        return part;
      })}
    </>
  );
}

// Per request, not ISR: the status ConfigMap is not mounted during the image
// build, so anything prerendered bakes in the "feed unavailable" fallback and
// serves it from every cold pod. The route behind this block does the same.
export const dynamic = "force-dynamic";

export default async function InfrastructurePage({ params }: LangParams) {
  const lang = await pageLang(params);
  const t = text[lang];
  const { requestPath, deployPath, platform } = lang === "no" ? no : en;
  const { live, data: status } = await readClusterStatus();
  const statusJson = renderStatusJson(status);
  return (
    <main className="pt-32">
      {/* The front page makes the claim ("this site is the case study"); this
          page assumes it and shows the machinery. */}
      <Section
        eyebrow={t.eyebrow}
        heading={t.heading}
        headingLevel={1}
        description={t.intro}
      >
        <LiveStatus lang={lang} />
      </Section>

      <Section
        eyebrow={t.requestEyebrow}
        heading={t.requestHeading}
        description={t.requestDescription}
        className="border-t border-line"
      >
        <Pipeline hops={requestPath} />
      </Section>

      <Section
        eyebrow={t.deployEyebrow}
        heading={t.deployHeading}
        description={
          <>
            {t.deployBefore}{" "}
            <span className="font-mono text-sm text-fg">main</span>
            {t.deployAfter}
          </>
        }
        className="border-t border-line"
      >
        <Pipeline hops={deployPath} variant="steps" />
      </Section>

      <Section
        eyebrow={t.numbersEyebrow}
        heading={t.numbersHeading}
        className="border-t border-line"
      >
        <div className="grid gap-10 md:grid-cols-2 md:gap-12">
          <div className="space-y-4 text-fg-2 leading-relaxed">
            <p>
              {t.feedBefore}{" "}
              <code className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.82em] text-fg">
                /api/v1/infra
              </code>
              .
            </p>
            <p>{t.fallback}</p>
            <div className="space-y-4 border-t border-line pt-5 text-sm">
              <p className="eyebrow text-[0.65rem]">{t.decisions}</p>
              <p>{t.credentials}</p>
              <p>{t.timestamp}</p>
            </div>
          </div>
          <Reveal className="overflow-hidden rounded-[2px] border border-line bg-bg-2">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5 font-mono text-xs">
              <span className="text-fg-2">GET /api/v1/infra</span>
              <span className="text-fg-3">
                {live ? t.refreshed : t.example}
              </span>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[0.78rem] leading-relaxed text-fg-3">
              <JsonCode code={statusJson} />
            </pre>
          </Reveal>
        </div>
      </Section>

      <Section
        eyebrow={t.platformEyebrow}
        heading={t.platformHeading}
        description={
          <>
            {t.platformBefore}{" "}
            <a
              href="https://github.com/mortennordbye/Homelab"
              className="focus-ring text-fg underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              {t.repo}
            </a>
            .
          </>
        }
        className="border-t border-line"
      >
        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {platform.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.05}>
              <div className="border-t border-line pt-4">
                <p className="border-l-2 border-brass pl-3 font-mono text-sm font-semibold text-fg">
                  {p.name}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-fg-3">{p.role}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>
    </main>
  );
}
