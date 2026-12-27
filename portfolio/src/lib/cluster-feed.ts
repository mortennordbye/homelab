import type { NodeState } from "@/content/hardware";
import type { Lang } from "@/lib/i18n";

/**
 * What /api/v1/infra serves, and how the site reads it. Client-safe: the file
 * read is in cluster-status.ts. Only the fields the site uses are modelled.
 *
 * Every field is optional. The publisher is a CronJob, so a fresh cluster or a
 * failed query shows up as absence, not as an error, and a reader that cannot
 * say something true has to say nothing.
 *
 * Paths match the publisher's own grouping. Do not flatten them: a top-level
 * `apps` exists in the payload and is the KEDA sleeper rollup, not `gitops`.
 */
export type ClusterStatus = {
  generatedAt?: string;
  build?: string;
  deployedAt?: string;
  argocd?: { sync: string; health: string; syncedAt?: string };
  nodes?: { ready: number; total: number; list?: NodeState[] };
  versions?: { kubernetes?: string; talos?: string };
  cert?: { notAfter?: string };
  /** One entry per UTC day: healthy samples vs samples taken. */
  history?: { d: string; ok: number; total: number }[];
  /** "snapshot" when the API answers with the build-time fallback. */
  source?: string;

  gitops?: {
    syncs24h?: number;
    applications?: {
      total?: number;
      synced?: number;
      healthy?: number;
      list?: { name: string; sync: string; health: string }[];
    };
  };
  /** The apps KEDA may scale to zero, not `gitops.applications`. */
  apps?: { tiles?: { name: string; state: string }[] };
  resources?: {
    cpu: { used: number; allocatable: number };
    memory: { usedBytes: number; allocatableBytes: number };
    podsRunning: number;
  };
  observability?: { requests24h: number; errors5xx24h: number };
  storage?: { volumes: number; claimedGiB: number };
  security?: {
    certs?: {
      total?: number;
      nextExpiry?: string;
      list?: { name: string; daysLeft: number }[];
    };
  };
  capacity?: {
    cpuRequested: number;
    cpuAllocatable: number;
    memRequestedGi: number;
    memAllocatableGi: number;
    pods: number;
    podCapacity: number;
  };
};

export type FeedState = "loading" | "live" | "snapshot";

/** Without `init` the browser cache may answer; the endpoint sends a short max-age. */
export async function fetchClusterStatus(init?: RequestInit): Promise<ClusterStatus> {
  const r = await fetch("/api/v1/infra", init);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

/** The endpoint always answers 200 and flags the fallback, so ask the payload. */
export function feedState(data: ClusterStatus): FeedState {
  return data.source === "snapshot" || !data.generatedAt ? "snapshot" : "live";
}

/** Publisher runs every 5 min; three missed runs means the feed can't be trusted. */
const STALE_AFTER_MS = 15 * 60_000;

export function isStale(generatedAt: string | undefined): boolean {
  if (!generatedAt) return true;
  const age = Date.now() - new Date(generatedAt).getTime();
  return Number.isNaN(age) || age > STALE_AFTER_MS;
}

export function relative(iso: string | undefined, lang: Lang): string | null {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return null;
  const no = lang === "no";
  const min = Math.round(ms / 60_000);
  if (min < 1) return no ? "akkurat nå" : "just now";
  if (min < 60) return no ? `for ${min} min siden` : `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return no ? `for ${h} t siden` : `${h} h ago`;
  const d = Math.round(h / 24);
  return no ? `for ${d} døgn siden` : `${d} d ago`;
}

export function certDaysLeft(notAfter: string | undefined): number | null {
  if (!notAfter) return null;
  const days = Math.floor((new Date(notAfter).getTime() - Date.now()) / 86_400_000);
  return Number.isNaN(days) ? null : days;
}

/** 99.95% in English, 99,95 % in Norwegian. */
export function percent(value: number, digits: number, lang: Lang): string {
  const n = value.toFixed(digits);
  return lang === "no" ? `${n.replace(".", ",")}\u00a0%` : `${n}%`;
}

type UptimeDay = { d: string; pct: number | null };

/**
 * Last 30 UTC days from the publisher's per-day sample counts. Days with no
 * samples are gaps (null), never healthy.
 */
export function buildUptime(
  history: ClusterStatus["history"],
  lang: Lang,
): { days: UptimeDay[]; overall: string | null } | null {
  if (!history?.length) return null;
  const byDay = new Map(history.map((h) => [h.d, h]));
  const now = Date.now();
  const days: UptimeDay[] = [];
  let okSum = 0;
  let totalSum = 0;
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
    const entry = byDay.get(d);
    if (!entry || entry.total < 1) {
      days.push({ d, pct: null });
      continue;
    }
    days.push({ d, pct: Math.min(1, entry.ok / entry.total) });
    okSum += entry.ok;
    totalSum += entry.total;
  }
  const overall = totalSum ? percent((okSum / totalSum) * 100, 2, lang) : null;
  return { days, overall };
}
