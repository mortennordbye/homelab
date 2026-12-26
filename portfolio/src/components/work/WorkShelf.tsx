"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WorkMeta } from "@/lib/work";
import { warmImages } from "@/lib/warm";
import { useSceneGate } from "@/components/scene/useSceneGate";
import type { Volume } from "./shelf-art";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

const WorkShelfScene = dynamic(() => import("./WorkShelfScene"), { ssr: false });

const POSTER = "/images/shelf-poster.webp";

/* The three surfaces useSurface() asks for in the scene. Listed here rather
   than imported from it, because importing anything out of the scene module
   would pull the chunk this facade exists to hold back. */
const SURFACES = [
  "/textures/shelf/black_oak_veneer_diff.webp",
  "/textures/shelf/black_oak_veneer_nor.webp",
  "/textures/shelf/black_oak_veneer_arm.webp",
  "/textures/shelf/wooden_panels_diff.webp",
  "/textures/shelf/wooden_panels_nor.webp",
  "/textures/shelf/wooden_panels_arm.webp",
  "/textures/shelf/book_pattern_diff.webp",
  "/textures/shelf/book_pattern_nor.webp",
];

/* The poster first: it is 70 KB against the scene's 600, and on a slow link it
   has to be in the cache before the section arrives. */
const warm = () => {
  warmImages([POSTER]);
  void import("./WorkShelfScene");
  warmImages(SURFACES);
};

/* Push the route part-way through the dive rather than after it. The App
   Router keeps this page mounted until the new one is ready, so the animation
   covers the fetch instead of running before it starts — and the visitor never
   sits on a finished dive waiting for a network round trip. */
const PUSH_MS = 500;
/* If the route is slow anyway, hand over to the page's own background rather
   than leaving a blank sheet of paper filling the frame. */
const VEIL_DELAY_MS = 430;
const VEIL_MS = 560;
const STUCK_MS = 8000;

/**
 * The portfolio section's object: thirteen case studies as bound volumes on
 * two shelves, client engagements above and homelab below.
 *
 * Follows the same facade rules as the hero globe, because three.js is ~600 KB
 * and this sits below the fold:
 *
 * - Below lg (<= 1023px): renders nothing, and FeaturedWork shows the list
 *   instead. The same breakpoint decides both, in CSS and here.
 * - Reduced motion: renders nothing. The animation is the point of this
 *   object; a still of it earns nothing the list does not already give.
 * - Desktop, full motion: waits for the section to be near the viewport AND
 *   for a real user input before loading the scene, so three.js stays out of
 *   the initial measurement window entirely.
 */
const workHref = (lang: Lang, slug: string) => localePath(lang, `/work/${slug}/`);

const text: Dict<{ homelab: string; client: string; opening: string; open: string; pick: string; hint: string }> = {
  en: {
    homelab: "Homelab",
    client: "Client engagement",
    opening: "Opening…",
    open: "Open the volume",
    pick: "Pick a volume from the shelf.",
    hint: "click a spine to pick it · double-click to open",
  },
  no: {
    homelab: "Homelab",
    client: "Kundeoppdrag",
    opening: "Åpner…",
    open: "Åpne bindet",
    pick: "Velg et bind fra hylla.",
    hint: "klikk på en bokrygg for å velge · dobbeltklikk for å åpne",
  },
};

/** What the shelf shows of a case study. It goes to the browser, so not its body. */
export type ShelfItem = Pick<WorkMeta, "slug" | "title" | "kind" | "client" | "period" | "summary" | "stack" | "arch">;

