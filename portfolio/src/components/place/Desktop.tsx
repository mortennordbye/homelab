"use client";

import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { RoundedBox } from "@/components/scene/RoundedBox";
import {
  Award,
  BookOpen,
  Bomb,
  Briefcase,
  Flag,
  FolderGit2,
  Grid3x3,
  Lamp,
  Lock,
  Plus,
  Tv,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { site } from "@/content/site";
import { localePath, type Dict } from "@/lib/i18n";
import type { SourceExcerpt } from "@/lib/source-excerpt";
import { Interactive } from "./interaction";
import { RoomLangContext, useRoomLang } from "./lang";
import type { PanelProps } from "./Panels";
import type { BlogPost } from "./PrintedPosts";
import type { LightKey, Lights } from "./light/scenes";
import { distanceFactor } from "./Screen";
import type { ShelfData } from "./shelf";
import { TerminalApp, useShell } from "./Terminal";
import {
  APPS,
  BackForward,
  Bar,
  Dock,
  FileIcon,
  LIGHTS_W,
  MENU,
  MenuBar,
  SCREENS,
  UI,
  Wallpaper,
  Window,
  widthOn,
  type AppId,
  type Drag,
  type ScreenId,
  type Win,
} from "./MacShell";
import { SnakeChannel } from "./TvChannels";
import { certDaysLeft, relative } from "@/lib/cluster-feed";
import { useRepos } from "./feed";

/**
 * The two desk monitors as one small Mac: its apps, inside the frame that
 * MacShell draws. A window can be dragged from one screen to the other. E zooms
 * onto a screen (`ScreenFocus` in PlaceScene) and frees the
 * cursor; from across the room it is simply a screen with windows on it.
 *
 * Its apps do things or link out; they never carry a second copy of what the
 * site's own pages say. Files opens the real case-study, blog and repository
 * pages in a new tab; the browser's ArgoCD and Grafana are mock interfaces over
 * the same live feed the television reads, and say so.
 *
 * All state lives in DeskComputer, outside the Html: drei's Html renders its
 * children in a root of its own, and state kept down there does not survive.
 */

/* The Argo CD page keeps Argo's own labels: they are the product's, and Synced
   and Healthy are live values. */
const text: Dict<{
  apps: Record<AppId, string>;
  locale: string;
  controls: string;
  stepBack: string;
  /** At the terminal, where E is a letter. */
  stepBackEsc: string;
  leave: string;
  close: (title: string) => string;
  hide: string;
  large: string;
  nav: [string, string];
  newTab: string;
  places: Record<Place, string>;
  loading: string;
  noFeed: string;
  noRepos: string;
  viewCert: string;
  mock: string;
  stale: string;
  live: string;
  updated: string;
  crumbs: string;
  range: string;
  nodesReady: string;
  appsSynced: string;
  cpu: string;
  memory: string;
  availability: string;
  noData: string;
  certs: string;
  siteCert: (days: number) => string;
  lights: string;
  lamps: Record<LightKey, string>;
  tv: string;
  nextChannel: string;
  boom: string;
  cleared: string;
  flagHint: string;
  newGame: string;
  play: string;
  snakeHint: string;
  noSource: string;
  label: string;
  verb: string;
  detail: Record<ScreenId, string>;
}> = {
  en: {
    apps: { files: "Files", web: "Web", room: "My place", mines: "Mines", snake: "Snake", editor: "Text Editor", terminal: "Terminal" },
    locale: "en-GB",
    controls: "lights and television",
    stepBack: "E to step back",
    stepBackEsc: "Esc to step back",
    leave: "leave the computer",
    close: (title) => `close ${title}`,
    hide: "put the window in the dock",
    large: "change the size of the window",
    nav: ["back", "forward"],
    newTab: "open nordbye.it in a new tab",
    places: { work: "Case studies", certs: "Certificates", blog: "Blog", repos: "Repositories" },
    loading: "Loading…",
    noFeed: "The blog feed could not be read.",
    noRepos: "Repositories unavailable.",
    viewCert: "View certificate ›",
    mock: "Mock interface over the live status feed",
    stale: "stale",
    live: "live",
    updated: "updated",
    crumbs: "Home › Dashboards › ",
    range: "Last 30 days",
    nodesReady: "Nodes ready",
    appsSynced: "Apps synced",
    cpu: "CPU requested",
    memory: "Memory requested",
    availability: "Availability per day",
    noData: "No data",
    certs: "Certificates",
    siteCert: (days) => `site certificate: ${days} d left`,
    lights: "Lights",
    lamps: { lantern: "Lantern", desk: "Desk lamp", stove: "Wood stove" },
    tv: "Television",
    nextChannel: "Next channel",
    boom: "Boom.",
    cleared: "Cleared!",
    flagHint: "Right-click to flag",
    newGame: "New",
    play: "Play",
    snakeHint: "arrows or WASD steer · Esc ends the game",
    noSource: "Source unavailable.",
    label: "the computer",
    verb: "use",
    detail: { wide: "a Mac on the homelab", tall: "the second screen of the Mac" },
  },
  no: {
    apps: { files: "Filer", web: "Nett", room: "Hjemme", mines: "Minesveiper", snake: "Snake", editor: "Tekstredigering", terminal: "Terminal" },
    locale: "nb-NO",
    controls: "lys og TV",
    stepBack: "E for å gå tilbake",
    stepBackEsc: "Esc for å gå tilbake",
    leave: "gå fra datamaskinen",
    close: (title) => `lukk ${title}`,
    hide: "legg vinduet i docken",
    large: "endre størrelsen på vinduet",
    nav: ["tilbake", "frem"],
    newTab: "åpne nordbye.it i en ny fane",
    places: { work: "Prosjekter", certs: "Sertifikater", blog: "Blogg", repos: "Repoer" },
    loading: "Laster…",
    noFeed: "Klarte ikke å hente innleggene.",
    noRepos: "Repoene er ikke tilgjengelige.",
    viewCert: "Vis sertifikatet ›",
    mock: "Etterligning med live status fra clusteret",
    stale: "utdatert",
    live: "live",
    updated: "oppdatert",
    crumbs: "Hjem › Dashbord › ",
    range: "Siste 30 dager",
    nodesReady: "Noder klare",
    appsSynced: "Apper synkronisert",
    cpu: "Reservert CPU",
    memory: "Reservert minne",
    availability: "Tilgjengelighet per dag",
    noData: "Ingen data",
    certs: "Sertifikater",
    siteCert: (days) => `${days} d igjen på sertifikatet til nettstedet`,
    lights: "Lys",
    lamps: { lantern: "Lykt", desk: "Skrivebordslampe", stove: "Vedovn" },
    tv: "TV",
    nextChannel: "Neste kanal",
    boom: "Bom.",
    cleared: "Ryddet!",
    flagHint: "Høyreklikk for å sette flagg",
    newGame: "Nytt",
    play: "Spill",
    snakeHint: "styr med piltastene eller WASD · Esc avslutter spillet",
    noSource: "Kildekoden er ikke tilgjengelig.",
    label: "datamaskinen",
    verb: "bruke",
    detail: { wide: "en Mac i homelaben", tall: "den andre skjermen til Macen" },
  },
};

export type RoomControls = {
  lights: Lights;
  onToggleLight: (k: LightKey) => void;
  channel: string;
  onNextChannel: () => void;
};

/** Pages visited in a window, for its two arrows. */
type Trail<T> = { list: T[]; at: number };
function useTrail<T>(first: T) {
  const [trail, setTrail] = useState<Trail<T>>({ list: [first], at: 0 });
  const go = useCallback((to: T) => setTrail((h) => ({ list: [...h.list.slice(0, h.at + 1), to], at: h.at + 1 })), []);
  const step = (by: number) =>
    trail.list[trail.at + by] === undefined ? undefined : () => setTrail((h) => ({ ...h, at: h.at + by }));
  return { now: trail.list[trail.at], go, back: step(-1), forward: step(1) };
}
type Steps = { back?: () => void; forward?: () => void };

/* ----------------------------------------------------------------- apps -- */

const open = (url: string) => window.open(url, "_blank", "noopener");

type Place = "work" | "certs" | "blog" | "repos";
/** What Files shows: a folder, or one certificate out of it. */
type Folder = { place: Place; cert: number | null };

function FilesApp({
  shelf,
  at,
  onGo,
  steps,
  posts,
}: {
  shelf: ShelfData;
  at: Folder;
  onGo: (to: Folder) => void;
  steps: Steps;
  posts: BlogPost[] | null;
}) {
  const repos = useRepos();
  const lang = useRoomLang();
  const t = text[lang];
  const PLACES: [Place, LucideIcon][] = [
    ["work", Briefcase],
    ["certs", Award],
    ["blog", BookOpen],
    ["repos", FolderGit2],
  ];
  const { place } = at;
  const cert = at.cert !== null ? shelf.certs[at.cert] : null;
  const note = (msg: string) => <p className="col-span-full px-2 text-left" style={{ color: UI.dim, fontSize: 13 }}>{msg}</p>;
  const file = (key: string, kind: "folder" | "page" | "seal", title: string, sub: string, onClick: () => void) => (
    <button key={key} type="button" onClick={onClick} title={`${title} · ${sub}`} className="flex flex-col items-center rounded-lg px-1 py-2 hover:bg-white/10">
      <FileIcon kind={kind} />
      <span className="mt-1.5 line-clamp-2 w-full break-words" style={{ fontSize: 12.5, lineHeight: 1.3 }}>{title}</span>
      <span className="mt-0.5 w-full truncate" style={{ fontSize: 11, color: UI.dim }}>{sub}</span>
    </button>
  );
  return (
    <div className="flex h-full">
      <div className="flex w-[184px] shrink-0 flex-col" style={{ background: "#302e3e", fontSize: 13.5 }}>
        <Bar style={{ height: 52 }} />
        <div className="px-4 pb-1" style={{ color: UI.dim, fontSize: 12, fontWeight: 600 }}>nordbye.it</div>
        {PLACES.map(([id, I]) => (
          <button
            key={id}
            type="button"
            onClick={() => onGo({ place: id, cert: null })}
            className="mx-2.5 flex items-center gap-2 rounded-[7px] px-2 py-1.5 text-left"
            style={{ background: place === id ? UI.pick : "transparent" }}
          >
            <I size={16} color={UI.accent} />
            {t.places[id]}
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Bar className="gap-3 px-3" style={{ height: 52 }}>
          <BackForward {...steps} labels={t.nav} />
          <b style={{ fontSize: 15 }}>{t.places[place]}</b>
        </Bar>
        {cert ? (
          <div className="px-6 py-3">
            <FileIcon kind="seal" />
            <h3 className="mt-3" style={{ fontSize: 18, fontWeight: 700 }}>{cert.title}</h3>
            <p style={{ color: UI.dim, fontSize: 14 }}>{cert.issuer} · {cert.date}</p>
            {cert.url && (
              <button type="button" onClick={() => open(cert.url!)} className="mt-3 rounded-[7px] px-3 py-1" style={{ background: "#4a4a4e", fontSize: 13 }}>
                {t.viewCert}
              </button>
            )}
          </div>
        ) : (
          <div key={place} className="grid min-h-0 flex-1 auto-rows-min grid-cols-4 gap-x-2 gap-y-3 overflow-y-auto px-4 pb-4 text-center">
            {place === "work" &&
              shelf.books.map((b) => file(b.slug, "folder", b.title, `${b.client} · ${b.period}`, () => open(localePath(lang, `/work/${b.slug}/`))))}
            {place === "certs" &&
              shelf.certs.map((c, i) => file(c.title, "seal", c.title, `${c.issuer} · ${c.date}`, () => onGo({ place, cert: i })))}
            {place === "blog" &&
              (posts === null
                ? note(t.loading)
                : posts.length === 0
                  ? note(t.noFeed)
                  : posts.map((p) => file(p.url, "page", p.title, p.publishedAt?.slice(0, 10) ?? "nordbye.it/blog", () => open(p.url))))}
            {place === "repos" &&
              (repos.length
                ? repos.map((r) => file(r.url, "folder", r.name, r.description ?? `github.com/${site.github}`, () => open(r.url)))
                : note(t.noRepos))}
          </div>
        )}
      </div>
    </div>
  );
}

// U+FE0E asks for the text glyph: without it iOS draws these two as emoji.
const UP_RIGHT = "↗\uFE0E";
const HEART = "♥\uFE0E";

type Page = "argocd" | "grafana";

function WebApp({ page, onPage, steps, data }: { page: Page; onPage: (p: Page) => void; steps: Steps; data: PanelProps }) {
  const lang = useRoomLang();
  const t = text[lang];
  const show = (p: Page) => () => p !== page && onPage(p);
  const marks: [string, () => void, Page?][] = [
    ["Argo CD", show("argocd"), "argocd"],
    ["Grafana", show("grafana"), "grafana"],
    [`nordbye.it ${UP_RIGHT}`, () => open(localePath(lang, "/"))],
    [`GitHub ${UP_RIGHT}`, () => open(`https://github.com/${site.github}`)],
  ];
  return (
    <div className="flex h-full flex-col">
      <Bar className="gap-3 pr-3" style={{ height: 50, background: UI.bar, paddingLeft: LIGHTS_W }}>
        <BackForward {...steps} labels={t.nav} />
        <span className="mx-auto flex h-[31px] min-w-0 max-w-[460px] flex-1 items-center justify-center gap-2 rounded-[10px]" style={{ background: "#1c1c1f", fontSize: 13.5 }}>
          <Lock size={11} color={UI.dim} />
          {page === "argocd" ? "argocd.genesis.lan" : "grafana.genesis.lan"}
        </span>
        <button type="button" onClick={() => open(localePath(lang, "/"))} aria-label={t.newTab} title={t.newTab} className="grid size-7 place-content-center rounded-md hover:bg-white/10">
          <Plus size={18} />
        </button>
      </Bar>
      <div className="flex shrink-0 justify-center gap-1.5 pb-1.5" style={{ background: UI.bar, borderBottom: "1px solid #111" }}>
        {marks.map(([label, go, id]) => (
          <button key={label} type="button" onClick={go} className="rounded-[7px] px-2.5 py-0.5 hover:bg-white/10" style={{ fontSize: 12, background: id === page ? UI.pick : undefined }}>
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">{page === "argocd" ? <ArgoPage data={data} /> : <GrafanaPage data={data} />}</div>
      <div className="shrink-0 truncate px-3 py-1" style={{ background: UI.bar, color: UI.dim, fontSize: 11 }}>
        {t.mock} · {data.stale ? t.stale : t.live}
        {data.status?.generatedAt ? ` · ${t.updated} ${relative(data.status.generatedAt, lang)}` : ""}
      </div>
    </div>
  );
}

const ARGO_OK = "#18be94";
const ARGO_WARN = "#f4c030";

function ArgoPage({ data }: { data: PanelProps }) {
  const list = data.status?.gitops?.applications?.list ?? [];
  const apps = list.length ? list : [{ name: "root", sync: data.argocd.sync, health: data.argocd.health }];
  const synced = apps.filter((a) => a.sync === "Synced").length;
  const healthy = apps.filter((a) => a.health === "Healthy").length;
  return (
    <div className="flex h-full" style={{ background: "#dee6eb", color: "#363c4a" }}>
      <div className="flex w-14 shrink-0 flex-col items-center gap-4 pt-3" style={{ background: "#0f2733" }}>
        <span className="grid size-9 place-content-center rounded-full" style={{ background: "#fff", color: "#ef7b4d", fontWeight: 800 }}>
          ⚓
        </span>
        <Grid3x3 size={18} color="#8fa4b1" />
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <span style={{ fontSize: 18, fontWeight: 600 }}>Applications</span>
          <span className="flex gap-2" style={{ fontSize: 12 }}>
            <span className="rounded px-2 py-0.5" style={{ background: "#fff" }}>
              <span style={{ color: ARGO_OK }}>{HEART}</span> Healthy {healthy}
            </span>
            <span className="rounded px-2 py-0.5" style={{ background: "#fff" }}>
              <span style={{ color: ARGO_OK }}>✓</span> Synced {synced}
            </span>
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {apps.map((a) => {
            const ok = a.sync === "Synced" && a.health === "Healthy";
            return (
              <div key={a.name} className="rounded bg-white p-3 shadow-sm" style={{ borderLeft: `4px solid ${ok ? ARGO_OK : ARGO_WARN}` }}>
                <div className="truncate" style={{ fontSize: 14, fontWeight: 600 }}>{a.name}</div>
                <div className="mt-1" style={{ fontSize: 11, color: "#6d7f8b" }}>Project: default</div>
                <div className="mt-2 flex gap-3" style={{ fontSize: 12 }}>
                  <span style={{ color: a.health === "Healthy" ? ARGO_OK : ARGO_WARN }}>{HEART} {a.health}</span>
                  <span style={{ color: a.sync === "Synced" ? ARGO_OK : ARGO_WARN }}>✓ {a.sync}</span>
                </div>
                <div className="mt-1 truncate" style={{ fontSize: 11, color: "#6d7f8b" }}>k8s/talos/apps/{a.name}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Gauge({ label, value }: { label: string; value: number | null }) {
  const v = value === null ? 0 : Math.max(0, Math.min(1, value));
  const r = 52;
  const len = Math.PI * r;
  const tone = v > 0.85 ? "#f2495c" : v > 0.7 ? "#ff9830" : "#73bf69";
  return (
    <GPanel title={label}>
      <svg viewBox="0 0 140 84" className="w-full">
        <path d="M18 76 A52 52 0 0 1 122 76" fill="none" stroke="#2c3235" strokeWidth="12" />
        <path d="M18 76 A52 52 0 0 1 122 76" fill="none" stroke={tone} strokeWidth="12" strokeDasharray={`${len * v} ${len}`} />
        <text x="70" y="72" textAnchor="middle" fill="#ccccdc" fontSize="22" fontWeight="600">
          {value === null ? "–" : `${Math.round(v * 100)}%`}
        </text>
      </svg>
    </GPanel>
  );
}

function GPanel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-sm p-2 ${className}`} style={{ background: "#181b1f", border: "1px solid #2c3235" }}>
      <div style={{ fontSize: 12, color: "#ccccdc", fontWeight: 600 }}>{title}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Stat({ title, value, ok }: { title: string; value: string; ok: boolean }) {
  return (
    <GPanel title={title}>
      <div style={{ fontSize: 34, fontWeight: 600, color: ok ? "#73bf69" : "#ff9830", lineHeight: 1.3 }}>{value}</div>
    </GPanel>
  );
}

function GrafanaPage({ data }: { data: PanelProps }) {
  const cap = data.status?.capacity;
  const hist = data.status?.history ?? [];
  const certs = data.status?.security?.certs?.list ?? [];
  const apps = data.status?.gitops?.applications;
  const days = certDaysLeft(data.status?.cert?.notAfter);
  const t = text[useRoomLang()];
  return (
    <div className="h-full overflow-y-auto p-3" style={{ background: "#111217", color: "#ccccdc" }}>
      <div className="mb-2 flex items-center justify-between" style={{ fontSize: 13 }}>
        <span>{t.crumbs}<b>Genesis</b></span>
        <span className="rounded px-2 py-0.5" style={{ background: "#181b1f", border: "1px solid #2c3235" }}>{t.range}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <Stat title={t.nodesReady} value={`${data.nodes.ready}/${data.nodes.total}`} ok={data.nodes.ready === data.nodes.total} />
        <Stat
          title={t.appsSynced}
          value={apps?.total ? `${apps.synced ?? 0}/${apps.total}` : data.argocd.sync}
          ok={apps?.total ? apps.synced === apps.total : data.argocd.sync === "Synced"}
        />
        <Gauge label={t.cpu} value={cap ? cap.cpuRequested / cap.cpuAllocatable : null} />
        <Gauge label={t.memory} value={cap ? cap.memRequestedGi / cap.memAllocatableGi : null} />
      </div>
      <GPanel title={t.availability} className="mt-2">
        {hist.length ? (
          <div className="flex h-24 items-end gap-[3px]">
            {hist.map((h) => {
              const r = h.total ? h.ok / h.total : 0;
              return (
                <div
                  key={h.d}
                  title={h.d}
                  className="flex-1"
                  style={{ height: `${Math.max(6, r * 100)}%`, background: r >= 0.999 ? "#73bf69" : r > 0.95 ? "#ff9830" : "#f2495c" }}
                />
              );
            })}
          </div>
        ) : (
          <div className="grid h-24 place-content-center" style={{ color: "#6e7079", fontSize: 13 }}>{t.noData}</div>
        )}
      </GPanel>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat title="Pods" value={cap ? `${cap.pods}/${cap.podCapacity}` : "–"} ok />
        <GPanel title={t.certs}>
          {certs.length ? (
            certs.slice(0, 4).map((c) => (
              <div key={c.name} className="flex justify-between" style={{ fontSize: 12 }}>
                <span className="truncate">{c.name}</span>
                <span style={{ color: c.daysLeft > 21 ? "#73bf69" : "#ff9830" }}>{c.daysLeft} d</span>
              </div>
            ))
          ) : (
            <div style={{ fontSize: 12 }}>{days === null ? t.noData : t.siteCert(days)}</div>
          )}
        </GPanel>
      </div>
    </div>
  );
}

/* At module level: declared inside RoomApp it would be a new component every
   render, and the re-render a click's pointerdown causes would swap the button
   out from under the click. */
function Switch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
      style={{ background: on ? UI.on : "#555" }}
    >
      <span className="absolute top-0.5 size-5 rounded-full bg-white transition-[left]" style={{ left: on ? 22 : 2 }} />
    </button>
  );
}

function RoomApp({ room }: { room: RoomControls }) {
  const t = text[useRoomLang()];
  const LAMPS: [LightKey, string][] = [
    ["lantern", t.lamps.lantern],
    ["desk", t.lamps.desk],
    ["stove", t.lamps.stove],
  ];
  return (
    <div className="h-full overflow-y-auto px-4 pb-4 pt-1">
      <div style={{ fontSize: 13, color: UI.dim, fontWeight: 600 }}>{t.lights}</div>
      <div className="mt-2 overflow-hidden rounded-[11px]" style={{ background: UI.box }}>
        {LAMPS.map(([k, label], i) => (
          <div key={k} className="flex items-center gap-3 px-4 py-3" style={{ borderTop: i ? `1px solid ${UI.line}` : "none" }}>
            <Lamp size={18} />
            <span className="flex-1" style={{ fontSize: 14 }}>{label}</span>
            <Switch on={room.lights[k]} onClick={() => room.onToggleLight(k)} />
          </div>
        ))}
      </div>
      <div className="mt-5" style={{ fontSize: 13, color: UI.dim, fontWeight: 600 }}>{t.tv}</div>
      <div className="mt-2 flex items-center gap-3 rounded-[11px] px-4 py-3" style={{ background: UI.box }}>
        <Tv size={18} />
        <span className="flex-1" style={{ fontSize: 14 }}>{room.channel}</span>
        <button type="button" onClick={room.onNextChannel} className="rounded-md px-3 py-1" style={{ background: "#4a4a4e", fontSize: 13 }}>
          {t.nextChannel}
        </button>
      </div>
    </div>
  );
}

/* Mines: 9x9 with 10 mines, laid on the first reveal so it can never lose. */
const MW = 9;
const MINES = 10;
type Cell = { mine: boolean; open: boolean; flag: boolean; n: number };
type MinesState = { cells: Cell[] | null; flags: Set<number>; opened: Set<number>; state: "play" | "won" | "lost" };
const NEW_MINES: MinesState = { cells: null, flags: new Set(), opened: new Set(), state: "play" };

const around = (i: number) => {
  const x = i % MW;
  const y = Math.floor(i / MW);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < MW && ny < MW) out.push(ny * MW + nx);
    }
  return out;
};

function layMines(safe: number): Cell[] {
  const keep = new Set([safe, ...around(safe)]);
  const mines = new Set<number>();
  while (mines.size < MINES) {
    const i = Math.floor(Math.random() * MW * MW);
    if (!keep.has(i)) mines.add(i);
  }
  return Array.from({ length: MW * MW }, (_, i) => ({
    mine: mines.has(i),
    open: false,
    flag: false,
    n: around(i).filter((j) => mines.has(j)).length,
  }));
}

function revealMines(s: MinesState, i: number): MinesState {
  if (s.state !== "play" || s.flags.has(i) || s.opened.has(i)) return s;
  const cells = s.cells ?? layMines(i);
  if (cells[i].mine) return { ...s, cells, opened: new Set([...s.opened, i]), state: "lost" };
  const opened = new Set(s.opened);
  const stack = [i];
  while (stack.length) {
    const j = stack.pop()!;
    if (opened.has(j) || s.flags.has(j)) continue;
    opened.add(j);
    if (cells[j].n === 0) stack.push(...around(j));
  }
  const won = opened.size === MW * MW - MINES;
  return { ...s, cells, opened, state: won ? "won" : "play" };
}

function flagMines(s: MinesState, i: number): MinesState {
  if (s.state !== "play" || s.opened.has(i)) return s;
  const flags = new Set(s.flags);
  if (flags.has(i)) flags.delete(i);
  else flags.add(i);
  return { ...s, flags };
}

const NUM = ["", "#3584e4", "#2ec27e", "#e01b24", "#813d9c", "#c64600", "#1c71d8", "#000", "#5e5c64"];

function MinesApp({ s, onReveal, onFlag, onReset }: { s: MinesState; onReveal: (i: number) => void; onFlag: (i: number) => void; onReset: () => void }) {
  const t = text[useRoomLang()];
  return (
    <div className="flex h-full flex-col items-center gap-3 p-4" style={{ background: UI.view }}>
      <div className="flex w-full items-center justify-between" style={{ fontSize: 14 }}>
        <span>
          <Flag size={14} className="mr-1 inline" /> {MINES - s.flags.size}
        </span>
        <span style={{ color: s.state === "lost" ? "#ff7b63" : s.state === "won" ? "#8ff0a4" : UI.dim }}>
          {s.state === "lost" ? t.boom : s.state === "won" ? t.cleared : t.flagHint}
        </span>
        <button type="button" onClick={onReset} className="rounded-md px-2 py-0.5" style={{ background: "#4a4a4e", fontSize: 12 }}>
          {t.newGame}
        </button>
      </div>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${MW}, 32px)` }}>
        {Array.from({ length: MW * MW }, (_, i) => {
          const c = s.cells?.[i];
          const opened = s.opened.has(i) || (s.state === "lost" && c?.mine);
          return (
            <button
              key={i}
              type="button"
              onClick={() => onReveal(i)}
              onContextMenu={(e) => {
                e.preventDefault();
                onFlag(i);
              }}
              className="grid size-8 place-content-center rounded-[4px]"
              style={{ background: opened ? "#2e2e2e" : "#4a4a4a", fontSize: 15, fontWeight: 800, color: c ? NUM[c.n] : undefined }}
            >
              {opened ? (c?.mine ? <Bomb size={16} color="#ff7b63" /> : c && c.n > 0 ? c.n : "") : s.flags.has(i) ? <Flag size={14} color="#ff7b63" /> : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SnakeApp({ playing, onPlay, onExit }: { playing: boolean; onPlay: () => void; onExit: () => void }) {
  const t = text[useRoomLang()];
  if (playing) return <SnakeChannel area={{ w: 558, h: 398 }} playing onExit={onExit} />;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4" style={{ background: "#07100a" }}>
      <div style={{ fontSize: 44, letterSpacing: "0.3em", color: "#65a16e" }} className="font-mono">
        SNAKE
      </div>
      <button type="button" onClick={onPlay} className="rounded-md px-4 py-1.5" style={{ background: "#2ec27e", color: "#000", fontWeight: 700 }}>
        {t.play}
      </button>
      <div className="font-mono" style={{ color: "#8a9a8d", fontSize: 13 }}>
        {t.snakeHint}
      </div>
    </div>
  );
}

/* YAML colouring for the editor: comments, keys, scalars and numbers. */
const KEY_LINE = /^(\s*-?\s*)([A-Za-z0-9_./-]+)(:)(.*)$/;
const TONE = { comment: "#8a9a8d", key: "#62a0ea", value: "#8ff0a4", number: "#f8e45c", plain: "#deddda", punct: "#77767b" };

function YamlLine({ text }: { text: string }) {
  if (text.trimStart().startsWith("#")) return <span style={{ color: TONE.comment }}>{text}</span>;
  const m = text.match(KEY_LINE);
  if (!m) return <span style={{ color: TONE.plain }}>{text}</span>;
  const [, indent, key, colon, rest] = m;
  const hash = rest.indexOf(" #");
  const value = hash === -1 ? rest : rest.slice(0, hash);
  const t = value.trim();
  return (
    <>
      <span>{indent}</span>
      <span style={{ color: TONE.key }}>{key}</span>
      <span style={{ color: TONE.punct }}>{colon}</span>
      <span style={{ color: /^-?\d+(\.\d+)?[a-zA-Z%]*$/.test(t) ? TONE.number : TONE.value }}>{value}</span>
      {hash !== -1 && <span style={{ color: TONE.comment }}>{rest.slice(hash)}</span>}
    </>
  );
}

function EditorApp({ source }: { source: SourceExcerpt }) {
  const t = text[useRoomLang()];
  return (
    <div className="h-full overflow-auto py-2 font-mono" style={{ background: UI.view, fontSize: 13, lineHeight: "19px", whiteSpace: "pre" }}>
      {source.lines.length === 0 ? (
        <p className="px-4" style={{ color: UI.dim }}>{t.noSource}</p>
      ) : (
        source.lines.map((l, i) => (
          <div key={i} className="flex">
            <span className="w-10 shrink-0 pr-3 text-right" style={{ color: "#5e5c64" }}>{i + 1}</span>
            <YamlLine text={l} />
          </div>
        ))
      )}
    </div>
  );
}

/* -------------------------------------------------------------- monitor -- */

type Placement = { position: [number, number, number]; rotation: [number, number, number]; width: number };
type Point = { x: number; y: number };
const BOTH: ScreenId[] = ["wide", "tall"];
const other = (s: ScreenId): ScreenId => (s === "wide" ? "tall" : "wide");
const heightOf = (s: ScreenId, width: number) => width * (SCREENS[s].h / SCREENS[s].w);
/** The visible window on top, of one screen or of both. */
const topOf = (wins: Win[], screen: ScreenId) =>
  wins.filter((w) => w.screen === screen && !w.hidden).reduce<Win | null>((m, w) => (m && m.z > w.z ? m : w), null);

/** Finds the spot on a screen under a point of the browser window. The spot may
 *  be past the screen's edge: the plane goes on. */
function useSpot(places: Record<ScreenId, Placement>) {
  const get = useThree((s) => s.get);
  return useCallback(
    (screen: ScreenId, cx: number, cy: number): Point | null => {
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      const { position, rotation, width } = places[screen];
      const face = new THREE.Matrix4().compose(
        new THREE.Vector3(...position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
        new THREE.Vector3(1, 1, 1),
      );
      camera.updateMatrixWorld();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), camera);
      const back = face.clone().invert();
      const from = ray.ray.origin.clone().applyMatrix4(back);
      const dir = ray.ray.direction.clone().transformDirection(back);
      const far = -from.z / dir.z;
      if (!(far > 0)) return null;
      const { w, h } = SCREENS[screen];
      return {
        x: ((from.x + dir.x * far) / width + 0.5) * w,
        y: (0.5 - (from.y + dir.y * far) / heightOf(screen, width)) * h,
      };
    },
    [get, places],
  );
}

/** A window in the hand: where it is on each screen, and the screen it would land on. */
type Held = { id: AppId; at: Record<ScreenId, Point>; over: ScreenId };
/** This close to the side of the browser window counts as the other screen, for a view too narrow to show it. */
const SIDE = 12;

export function DeskComputer({
  places,
  powered,
  active,
  onActivate,
  onExit,
  onCrash,
  data,
  source,
  shelf,
  room,
}: {
  /** Must be a constant: the drag reads it on every move. */
  places: Record<ScreenId, Placement>;
  powered: boolean;
  /** The screen someone is at, with the cursor free. Both take clicks then. */
  active: ScreenId | null;
  /** Go to a screen, from the room or from the other screen. */
  onActivate: (screen: ScreenId) => void;
  onExit: () => void;
  onCrash: () => void;
  data: PanelProps;
  source: SourceExcerpt;
  shelf: ShelfData;
  room: RoomControls;
}) {
  const lang = useRoomLang();
  const t = text[lang];
  const spot = useSpot(places);

  // A browser on Grafana, so the wide screen reads as a desktop from across the room.
  const [wins, setWins] = useState<Win[]>([
    { id: "web", screen: "wide", x: 190, y: 64, z: 1 },
    { id: "terminal", screen: "tall", x: 22, y: 52, z: 2 },
  ]);
  const [held, setHeld] = useState<Held | null>(null);
  const web = useTrail<Page>("grafana");
  const files = useTrail<Folder>({ place: "work", cert: null });
  const { place } = files.now;
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [mines, setMines] = useState<MinesState>(NEW_MINES);
  const [snake, setSnake] = useState(false);
  const shell = useShell(shelf, data, onExit, onCrash);

  const front = active && topOf(wins, active);
  const raise = useCallback((id: AppId, change: Partial<Win> = {}) => {
    setWins((ws) => {
      const z = ws.reduce((m, w) => Math.max(m, w.z), 0) + 1;
      return ws.map((w) => (w.id === id ? { ...w, ...change, z } : w));
    });
  }, []);
  const launch = (id: AppId) => {
    const there = wins.find((w) => w.id === id);
    if (there) {
      raise(id, { hidden: false });
      onActivate(there.screen);
      return;
    }
    const screen = id === "terminal" ? "tall" : (active ?? "wide");
    const { w, h, dock } = SCREENS[screen];
    const n = wins.filter((o) => o.screen === screen).length;
    setWins((ws) => [
      ...ws,
      {
        id,
        screen,
        x: Math.max(12, Math.min(w - widthOn(id, screen) - 20, (screen === "wide" ? 120 : 22) + n * 36)),
        y: Math.min(h - APPS[id].h - dock, MENU + 26 + n * 30),
        z: ws.reduce((m, o) => Math.max(m, o.z), 0) + 1,
      },
    ]);
    onActivate(screen);
  };
  const close = useCallback((id: AppId) => {
    setWins((ws) => ws.filter((w) => w.id !== id));
    if (id === "snake") setSnake(false);
  }, []);
  const hide = useCallback((id: AppId) => {
    setWins((ws) => ws.map((w) => (w.id === id ? { ...w, hidden: true } : w)));
    // A running game takes every key.
    if (id === "snake") setSnake(false);
  }, []);
  const large = useCallback((id: AppId) => setWins((ws) => ws.map((w) => (w.id === id ? { ...w, large: !w.large } : w))), []);

  /* The bar that was grabbed keeps the pointer until it is let go, so the window
     stays on its own screen's list for that long, and the other screen draws a
     second one. The state moves over at the end. */
  const grab = useRef<{ win: Win; x: number; y: number; over: ScreenId; last: Held | null } | null>(null);
  const dragOf = (win: Win): Drag => ({
    start: (cx, cy) => {
      const p = spot(win.screen, cx, cy);
      if (p) grab.current = { win, x: p.x - win.x, y: p.y - win.y, over: win.screen, last: null };
    },
    move: (cx, cy) => {
      const g = grab.current;
      if (!g) return;
      const from = g.win.screen;
      const p = { wide: spot("wide", cx, cy), tall: spot("tall", cx, cy) };
      const on = (s: ScreenId) => {
        const q = p[s];
        return !!q && q.x >= 0 && q.x <= SCREENS[s].w && q.y >= 0 && q.y <= SCREENS[s].h;
      };
      const atSide = from === "wide" ? cx >= window.innerWidth - SIDE : cx <= SIDE;
      if (on(from)) g.over = atSide ? other(from) : from;
      else if (on(other(from)) || atSide) g.over = other(from);
      const at = (s: ScreenId): Point => ({
        // Held at the same share of its width, which may differ between the two.
        x: (p[s]?.x ?? 0) - g.x * (widthOn(win.id, s) / widthOn(win.id, from)),
        y: (p[s]?.y ?? 0) - g.y,
      });
      g.last = { id: win.id, at: { wide: at("wide"), tall: at("tall") }, over: g.over };
      setHeld(g.last);
    },
    end: () => {
      const last = grab.current?.last;
      const from = grab.current?.win.screen;
      grab.current = null;
      setHeld(null);
      if (!last) return;
      const { w, h, dock } = SCREENS[last.over];
      const wide = widthOn(last.id, last.over);
      const { x, y } = last.at[last.over];
      // One that crossed lands whole. One that stayed may hang over the edge.
      const stayed = last.over === from;
      const side = stayed ? 80 - wide : 12;
      raise(last.id, {
        screen: last.over,
        x: Math.max(side, Math.min(w - wide - side, x)),
        y: Math.max(MENU, Math.min(stayed ? h - 50 : h - dock - APPS[last.id].h - 8, y)),
      });
      onActivate(last.over);
    },
  });

  // The blog list is fetched the first time Files shows it, never with the room.
  useEffect(() => {
    if (place !== "blog" || posts !== null) return;
    let cancelled = false;
    fetch("/api/v1/blog")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { posts?: BlogPost[] }) => !cancelled && setPosts(j.posts ?? []))
      .catch(() => !cancelled && setPosts([]));
    return () => {
      cancelled = true;
    };
  }, [place, posts]);

  const body = (id: AppId, second: boolean) => {
    switch (id) {
      case "files":
        return <FilesApp shelf={shelf} at={files.now} onGo={files.go} steps={{ back: files.back, forward: files.forward }} posts={posts} />;
      case "web":
        return <WebApp page={web.now} onPage={web.go} steps={{ back: web.back, forward: web.forward }} data={data} />;
      case "room":
        return <RoomApp room={room} />;
      case "mines":
        return (
          <MinesApp
            s={mines}
            onReveal={(i) => setMines((s) => revealMines(s, i))}
            onFlag={(i) => setMines((s) => flagMines(s, i))}
            onReset={() => setMines(NEW_MINES)}
          />
        );
      case "snake":
        // Only in front, at the computer and in one place: a running game takes every key.
        return <SnakeApp playing={snake && front?.id === "snake" && !second} onPlay={() => setSnake(true)} onExit={() => setSnake(false)} />;
      case "editor":
        return <EditorApp source={source} />;
      case "terminal":
        return <TerminalApp shell={shell} focused={front?.id === "terminal" && !second} />;
    }
  };

  return BOTH.map((screen) => {
    const { position, rotation, width } = places[screen];
    const px = SCREENS[screen];
    const h = heightOf(screen, width);
    const top = topOf(wins, screen);
    const shown = wins.flatMap((w) => {
      const drag = held?.id === w.id ? held : null;
      if (w.screen !== screen && !drag) return [];
      // In the hand it is above the rest on both.
      return [{ win: drag ? { ...w, ...drag.at[screen], screen, z: 999_999 } : w, own: w, second: w.screen !== screen }];
    });
    return (
      <group key={screen} position={position} rotation={rotation}>
        <RoundedBox position={[0, 0, -0.018]} args={[width + 0.022, h + 0.022, 0.03]} radius={0.005} smoothness={4} castShadow>
          <meshStandardMaterial color="#131614" roughness={0.62} metalness={0.25} />
        </RoundedBox>
        <mesh>
          <planeGeometry args={[width, h]} />
          <meshBasicMaterial color="#0b0d10" />
        </mesh>

        {/* The whole screen is the target while you are not using it. */}
        {!active && (
          <Interactive label={t.label} verb={t.verb} detail={t.detail[screen]} onActivate={() => onActivate(screen)}>
            <mesh position={[0, 0, 0.01]} visible={false}>
              <planeGeometry args={[width, h]} />
              <meshBasicMaterial />
            </mesh>
          </Interactive>
        )}

        <Html
          transform
          occlude="blending"
          geometry={<planeGeometry args={[width, h]} />}
          distanceFactor={distanceFactor(width, px.w)}
          position={[0, 0, 0.008]}
          zIndexRange={[10, 0]}
          style={{
            width: `${px.w}px`,
            height: `${px.h}px`,
            opacity: powered ? 1 : 0,
            transition: "opacity 520ms ease-out",
            pointerEvents: active ? "auto" : "none",
            userSelect: "none",
          }}
        >
          <RoomLangContext value={lang}>
            <div
              data-desk={screen}
              className="relative h-full w-full overflow-hidden"
              style={{
                fontFamily: '-apple-system, "SF Pro Text", "Inter", system-ui, "Segoe UI", sans-serif',
                color: UI.fg,
              }}
              // On the click and not on the press: the view moves, and the button would slide out from under it.
              onClick={() => active && active !== screen && onActivate(screen)}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Wallpaper />
              {/* A launch picks the screen itself, which the click above must not undo. */}
              <div onClick={(e) => e.stopPropagation()}>
                <MenuBar
                  app={t.apps[top?.id ?? "files"]}
                  locale={t.locale}
                  stepBack={active === screen ? (front?.id === "terminal" ? t.stepBackEsc : t.stepBack) : null}
                  leave={t.leave}
                  controls={t.controls}
                  onExit={onExit}
                  onControls={() => launch("room")}
                />
                {px.dock > 0 && <Dock open={wins.map((w) => w.id)} titles={t.apps} onLaunch={launch} />}
              </div>
              {shown.map(({ win, own, second }) => (
                <Window
                  key={win.id}
                  win={win}
                  title={t.apps[win.id]}
                  bare={win.id === "web" || win.id === "files"}
                  focused={active ? own === front : own === top}
                  labels={{ close: t.close(t.apps[win.id]), hide: t.hide, large: t.large }}
                  onFocus={() => own !== top && raise(win.id)}
                  onClose={() => close(win.id)}
                  onHide={() => hide(win.id)}
                  onLarge={() => large(win.id)}
                  drag={dragOf(own)}
                >
                  {body(win.id, second)}
                </Window>
              ))}
            </div>
          </RoomLangContext>
        </Html>
      </group>
    );
  });
}
