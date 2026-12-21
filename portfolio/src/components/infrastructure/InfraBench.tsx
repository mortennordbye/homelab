"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { warmImages, warmOnIdle } from "@/lib/warm";
import { statusSnapshot } from "@/content/infrastructure";
import { ALL_DEVICES, HOSTS, deviceById, type Device, type NodeState } from "@/content/hardware";
import { localDevice } from "@/content/no/hardware";
import type { Dict, Lang } from "@/lib/i18n";

const BenchScene = dynamic(() => import("./BenchScene"), { ssr: false });

/* The veneer useSurface() asks for in the scene. Listed here rather than
   imported from it, because importing anything out of the scene module would
   pull the chunk this facade exists to hold back. */
const SURFACES = [
  "/textures/shelf/black_oak_veneer_diff.webp",
  "/textures/shelf/black_oak_veneer_nor.webp",
  "/textures/shelf/black_oak_veneer_arm.webp",
];

type ClusterFeed = {
  generatedAt?: string;
  argocd: { sync: string; health: string };
  nodes: { ready: number; total: number; list?: NodeState[] };
  versions: { kubernetes?: string; talos?: string };
};

type Mode = "loading" | "skip" | "static" | "webgl";

const text: Dict<{
  notLive: string;
  intro: string;
  pathLink: string;
  ready: string;
  loading: string;
  tapNumber: string;
  zoomIn: string;
  zoomOut: string;
  tapHint: string;
}> = {
  en: {
    notLive:
      "Not covered by the status feed — the publisher reads the Kubernetes cluster only, so this box's lights are drawn lit and never change.",
    intro:
      "Three bays. The line in and the house automation at the left, storage and the switch in the middle, the three Proxmox hosts at the right — each running one Talos control-plane VM and one worker. Pick anything to see what it is.",
    pathLink: "The request path and the deploy pipeline",
    ready: "ready",
    loading: "loading the 3D cabinet",
    tapNumber: "tap a number",
    zoomIn: "zoom in",
    zoomOut: "zoom out",
    tapHint: "Tap a number on the cabinet to see what that device is.",
  },
  no: {
    notLive:
      "Statusdataene dekker ikke denne enheten. De kommer bare fra Kubernetes-clusteret, så lysene på denne boksen er alltid tent og endrer seg aldri.",
    intro:
      "Tre seksjoner. Til venstre linjen inn og hjemmeautomasjonen, i midten lagring og switch, til høyre de tre Proxmox-vertene. Hver av dem kjører én Talos-VM som control plane og én som worker. Velg en enhet for å se hva den er.",
    pathLink: "Veien for en forespørsel og pipelinen for utrulling",
    ready: "klar",
    loading: "laster 3D-skapet",
    tapNumber: "trykk på et tall",
    zoomIn: "zoom inn",
    zoomOut: "zoom ut",
    tapHint: "Trykk på et tall i skapet for å se hva enheten er.",
  },
};

function localById(id: string | null, lang: Lang): Device | undefined {
  const device = deviceById(id);
  return device && localDevice(device, lang);
}

/** Publisher runs every 5 min; three missed runs means the feed can't be trusted. */
const STALE_AFTER_MS = 15 * 60_000;

function isStale(feed: ClusterFeed): boolean {
  if (!feed.generatedAt) return true;
  const ageMs = Date.now() - new Date(feed.generatedAt).getTime();
  return Number.isNaN(ageMs) || ageMs > STALE_AFTER_MS;
}

/**
 * The homelab section's object: the cabinet the whole estate actually lives in,
 * with the set on top carrying the node status.
 *
 * Follows the same facade rules as the hero globe and the portfolio shelf,
 * because three.js is ~600 KB and this sits well below the fold:
 *
 * - Below lg (<= 1023px): renders nothing, and the section shows the list
 *   instead. The same breakpoint decides both, in CSS and here.
 * - Reduced motion: renders nothing. The scene's only motion is the lamps, but
 *   loading 600 KB to show a still earns nothing the list does not already give.
 * - Desktop, full motion: waits for the section to be near the viewport AND for
 *   a real user input before loading the scene, so three.js stays out of the
 *   initial measurement window entirely.
 */