export function WorkShelf({ items, lang }: { items: ShelfItem[]; lang: Lang }) {
  const t = text[lang];
  const router = useRouter();
  const hostRef = useRef<HTMLDivElement>(null);
  const { mode } = useSceneGate(hostRef, warm);
  const [selected, setSelected] = useState<string | null>(
    () => (items.find((w) => w.kind !== "homelab") ?? items[0])?.slug ?? null,
  );
  const [opening, setOpening] = useState(false);
  // Set by the scene once it has a frame on screen; until then the poster is
  // what the section shows.
  const [painted, setPainted] = useState(false);
  const onPainted = useCallback(() => setPainted(true), []);

  useEffect(() => {
    if (!selected) return;
    const first = items.find((w) => w.slug === selected);
    if (first) router.prefetch(workHref(lang, first.slug));
  }, [selected, items, router, lang]);

  // Takes the slug explicitly so a double-click can open a volume in the same
  // gesture that selects it, without waiting a render for `selected` to catch up.
  const onOpen = useCallback(
    (slug?: string) => {
      const target = slug ?? selected;
      if (!target || opening) return;
      setOpening(true);
      router.prefetch(workHref(lang, target));
      window.setTimeout(() => router.push(workHref(lang, target)), PUSH_MS);
      // Never leave the control reading "Opening…" for ever if the push is lost.
      window.setTimeout(() => setOpening(false), STUCK_MS);
    },
    [selected, opening, router, lang],
  );

  // Must be memoised. A fresh array here changes identity on every render, and
  // the scene keys its whole build off it: every click would otherwise re-stamp
  // and re-map all thirteen volumes before it could animate.
  const volumes: Volume[] = useMemo(
    () =>
      items.map((w) => ({
        slug: w.slug,
        title: w.title,
        kind: w.kind,
        client: w.client,
        period: w.period,
        arch: w.arch,
      })),
    [items],
  );

  if (mode === "skip") return null;

  const current = selected ? items.find((w) => w.slug === selected) : undefined;

  return (
    <div>
      {/* The panel is what the shelf cannot say. A canvas has no text in it for
          a screen reader and no keyboard path into a volume, so the title, the
          summary and the way in all live out here in real markup.

          Above the shelf rather than below it: the render is capped at 70vh and
          fills the screen on arrival, so a panel underneath is off screen for
          exactly as long as someone is using the shelf, and nothing on screen
          says it is there. */}
      <div className="mx-auto max-w-[var(--container-wide)] px-7 pb-7 md:px-9">
        {current ? (
          <div className="grid gap-x-10 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] md:items-center">
            <div>
              {/* No green in this section (10C): the shelf's foil carries the
                  warmth, and the volumes themselves are the live thing. */}
              <p className="mb-1 font-mono text-[0.6rem] uppercase tracking-[0.19em] text-fg-3">
                {current.kind === "homelab" ? t.homelab : t.client}
              </p>
              <h3 className="text-h3 leading-tight text-fg">{current.title}</h3>
              <p className="mt-1 font-mono text-[0.6rem] leading-relaxed tracking-[0.1em] text-fg-3">
                {[current.client, current.period].filter(Boolean).join("   ·   ")}
              </p>
            </div>

            <div>
              {/* Two lines at most. The summary is the one thing here that can
                  run to any length, and it was setting the panel's height. */}
              <p className="line-clamp-2 text-sm leading-relaxed text-fg-2">{current.summary}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {current.stack.slice(0, 6).map((t) => (
                  <span
                    key={t}
                    className="rounded-[2px] border border-brass/55 px-2.5 py-0.5 font-mono text-[0.58rem] text-fg-2"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <Link
              href={workHref(lang, current.slug)}
              onClick={(e) => {
                // Let the volume open first; the route is pushed when the
                // camera reaches the page. Keyboard and middle-click still get
                // a plain link, which is why this is an anchor and not a button.
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onOpen(current.slug);
              }}
              className="focus-ring shrink-0 self-center whitespace-nowrap rounded-[2px] border border-fg px-4 py-2 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-fg transition-colors hover:border-copper hover:text-copper"
            >
              {opening ? t.opening : t.open}
            </Link>
          </div>
        ) : (
          <p className="text-sm text-fg-3">{t.pick}</p>
        )}
      </div>

      <div ref={hostRef} className="scene-bleed relative aspect-[16/9] max-h-[70vh] w-full overflow-hidden">
        {/* A real frame of the shelf, held while three.js and the surfaces are
            still arriving. What was here before was a dark gradient the canvas
            then replaced, so anyone scrolling down met a black rectangle for as
            long as that took.

            It comes off on the scene's first painted frame and not a moment
            later: the canvas is transparent, so a still left underneath a live
            render shows the same shelf twice. It is contained rather than
            covered for the same reason — the render fits the shelf to whatever
            aspect the window actually is, and a cropped still on a wide short
            window sits at a visibly different scale from it.

            Lazy: below lg the whole shelf is display:none and the list is the
            section, so a hidden image never intersects and phones never fetch
            a picture they are not shown. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized site-wide, so next/image would add nothing to this still */}
        <img
          src={POSTER}
          alt=""
          aria-hidden
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-contain transition-opacity duration-300"
          style={{ opacity: painted ? 0 : 1 }}
        />
        {mode === "webgl" && (
          <div className="absolute inset-0">
            <WorkShelfScene
              volumes={volumes}
              selected={selected}
              onSelect={setSelected}
              onOpen={onOpen}
              opening={opening}
              onReady={onPainted}
            />
          </div>
        )}
        {/* The veil the dive lands on. Without it the camera finishes inside a
            blank leaf and the visitor stares at a sheet of paper until the
            route resolves. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[#0a0b09]"
          style={{
            opacity: opening ? 1 : 0,
            transition: `opacity ${VEIL_MS}ms ease ${opening ? VEIL_DELAY_MS : 0}ms`,
          }}
        />
        <p className="pointer-events-none absolute bottom-3 right-4 font-mono text-[0.58rem] uppercase tracking-[0.14em] text-white/25">
          {mode === "webgl" && !opening ? t.hint : ""}
        </p>
      </div>

    </div>
  );
}
