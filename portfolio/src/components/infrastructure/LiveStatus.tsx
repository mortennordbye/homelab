"use client";

import { useEffect, useState } from "react";
import { statusSnapshot } from "@/content/infrastructure";
import {
  PHOS_DIM,
  PHOS_LIT,
  PHOS_BRIGHT,
  PHOS_AMBER,
  GLOW,
  GLOW_BRIGHT,
  BEZEL_STYLE,
  SCREEN_STYLE,
  SCANLINES_STYLE,
} from "@/lib/phosphor";
import {
  buildUptime,
  certDaysLeft,
  feedState,
  fetchClusterStatus,
  isStale,
  percent,
  relative,
  type ClusterStatus,
  type FeedState,
} from "@/lib/cluster-feed";
import type { Dict, Lang } from "@/lib/i18n";

const text: Dict<{
  checking: string;
  operational: string;
  degraded: string;
  updated: string;
  stale: string;
  lastUpdate: string;
  snapshot: string;
  build: string;
  deployed: string;
  nodes: string;
  ready: string;
  cert: string;
  days: string;
  renews: string;
  history: string;
  healthy: string;
  noData: string;
}> = {
  en: {
    checking: "genesis · checking the cluster…",
    operational: "all systems operational",
    degraded: "partially degraded",
    updated: "updated",
    stale: "live feed stale",
    lastUpdate: "last update",
    snapshot: "genesis · live feed unreachable · showing the build-time snapshot",
    build: "SERVING BUILD",
    deployed: "deployed",
    nodes: "NODES",
    ready: "ready",
    cert: "TLS CERT",
    days: "days",
    renews: "auto-renews",
    history: "last 30 days · observed in-cluster",
    healthy: "healthy",
    noData: "no data",
  },
  no: {
    checking: "genesis · sjekker clusteret…",
    operational: "alle systemer i drift",
    degraded: "redusert drift",
    updated: "oppdatert",
    stale: "statusdataene er gamle",
    lastUpdate: "sist oppdatert",
    snapshot: "genesis · får ikke hentet statusdata · viser øyeblikksbildet fra bygget",
    build: "AKTIVT BYGG",
    deployed: "rullet ut",
    nodes: "NODER",
    ready: "klare",
    cert: "TLS-SERTIFIKAT",
    days: "dager",
    renews: "fornyes automatisk",
    history: "siste 30 dager · målt i clusteret",
    healthy: "i orden",
    noData: "ingen data",
  },
};

const buildSha = (process.env.NEXT_PUBLIC_BUILD_SHA ?? "dev").slice(0, 7);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-0">
      <span className="shrink-0 sm:w-[130px]" style={{ color: PHOS_DIM }}>
        {label}
      </span>
      <span style={{ color: PHOS_LIT, textShadow: GLOW }}>{children}</span>
    </div>
  );
}

/**
 * The live readout as one instrument (docs/apps/portfolio/brand/decisions.md §12 / remnants 8B): every
 * live number the page shows is inside this glass, and nothing outside it on
 * the page carries green. The bezel is the palette's fixture.
 */