export function InfraBench({ lang = "en" }: { lang?: Lang }) {
  const t = text[lang];
  const hostRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [near, setNear] = useState(false);
  const [touched, setTouched] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<ClusterFeed | null>(null);
  // Staleness is settled when the payload lands rather than during render:
  // Date.now() in a render is impure and the answer would change under React
  // without the feed having changed at all.
  const [stale, setStale] = useState(true);
  // Set by the scene once it has a frame on screen. Until then the poster is
  // what the section shows, and on a phone it stays for good.
  const [painted, setPainted] = useState(false);
  const onPainted = useCallback(() => setPainted(true), []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- matchMedia is client-only; reading it during render would break hydration
    if (window.matchMedia("(max-width: 1023px)").matches) return setMode("skip");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setMode("skip");
    setMode("static");
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || mode !== "static") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "1200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  // Near the viewport is necessary but not sufficient: a real input has to
  // happen too, so headless runs never pull the scene in. The margin above is
  // a screenful and a half: with the chunk and the veneer already warm, that
  // lead is what the scene build and the shader compile get to hide in.
  useEffect(() => {
    if (mode !== "static" || touched) return;
    const wake = () => setTouched(true);
    const events = ["pointermove", "pointerdown", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, wake));
  }, [mode, touched]);

  useEffect(() => {
    if (mode === "skip") return;
    let cancelled = false;
    fetch("/api/v1/infra")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: ClusterFeed) => {
        if (cancelled) return;
        setStatus(data);
        setStale(isStale(data));
      })
      .catch(() => {
        /* The baked snapshot below covers this. The section never breaks
           because the homelab is having a bad day. */
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const feed = useMemo(
    () => ({
      nodes:
        status?.nodes.list ??
        // Before the publisher carries a per-node list — or when the fetch
        // fails — assume every declared node is up rather than inventing an
        // outage the cluster is not having.
        (HOSTS.flatMap((h) => h.nodes).map((name) => ({ name, ready: true })) as NodeState[]),
      argocd: status?.argocd ?? statusSnapshot.argocd,
      versions: status?.versions ?? {},
      stale,
    }),
    [status, stale],
  );

  const device = localById(selected, lang);
  const showScene = mode === "webgl" || (mode === "static" && near && touched);

  if (showScene && mode === "static") setMode("webgl");

  // The cabinet sits near the bottom of the page, so there is usually plenty of
  // idle time before anyone reaches it. Spend it on the chunk and the veneer
  // rather than waiting for the section to come into range and downloading
  // then.
  useEffect(() => {
    if (mode !== "static" || !touched || near) return;
    return warmOnIdle(() => {
      void import("./BenchScene");
      warmImages(SURFACES);
    });
  }, [mode, touched, near]);

  return (
    <div ref={hostRef}>
      {/* The canvas carries no text for a screen reader and no keyboard path
          into a device, so the way in lives out here as real controls. Below
          lg this list is the whole section.

          Above the render, not below: the canvas is capped at 70vh and fills
          the screen, so a panel underneath is off screen for exactly as long as
          someone is picking things in the scene. */}
      <div className="mx-auto max-w-[var(--container-wide)] px-6">
        {/* Twelve chips on one line rather than a two-column list of full model
            names. Sitting above the render, this block's height is taken
            straight off the render's, so it buys back everything it can with
            width: the model name lives in the detail below, not on the chip. */}
        <ul className="flex flex-wrap gap-1.5">
          {ALL_DEVICES.map((d) => {
            const active = d.id === selected;
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setSelected(active ? null : d.id)}
                  aria-pressed={active}
                  className={cn(
                    "focus-ring rounded-[2px] border px-3 py-1.5 font-mono text-xs transition-colors",
                    active
                      ? "border-copper text-fg"
                      : "border-brass/55 text-fg-2 hover:border-copper hover:text-fg",
                  )}
                >
                  {localDevice(d, lang).label}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-5 border-t border-line pt-4">
          {device ? (
            <div className="grid gap-x-8 gap-y-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] md:items-start">
              <div>
                <h3 className="font-display text-h3 leading-tight text-fg">{device.model}</h3>
                {/* The facts run inline as one wrapping line. Stacked as a
                    definition list they were five rows tall on their own. */}
                <p className="mt-1.5 font-mono text-xs leading-relaxed text-fg-3">
                  {device.facts.map(([k, v]) => `${k} ${v}`).join("   ·   ")}
                </p>
              </div>
              <div>
                <p className="text-sm leading-relaxed text-fg-2">{device.role}</p>
                {!device.live && (
                  <p className="mt-2 font-mono text-xs leading-relaxed text-fg-3">
                    {t.notLive}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1.6fr)_auto] md:items-center">
              <p className="text-sm leading-relaxed text-fg-2">
                {t.intro}
              </p>
              <Link
                href="/infrastructure"
                className="focus-ring inline-flex items-center gap-2 whitespace-nowrap font-display text-sm text-accent hover:underline"
              >
                {t.pathLink}
                <ArrowUpRight size={14} aria-hidden />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* The poster sits under the canvas rather than instead of it, which is
          how the hero globe handles the same problem. It is what a phone and a
          reduced-motion visitor get — neither ever mounts the scene, and
          without this they got the chips and no object at all — and on desktop
          it fills the frame while three.js is still arriving.

          Two crops, because a phone and a desktop need different pictures
          rather than the same one squeezed: 180 cm of cabinet at phone width is
          nothing legible, so the portrait frame takes the storage and compute
          bays, where the detail is.

          On desktop it comes off on the scene's first painted frame. The still
          is cropped to the box by object-cover while the render fits the
          cabinet to the window's own aspect, so leaving it under a live scene
          shows the same object twice at two different scales through the
          canvas's transparent surround.

          Both crops are frames of the scene at 2590 and 1300 px, which is what
          it takes not to look upscaled: shown at a third of that on a retina
          panel, the 1100 px JPEG they replaced was visibly soft. */}
      {mode === "skip" ? (
        <PosterMap lang={lang} selected={selected} onSelect={setSelected} />
      ) : (
      <div className="scene-bleed relative mt-10 aspect-[5/6] max-h-[70vh] w-full overflow-hidden sm:aspect-[4/3] lg:aspect-[16/9]">
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/cabinet-poster-mobile.webp" />
          <img
            src="/images/cabinet-poster.webp"
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
            style={{ opacity: painted ? 0 : 1 }}
          />
        </picture>
        {/* The poster is a picture, not the scene: nothing in it answers a
            click until the first frame paints. Desktop only, since skip never
            mounts the scene and the poster is all those visitors get. */}
        {(mode === "static" || mode === "webgl") && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute bottom-6 left-1/2 z-10 w-56 -translate-x-1/2 rounded-[2px] bg-black/60 px-4 py-3 transition-opacity duration-300"
            style={{ opacity: painted ? 0 : 1 }}
          >
            <div className="h-[2px] w-full overflow-hidden rounded-full bg-line">
              <div className="room-enter__bar h-full w-1/3 rounded-full bg-accent" />
            </div>
            <p className="mt-2 text-center font-mono text-[11px] text-fg-2">
              {painted ? t.ready : t.loading}
            </p>
          </div>
        )}
        {mode === "webgl" && (
          <div className="absolute inset-0">
            <BenchScene
              lang={lang}
              feed={feed}
              selected={selected}
              onSelect={setSelected}
              onReady={onPainted}
            />
          </div>
        )}
      </div>
      )}

    </div>
  );
}

/**
 * Where each device sits in /images/cabinet-poster.webp, in percent of the
 * picture. Read off the 2590x1458 frame; move these if the poster is re-shot.
 * Hue and the switch share a spot, so their markers sit above and beside.
 */
const SPOTS: Record<string, [number, number]> = {
  sonos: [19.8, 40.6],
  ap: [25.7, 48],
  zigbee: [82.1, 50.1],
  modem: [15, 78],
  gateway: [22.9, 79.3],
  ha: [28.9, 79.3],
  nas: [43.2, 74.9],
  hue: [56.4, 74.9],
  // Below the device centre, to keep 24px from the Hue marker on phones.
  switch: [60.4, 86.5],
  hyper1: [73.4, 76.1],
  hyper2: [81.3, 76.8],
  hyper3: [89.3, 77.4],
};

/**
 * The whole cabinet as a still, for phones and reduced motion, which never
 * load the 3D scene: numbered markers on each device open its details below
 * the picture, and zoom doubles the picture inside a sideways scroller.
 */
function PosterMap({ lang, selected, onSelect }: { lang: Lang; selected: string | null; onSelect: (id: string | null) => void }) {
  const t = text[lang];
  const [zoom, setZoom] = useState(false);
  const devices = ALL_DEVICES.filter((d) => SPOTS[d.id]);
  const device = localById(selected, lang);
  return (
    <div className="mx-auto mt-8 max-w-[var(--container-wide)] px-6">
      <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-fg-3">
        <span>{t.tapNumber}</span>
        <button
          type="button"
          onClick={() => setZoom((z) => !z)}
          className="focus-ring rounded-[2px] border border-line-2 px-2 py-1 text-fg-2"
        >
          {zoom ? t.zoomOut : t.zoomIn}
        </button>
      </div>
      {/* Unzoomed on a phone, the picture runs edge to edge and crops the empty
          wall at both sides, so neighbouring markers stay 24px apart (WCAG 2.5.8). */}
      <div
        className={cn(
          "overscroll-x-contain",
          zoom ? "overflow-x-auto" : "-mx-6 overflow-hidden sm:mx-0",
        )}
      >
        <div
          className={cn("relative", !zoom && "-ml-[8%] w-[115%] sm:ml-0 sm:w-full")}
          style={{ width: zoom ? "200%" : undefined, aspectRatio: "2590 / 1458" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- same pre-sized poster the desktop facade uses; next/image would serve a second copy */}
          <img src="/images/cabinet-poster.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full" />
          {devices.map((d, i) => {
            const [x, y] = SPOTS[d.id];
            const on = d.id === selected;
            return (
              <button
                key={d.id}
                type="button"
                aria-label={`${i + 1}. ${d.model}`}
                aria-pressed={on}
                onClick={() => onSelect(on ? null : d.id)}
                className={cn(
                  "focus-ring absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-content-center rounded-full border font-mono text-[10px]",
                  on ? "border-copper bg-copper text-bg" : "border-brass/70 bg-black/70 text-fg",
                )}
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 min-h-[5.5rem] border-t border-line pt-3" aria-live="polite">
        {device ? (
          <>
            <p className="text-sm text-fg">
              {devices.findIndex((d) => d.id === device.id) + 1}. {device.model}
            </p>
            <p className="mt-1 font-mono text-[11px] leading-relaxed text-fg-3">
              {device.facts.map(([k, v]) => `${k} ${v}`).join(" · ")}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">{device.role}</p>
          </>
        ) : (
          <p className="text-sm text-fg-3">{t.tapHint}</p>
        )}
      </div>
    </div>
  );
}

