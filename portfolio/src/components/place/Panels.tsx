"use client";

import {
  buildUptime,
  certDaysLeft,
  relative,
  type ClusterStatus,
  type FeedState,
} from "@/lib/cluster-feed";
import type { Dict, Lang } from "@/lib/i18n";

// Accents come from the site tokens so the room reads as the same product.
export const ACCENT = {
  brand: "#65a16e",
  green: "#65a16e",
  violet: "#9077d4",
  info: "#5ca9c3",
  copper: "#c9713f",
  amber: "#d8b477",
  red: "#d18e83",
} as const;

export type PanelId =
  | "cluster"
  | "delivery"
  | "apps"
  | "uptime"
  | "capacity"
  | "certs"
  | "feed";

// ---------------------------------------------------------------------------
// Shared bits of panel furniture
// ---------------------------------------------------------------------------

function Row({
  k,
  v,
  tone,
}: {
  k: string;
  v: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-[3px]">
      <span className="text-[#6e8371]">{k}</span>
      <span className="tabular-nums" style={tone ? { color: tone } : undefined}>
        {v}
      </span>
    </div>
  );
}

function Big({
  value,
  unit,
  tone,
}: {
  value: React.ReactNode;
  unit?: string;
  tone?: string;
}) {
  return (
    <div className="flex items-baseline gap-2 leading-none">
      <span
        className="text-[46px] font-semibold tabular-nums tracking-tight"
        style={{ color: tone ?? "#eaf3eb" }}
      >
        {value}
      </span>
      {unit && <span className="text-[15px] text-[#6e8371]">{unit}</span>}
    </div>
  );
}

