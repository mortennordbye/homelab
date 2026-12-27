import { createContext, useContext } from "react";
import { HOSTS, hostDevice } from "@/content/hardware";
import { relative, type ClusterStatus } from "@/lib/cluster-feed";
import type { Lang } from "@/lib/i18n";
import type { ProjectFeed } from "../feed";
import type { InfoCard, InfoRow } from "../Hud";
import { text, type ServerText } from "./text";

/** The machine that the visitor is inside. */
export const HOST = HOSTS.find((h) => h.host === "hyper3")!;
const DEVICE = hostDevice(HOST);
const [MODEL, SPEED] = HOST.cpu.split(" · ");
const [CORES, CLOCK] = SPEED.split(" @ ");
const [REAL, THREADS] = CORES.split("/").map((v) => parseInt(v, 10));
const DISK = DEVICE.facts.find(([k]) => k === "storage")![1];

export function specOf(lang: Lang) {
  return {
    machine: DEVICE.model,
    model: MODEL,
    cpu: `Intel Core ${MODEL}`,
    cores: text[lang].coresValue(REAL, THREADS),
    clock: lang === "no" ? CLOCK.replace(".", ",") : CLOCK,
    ram: HOST.ram,
    disk: DISK,
  };
}
export type Spec = ReturnType<typeof specOf>;

/** What everything inside the server reads. `status` is null when the cluster has not answered. */
export type ServerData = {
  lang: Lang;
  t: ServerText;
  spec: Spec;
  status: ClusterStatus | null;
  /** Recent enough for a green light. */
  fresh: boolean;
  projects: ProjectFeed;
};
export const ServerContext = createContext<ServerData | null>(null);
export const useServer = () => useContext(ServerContext)!;

export const cpuShare = (s: ClusterStatus | null) =>
  s?.resources ? s.resources.cpu.used / s.resources.cpu.allocatable : 0.1;
export const memoryShare = (s: ClusterStatus | null) =>
  s?.resources ? s.resources.memory.usedBytes / s.resources.memory.allocatableBytes : 0;

const GIB = 2 ** 30;

/** Live rows for each card. A field the feed leaves out leaves its row out. */
export const live = {
  genesis: ({ status: s, t }: ServerData): InfoRow[] => [
    ...(s?.nodes ? [{ k: t.nodesReady, v: t.of(`${s.nodes.ready}`, `${s.nodes.total}`) }] : []),
    ...(s?.resources
      ? [
          { k: t.pods, v: s.resources.podsRunning.toLocaleString(t.locale) },
          {
            k: t.cpuInUse,
            v: `${t.of(s.resources.cpu.used.toLocaleString(t.locale), s.resources.cpu.allocatable.toLocaleString(t.locale))} ${t.coreUnit}`,
          },
        ]
      : []),
    ...(s?.gitops?.syncs24h === undefined
      ? []
      : [{ k: "Git", v: t.syncCount(s.gitops.syncs24h.toLocaleString(t.locale)) }]),
    ...(s?.versions?.kubernetes ? [{ k: "Kubernetes", v: s.versions.kubernetes }] : []),
    ...(s?.versions?.talos ? [{ k: "Talos Linux", v: s.versions.talos }] : []),
  ],
  memory: ({ status: s, t }: ServerData): InfoRow[] =>
    s?.resources
      ? [
          {
            k: t.clusterMemory,
            v: `${t.of((s.resources.memory.usedBytes / GIB).toFixed(0), (s.resources.memory.allocatableBytes / GIB).toFixed(0))} GiB`,
          },
        ]
      : [],
  network: ({ status: s, t }: ServerData): InfoRow[] => {
    const o = s?.observability;
    if (!o) return [];
    return [
      { k: t.lastDay, v: t.requestCount(o.requests24h.toLocaleString(t.locale)) },
      { k: t.errors, v: t.errorCount(o.errors5xx24h, o.errors5xx24h.toLocaleString(t.locale)) },
    ];
  },
  disk: ({ status: s, t }: ServerData): InfoRow[] =>
    s?.storage
      ? [
          { k: t.volumes, v: t.volumeCount(s.storage.volumes.toLocaleString(t.locale)) },
          {
            k: t.claimed,
            v: `${(s.storage.claimedGiB / 1024).toLocaleString(t.locale, { maximumFractionDigits: 1 })} TiB`,
          },
        ]
      : [],
  app: ({ status: s, t }: ServerData, name: string): InfoRow[] => {
    const state = s?.apps?.tiles?.find((a) => a.name === name)?.state;
    return [{ k: t.appState, v: (state && t.states[state]) ?? t.unknown }];
  },
};

/** A card about one part of the machine: what is printed on it, then what is measured. */
export function partCard(
  d: ServerData,
  {
    kicker = d.t.hardware,
    title,
    body,
    fixed = [],
    rows,
  }: { kicker?: string; title: string; body: string; fixed?: InfoRow[]; rows: InfoRow[] },
): InfoCard {
  const when = relative(d.status?.generatedAt, d.lang);
  return {
    kicker,
    title,
    rows: [...fixed, ...rows],
    body,
    note: rows.length && when ? d.t.readAt(when) : d.t.noAnswer,
  };
}