export function LiveStatus({ lang = "en" }: { lang?: Lang }) {
  const t = text[lang];
  const [feed, setFeed] = useState<FeedState>("loading");
  const [status, setStatus] = useState<ClusterStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Default caching rather than no-store. The endpoint answers with a short
    // max-age and the publisher only writes every five minutes, so forcing a
    // round trip bought nothing and cost the front page's copy of the same
    // payload — arriving here from the cabinet now paints from cache.
    fetchClusterStatus()
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setFeed(feedState(data));
      })
      .catch(() => {
        if (!cancelled) setFeed("snapshot");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const nodes = status?.nodes ?? statusSnapshot.nodes;
  const argocd = status?.argocd ?? statusSnapshot.argocd;
  const sha = status?.build ?? buildSha;
  const healthy =
    nodes.ready === nodes.total &&
    argocd.sync === "Synced" &&
    argocd.health === "Healthy";
  // A lit "operational" on old data is a lie: refuse it when the feed is stale.
  const stale = isStale(status?.generatedAt);
  const ok = healthy && !stale;
  const uptime = buildUptime(status?.history, lang);
  const updated = relative(status?.generatedAt, lang);
  const deployed = relative(status?.deployedAt, lang);
  const certDays = certDaysLeft(status?.cert?.notAfter);
  const versions = [
    status?.versions?.talos && `talos ${status.versions.talos}`,
    status?.versions?.kubernetes && `k8s ${status.versions.kubernetes}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="max-w-3xl rounded-lg p-3.5" style={BEZEL_STYLE}>
      <div
        className="relative overflow-hidden rounded font-mono text-[13px] leading-relaxed"
        style={SCREEN_STYLE}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
          style={SCANLINES_STYLE}
        />

        <div className="px-5 py-4 sm:px-6 sm:py-5">
          {/* Status line */}
          <div className="text-[12px]">
            {feed === "loading" && <span style={{ color: PHOS_DIM }}>{t.checking}</span>}
            {feed === "live" && !stale && (
              <span>
                <span style={{ color: PHOS_DIM }}>genesis · </span>
                <span
                  style={
                    ok
                      ? { color: PHOS_BRIGHT, textShadow: GLOW_BRIGHT }
                      : { color: PHOS_AMBER }
                  }
                >
                  {ok ? t.operational : t.degraded}
                </span>
                {updated && <span style={{ color: PHOS_DIM }}> · {t.updated} {updated}</span>}
              </span>
            )}
            {feed === "live" && stale && (
              <span>
                <span style={{ color: PHOS_DIM }}>genesis · </span>
                <span style={{ color: PHOS_AMBER }}>{t.stale}</span>
                {updated && <span style={{ color: PHOS_DIM }}> · {t.lastUpdate} {updated}</span>}
              </span>
            )}
            {feed === "snapshot" && (
              <span style={{ color: PHOS_DIM }}>
                {t.snapshot}
              </span>
            )}
          </div>

          {/* The readout */}
          <div className="mt-4 flex flex-col gap-1.5 text-[12.5px]">
            <Row label={t.build}>
              {sha}
              {deployed && <span style={{ color: PHOS_DIM }}> · {t.deployed} {deployed}</span>}
            </Row>
            <Row label="ARGOCD">
              {argocd.sync.toLowerCase()} · {argocd.health.toLowerCase()}
              <span style={{ color: PHOS_DIM }}> · auto-sync</span>
            </Row>
            <Row label={t.nodes}>
              {nodes.ready} / {nodes.total} {t.ready}
              {versions && <span style={{ color: PHOS_DIM }}> · {versions}</span>}
            </Row>
            <Row label={t.cert}>
              {certDays !== null ? `${certDays} ${t.days}` : "auto"}
              <span style={{ color: PHOS_DIM }}> · {t.renews} · Let&apos;s Encrypt</span>
            </Row>
          </div>

          {/* History, on the same glass */}
          {uptime && (
            <div className="mt-5">
              <div className="flex items-baseline justify-between text-[11px]">
                <span style={{ color: PHOS_DIM }}>{t.history}</span>
                {uptime.overall && (
                  <span style={{ color: PHOS_DIM }}>
                    <span style={{ color: PHOS_LIT, textShadow: GLOW }}>{uptime.overall}</span>{" "}
                    {t.healthy}
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex h-6 items-stretch justify-between gap-[2px]">
                {uptime.days.map((day) => (
                  <span
                    key={day.d}
                    title={`${day.d} · ${
                      day.pct === null ? t.noData : `${percent(day.pct * 100, 1, lang)} ${t.healthy}`
                    }`}
                    className="w-full max-w-[10px] flex-1"
                    style={
                      day.pct === null
                        ? { background: "#141c15" }
                        : day.pct >= 0.995
                          ? { background: PHOS_LIT, boxShadow: GLOW }
                          : { background: PHOS_AMBER }
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