function Bar({ pct, tone }: { pct: number; tone: string }) {
  return (
    <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#1b261d]">
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.max(2, Math.min(100, pct * 100))}%`,
          background: tone,
          boxShadow: `0 0 12px ${tone}99`,
        }}
      />
    </div>
  );
}

function Empty({ what, note }: { what: string; note: string }) {
  return (
    <p className="pt-6 text-center text-[13px] leading-relaxed text-[#536656]">
      {what}
      <br />
      <span className="text-[#435346]">{note}</span>
    </p>
  );
}

const dot = (tone: string) => (
  <span
    className="inline-block h-[7px] w-[7px] rounded-full"
    style={{ background: tone, boxShadow: `0 0 8px ${tone}` }}
  />
);

function healthTone(health: string, sync: string): string {
  if (health === "Healthy" && sync === "Synced") return ACCENT.green;
  if (health === "Degraded" || health === "Missing") return ACCENT.red;
  return ACCENT.amber;
}

// ---------------------------------------------------------------------------
// The panels
// ---------------------------------------------------------------------------

export type PanelDef = {
  id: PanelId;
  title: string;
  accent: string;
  /** Rendered inside the screen. Kept pure so it can re-render every poll. */
  body: (s: PanelProps) => React.ReactNode;
};

export type PanelProps = {
  status: ClusterStatus | null;
  feed: FeedState;
  stale: boolean;
  ok: boolean;
  nodes: { ready: number; total: number };
  argocd: { sync: string; health: string; syncedAt?: string };
};

const text: Dict<{
  notReported: string;
  cluster: string;
  nodesReady: string;
  unknown: string;
  healthy: string;
  attention: string;
  delivery: string;
  deployed: string;
  pinned: string;
  argoSync: string;
  argoHealth: string;
  synced: string;
  writePath: string;
  gitOnly: string;
  apps: string;
  noApps: string;
  appsUnit: string;
  needAttention: string;
  uptime: string;
  noHistory: string;
  na: string;
  samples: string;
  daysAgo: string;
  gaps: string;
  today: string;
  capacity: string;
  noCapacity: string;
  cpu: string;
  cores: string;
  memory: string;
  pods: string;
  requests: string;
  certs: string;
  noCerts: string;
  daysLeft: string;
  autoRenews: string;
  firstExpiry: string;
  rotated: string;
  feed: string;
  checking: string;
  snapshot: string;
  stale: string;
  live: string;
  generated: string;
  publisher: string;
  publisherValue: string;
  staleAfter: string;
  k8sAccess: string;
  none: string;
  snapshotNote: string;
  staleNote: string;
  liveNote: string;
}> = {
  en: {
    notReported: "publisher does not report this yet",
    cluster: "CLUSTER",
    nodesReady: "nodes ready",
    unknown: "unknown",
    healthy: "healthy",
    attention: "attention",
    delivery: "DELIVERY",
    deployed: "deployed",
    pinned: "pinned to commit SHA",
    argoSync: "argocd sync",
    argoHealth: "argocd health",
    synced: "synced",
    writePath: "write path",
    gitOnly: "git only",
    apps: "APPLICATIONS",
    noApps: "No per-application data.",
    appsUnit: "apps",
    needAttention: "need attention",
    uptime: "UPTIME · 30 DAYS",
    noHistory: "No sampled history.",
    na: "n/a",
    samples: "healthy samples · observed in-cluster",
    daysAgo: "30d ago",
    gaps: "gaps = no samples",
    today: "today",
    capacity: "CAPACITY",
    noCapacity: "No capacity data.",
    cpu: "cpu requested",
    cores: "cores",
    memory: "memory requested",
    pods: "pods scheduled",
    requests: "requests, not live usage — what the scheduler has committed",
    certs: "CERTIFICATES",
    noCerts: "No certificate data.",
    daysLeft: "days left",
    autoRenews: "auto-renews · Let's Encrypt via cert-manager",
    firstExpiry: "days to first expiry",
    rotated: "issued and rotated without human hands",
    feed: "FEED STATUS",
    checking: "checking",
    snapshot: "snapshot",
    stale: "stale",
    live: "live",
    generated: "generated",
    publisher: "publisher",
    publisherValue: "CronJob · every 5 min",
    staleAfter: "stale after",
    k8sAccess: "web pod k8s access",
    none: "none",
    snapshotNote: "Live feed unreachable. These are build-time snapshot values, not current cluster state.",
    staleNote: "Data is older than the staleness window. Treat these numbers as unverified.",
    liveNote: "A CronJob reads the Kubernetes API and writes a ConfigMap. This pod only reads that file.",
  },
  no: {
    notReported: "kilden rapporterer ikke dette ennå",
    cluster: "CLUSTER",
    nodesReady: "noder klare",
    unknown: "ukjent",
    healthy: "i orden",
    attention: "bør sjekkes",
    delivery: "UTRULLING",
    deployed: "rullet ut",
    pinned: "låst til commit-SHA",
    argoSync: "argocd sync",
    argoHealth: "argocd health",
    synced: "synkronisert",
    writePath: "skrivevei",
    gitOnly: "kun git",
    apps: "APPLIKASJONER",
    noApps: "Ingen data per applikasjon.",
    appsUnit: "apper",
    needAttention: "bør sjekkes",
    uptime: "OPPETID · 30 DAGER",
    noHistory: "Ingen målehistorikk.",
    na: "ingen",
    samples: "friske målinger · målt i clusteret",
    daysAgo: "for 30 d siden",
    gaps: "hull = ingen målinger",
    today: "i dag",
    capacity: "KAPASITET",
    noCapacity: "Ingen kapasitetsdata.",
    cpu: "reservert cpu",
    cores: "kjerner",
    memory: "reservert minne",
    pods: "planlagte pods",
    requests: "reservert, ikke faktisk bruk. Dette har scheduleren satt av",
    certs: "SERTIFIKATER",
    noCerts: "Ingen sertifikatdata.",
    daysLeft: "dager igjen",
    autoRenews: "fornyes automatisk · Let's Encrypt via cert-manager",
    firstExpiry: "dager til første utløp",
    rotated: "utstedes og byttes uten manuelt arbeid",
    feed: "DATAKILDE",
    checking: "sjekker",
    snapshot: "snapshot",
    stale: "utdatert",
    live: "live",
    generated: "generert",
    publisher: "kilde",
    publisherValue: "CronJob · hvert 5. min",
    staleAfter: "utdatert etter",
    k8sAccess: "k8s-tilgang for webpoden",
    none: "ingen",
    snapshotNote: "Live-data er utilgjengelig. Dette er verdier fra byggetidspunktet, ikke status i clusteret nå.",
    staleNote: "Dataene er eldre enn grensen for utdaterte data. Regn tallene som ubekreftede.",
    liveNote: "En CronJob leser Kubernetes-API-et og skriver et ConfigMap. Denne poden leser bare den filen.",
  },
};

/** The panels in a language. Titles and labels change, the data does not. */
export function panelsFor(lang: Lang): PanelDef[] {
  const t = text[lang];
  return [
  {
    id: "cluster",
    title: t.cluster,
    accent: ACCENT.brand,
    body: ({ status, nodes }) => {
      const allReady = nodes.ready === nodes.total;
      return (
        <>
          <Big
            value={
              <>
                {nodes.ready}
                <span className="text-[26px] text-[#6e8371]">/{nodes.total}</span>
              </>
            }
            unit={t.nodesReady}
            tone={allReady ? ACCENT.green : ACCENT.amber}
          />
          <div className="mt-5 space-y-[2px] border-t border-[#202e23] pt-4">
            <Row k="talos" v={status?.versions?.talos ?? t.unknown} />
            <Row k="kubernetes" v={status?.versions?.kubernetes ?? t.unknown} />
            <Row
              k="control plane"
              v={allReady ? t.healthy : t.attention}
              tone={allReady ? ACCENT.green : ACCENT.amber}
            />
          </div>
          <div className="mt-4 flex gap-[5px]">
            {Array.from({ length: nodes.total }).map((_, i) => (
              <div
                key={i}
                className="h-[26px] flex-1 rounded-[2px]"
                style={{
                  background: i < nodes.ready ? `${ACCENT.green}2e` : "#202e23",
                  borderTop: `2px solid ${i < nodes.ready ? ACCENT.green : "#38483b"}`,
                }}
              />
            ))}
          </div>
        </>
      );
    },
  },
  {
    id: "delivery",
    title: t.delivery,
    accent: ACCENT.violet,
    body: ({ status, argocd }) => {
      const synced = argocd.sync === "Synced";
      const healthy = argocd.health === "Healthy";
      return (
        <>
          <Big value={status?.build ?? "dev"} tone={ACCENT.violet} />
          <p className="mt-2 text-[13px] text-[#6e8371]">
            {relative(status?.deployedAt, lang)
              ? `${t.deployed} ${relative(status?.deployedAt, lang)}`
              : t.pinned}
          </p>
          <div className="mt-5 space-y-[2px] border-t border-[#202e23] pt-4">
            <Row
              k={t.argoSync}
              v={
                <span className="inline-flex items-center gap-2">
                  {dot(synced ? ACCENT.green : ACCENT.amber)}
                  {argocd.sync}
                </span>
              }
            />
            <Row
              k={t.argoHealth}
              v={
                <span className="inline-flex items-center gap-2">
                  {dot(healthy ? ACCENT.green : ACCENT.amber)}
                  {argocd.health}
                </span>
              }
            />
            <Row k={t.synced} v={relative(argocd.syncedAt, lang) ?? t.unknown} />
            <Row k={t.writePath} v={t.gitOnly} />
          </div>
        </>
      );
    },
  },
  {
    id: "apps",
    title: t.apps,
    accent: ACCENT.info,
    body: ({ status }) => {
      const apps = status?.gitops?.applications?.list;
      if (!apps?.length) return <Empty what={t.noApps} note={t.notReported} />;
      const degraded = apps.filter(
        (a) => a.health !== "Healthy" || a.sync !== "Synced",
      ).length;
      return (
        <>
          <div className="flex items-baseline justify-between">
            <Big value={apps.length} unit={t.appsUnit} tone={ACCENT.info} />
            {degraded > 0 && (
              <span className="text-[13px]" style={{ color: ACCENT.amber }}>
                {degraded} {t.needAttention}
              </span>
            )}
          </div>
          <div className="mt-4 space-y-[2px] border-t border-[#202e23] pt-3">
            {apps.slice(0, 9).map((a) => (
              <Row
                key={a.name}
                k={a.name}
                v={
                  <span className="inline-flex items-center gap-2">
                    {dot(healthTone(a.health, a.sync))}
                    <span className="text-[#98ae9c]">
                      {a.sync} / {a.health}
                    </span>
                  </span>
                }
              />
            ))}
          </div>
        </>
      );
    },
  },
  {
    id: "uptime",
    title: t.uptime,
    accent: ACCENT.green,
    body: ({ status }) => {
      const uptime = buildUptime(status?.history, lang);
      if (!uptime) return <Empty what={t.noHistory} note={t.notReported} />;
      return (
        <>
          <Big value={uptime.overall ?? t.na} tone={ACCENT.green} />
          <p className="mt-2 text-[13px] text-[#6e8371]">
            {t.samples}
          </p>
          <div className="mt-6 flex h-[74px] items-stretch gap-[3px]">
            {uptime.days.map((day) => (
              <div
                key={day.d}
                className="flex-1 rounded-[2px]"
                style={{
                  background:
                    day.pct === null
                      ? "#202e23"
                      : day.pct >= 0.995
                        ? ACCENT.green
                        : ACCENT.red,
                  opacity: day.pct === null ? 1 : 0.55 + 0.45 * day.pct,
                  boxShadow:
                    day.pct === null
                      ? "none"
                      : `0 0 10px ${day.pct >= 0.995 ? ACCENT.green : ACCENT.red}66`,
                }}
              />
            ))}
          </div>
          <div className="mt-3 flex justify-between text-[12px] text-[#536656]">
            <span>{t.daysAgo}</span>
            <span>{t.gaps}</span>
            <span>{t.today}</span>
          </div>
        </>
      );
    },
  },
  {
    id: "capacity",
    title: t.capacity,
    accent: ACCENT.copper,
    body: ({ status }) => {
      const c = status?.capacity;
      if (!c) return <Empty what={t.noCapacity} note={t.notReported} />;
      const cpu = c.cpuRequested / c.cpuAllocatable;
      const mem = c.memRequestedGi / c.memAllocatableGi;
      const pods = c.pods / c.podCapacity;
      const tone = (r: number) =>
        r > 0.85 ? ACCENT.red : r > 0.7 ? ACCENT.amber : ACCENT.copper;
      return (
        <div className="space-y-5 pt-1">
          <div>
            <div className="mb-2 flex justify-between text-[14px]">
              <span className="text-[#6e8371]">{t.cpu}</span>
              <span className="tabular-nums">
                {c.cpuRequested} / {c.cpuAllocatable} {t.cores}
              </span>
            </div>
            <Bar pct={cpu} tone={tone(cpu)} />
          </div>
          <div>
            <div className="mb-2 flex justify-between text-[14px]">
              <span className="text-[#6e8371]">{t.memory}</span>
              <span className="tabular-nums">
                {c.memRequestedGi} / {c.memAllocatableGi} Gi
              </span>
            </div>
            <Bar pct={mem} tone={tone(mem)} />
          </div>
          <div>
            <div className="mb-2 flex justify-between text-[14px]">
              <span className="text-[#6e8371]">{t.pods}</span>
              <span className="tabular-nums">
                {c.pods} / {c.podCapacity}
              </span>
            </div>
            <Bar pct={pods} tone={tone(pods)} />
          </div>
          <p className="border-t border-[#202e23] pt-3 text-[12px] text-[#536656]">
            {t.requests}
          </p>
        </div>
      );
    },
  },
  {
    id: "certs",
    title: t.certs,
    accent: ACCENT.amber,
    body: ({ status }) => {
      const list = status?.security?.certs?.list;
      const fallback = certDaysLeft(status?.cert?.notAfter);
      if (!list?.length) {
        if (fallback === null) return <Empty what={t.noCerts} note={t.notReported} />;
        return (
          <>
            <Big value={fallback} unit={t.daysLeft} tone={ACCENT.amber} />
            <p className="mt-4 text-[13px] text-[#6e8371]">
              {t.autoRenews}
            </p>
          </>
        );
      }
      const soonest = Math.min(...list.map((c) => c.daysLeft));
      return (
        <>
          <Big
            value={soonest}
            unit={t.firstExpiry}
            tone={soonest < 21 ? ACCENT.red : ACCENT.amber}
          />
          <div className="mt-5 space-y-[2px] border-t border-[#202e23] pt-4">
            {list.slice(0, 6).map((c) => (
              <Row
                key={c.name}
                k={c.name}
                v={`${c.daysLeft} d`}
                tone={c.daysLeft < 21 ? ACCENT.red : undefined}
              />
            ))}
          </div>
          <p className="mt-4 text-[12px] text-[#536656]">
            {t.rotated}
          </p>
        </>
      );
    },
  },
  {
    id: "feed",
    title: t.feed,
    accent: ACCENT.brand,
    body: ({ status, feed, stale }) => {
      const tone =
        feed === "snapshot" ? ACCENT.amber : stale ? ACCENT.amber : ACCENT.green;
      const label =
        feed === "loading"
          ? t.checking
          : feed === "snapshot"
            ? t.snapshot
            : stale
              ? t.stale
              : t.live;
      return (
        <>
          <div className="flex items-center gap-3">
            {dot(tone)}
            <Big value={label} tone={tone} />
          </div>
          <div className="mt-5 space-y-[2px] border-t border-[#202e23] pt-4">
            <Row k={t.generated} v={relative(status?.generatedAt, lang) ?? t.unknown} />
            <Row k={t.publisher} v={t.publisherValue} />
            <Row k={t.staleAfter} v="15 min" />
            <Row k={t.k8sAccess} v={t.none} tone={ACCENT.green} />
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-[#536656]">
            {feed === "snapshot"
              ? t.snapshotNote
              : stale
                ? t.staleNote
                : t.liveNote}
          </p>
        </>
      );
    },
  },
  ];
}

export const PANELS: PanelDef[] = panelsFor("en");
