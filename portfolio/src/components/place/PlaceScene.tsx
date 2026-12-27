"use client";

import { PointerLockControls, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CctvOverlay, CctvView } from "./Cctv";
import { PRINTER_SCREEN } from "./Printer";
import { HOUSE as enHouse } from "@/content/hardware";
import { HOUSE as noHouse } from "@/content/no/hardware";
import { localePath, type Dict, type Lang } from "@/lib/i18n";
import { RoomLangContext, useRoomLang } from "./lang";
import { cn } from "@/lib/cn";
import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
  Vignette,
  EffectGroup,
  SMAA,
} from "@react-three/postprocessing";
import {
  BlendFunction,
  Pass,
  ToneMappingMode,
  type EffectComposer as EffectComposerImpl,
  CopyPass,
} from "postprocessing";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RoomLoading, type LoadStage } from "@/components/place/RoomLoading";
import { WallCull } from "./Mirror";
import { RoomIntro } from "./RoomIntro";
import * as THREE from "three";
import type { PointerLockControls as PointerLockControlsImpl } from "three-stdlib";
import { EYE, FirstPerson, FreeLook, isTyping, type MoveInput } from "./FirstPerson";
import { TouchLook, TouchStick } from "./Touch";
import { ACCENT, PANELS, panelsFor, type PanelProps } from "./Panels";
import {
  DESK_SCREEN,
  DESK_TERMINAL,
  Room,
  SEATS,
  SEAT_LABELS,
  TV_SCREEN,
  type Seat,
  type SeatId,
} from "./Room";
import { DesktopScreen } from "./Desktop";
import { Dashboard } from "./Screen";
import {
  Crosshair,
  InfoPanel,
  InteractPrompt,
  Keybinds,
  SeatedHint,
  type InfoCard,
} from "./Hud";
import type { Inspected } from "./Devices";
import { Pull, WayInContext, type PullState, type Spot } from "./WayIn";
import type { CareerData, ShelfBook, ShelfCert, ShelfData } from "./shelf";
import type { SourceExcerpt } from "@/lib/source-excerpt";
import { TerminalScreen } from "./Terminal";
import { Interactive, InteractionProvider, SayProvider, type Prompt } from "./interaction";
import { Body, preloadBody } from "./Body";
import { Painting } from "./Paintings";
import { LAMP_SHELF_BULB } from "./furniture/LampShelf";
import { HeldRemote, ThrownRemote, type RemotePlace } from "./HeldRemote";
import { Kbd } from "@/components/primitives/Kbd";
import { EXTRA_CHANNELS, extraTitle } from "./TvChannels";
import { FakeCrash } from "./FakeCrash";
import { LeaderLabel } from "./LeaderLabel";
import { SleepOverlay, useSleep } from "./Sleep";
import { Visitor } from "./Visitor";
import { useInfraFeed } from "./feed";
import { DESK_X, DESK_Z, LANTERN, STOVE, at, px } from "./flat";
import { preloadSurfaces, type SurfaceSlug } from "@/components/materials/surface";
import { RoomReflection } from "./light/RoomReflection";
import { SHARPNESS, Sharpness } from "./Sharpness";
import "./light/skipUnlit";
import "./light/nap";
import { BakedLight, preloadLight } from "./light/BakedLight";
import { FillLight, Lamp, LightRig, PaperLight } from "./light/Rig";
import { EVENING, type LightKey, type Lights } from "./light/scenes";
import { LightPanel, LightsButton } from "./LightPanel";
import { StudyEnvironment } from "@/components/materials/StudyEnvironment";

// Kick both caches at module scope: the route is dynamic-imported behind a
// nav click, so this runs only once someone is heading here and the fetches
// overlap the entry sequence. Not on touch — module scope runs before the
// data-usage gate, which would make that question theatre — and not without
// WebGL, where the bytes could never be drawn.

/**
 * Can this machine draw the room at all?
 *
 * Asked once, at module scope, because it gates both the preload and whether
 * the Canvas mounts — and a Canvas that mounts on a machine with no WebGL is
 * precisely the blank black rectangle this is here to avoid.
 */
function hasWebGL(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) return false;
    // Hand it straight back. Browsers cap how many live contexts a page may
    // hold, and this one exists only to answer the question.
    (gl as WebGLRenderingContext)
      .getExtension("WEBGL_lose_context")
      ?.loseContext();
    return true;
  } catch {
    // Some browsers throw rather than return null when WebGL is disabled by
    // policy or blocklisted driver. Same answer either way.
    return false;
  }
}

/** Every surface the room draws with. Preloaded together so it does not pop
 *  in one wall at a time. */
const ROOM_SURFACES: SurfaceSlug[] = [
  "black_oak_veneer",
  "plastered_wall_04",
];

/** The bedroom face of the wall at the foot of the bed, in plan metres. */
const BED_FOOT_WALL = 4.005;

function preloadRoom() {
  preloadSurfaces(ROOM_SURFACES);
  preloadLight();
  preloadBody();
}

const WEBGL_OK = hasWebGL();

if (WEBGL_OK && !window.matchMedia("(pointer: coarse)").matches) {
  preloadRoom();
}

// Screen placement. Each screen is a live DOM layer composited whether or not
// it is in view, so screens exist only where someone stands. The desk pair
// lives in Room.tsx — the desk owns the monitor stands, and two sets of
// numbers that must agree is one set too many.

// Everything cluster-shaped goes on the television. FEED STATUS gets no
// screen: the HUD chip already carries live/stale/snapshot everywhere.
const WALL_PANELS = PANELS.filter((p) => p.id !== "feed");
const WALL_PANELS_BY_LANG = { en: WALL_PANELS, no: panelsFor("no").filter((p) => p.id !== "feed") };
/** Every panel at once, then one channel per panel. */
const TV_CHANNELS = WALL_PANELS.length + 1 + EXTRA_CHANNELS.length;
/** The Snake channel, the one the P key starts a game on. */
const SNAKE_CHANNEL = WALL_PANELS.length + 1 + EXTRA_CHANNELS.findIndex((c) => c.id === "snake");

/** What the remote would switch to, for its prompt. */
function channelName(c: number, lang: Lang) {
  if (c === 0) return text[lang].allPanels;
  if (c <= WALL_PANELS.length) return WALL_PANELS_BY_LANG[lang][c - 1].title.toLowerCase();
  return extraTitle(EXTRA_CHANNELS[c - WALL_PANELS.length - 1].id, lang).toLowerCase();
}

const text: Dict<{
  allPanels: string;
  kind: (kind: string) => string;
  tv: string;
  nextChannel: string;
  toChannel: (n: number, name: string) => string;
  onChannel: (n: number, name: string) => string;
  noticeEyebrow: string;
  hardware: string;
  hardwareNote: string;
  certification: string;
  issued: string;
  viewCert: string;
  cheat: string;
  checking: string;
  snapshot: string;
  stale: string;
  operational: string;
  degraded: string;
  noWebglTitle: string;
  noWebglBody: string;
  goToSite: string;
  lostTitle: string;
  lostBody: string;
  reload: string;
  goToSiteInstead: string;
  touchTitle: string;
  touchBody: string;
  enter: string;
  exit: string;
  tvBench: string;
  holdingRemote: string;
  remoteNext: string;
  remotePutDown: string;
  remoteThrow: string;
  snakePlaying: string;
  snakePlay: string;
  clickLock: string;
  clickLook: string;
  clickRest: string;
  touchDrag: string;
  touchMarkers: string;
  touchTap: string;
}> = {
  en: {
    allPanels: "all panels",
    kind: (kind) => kind,
    tv: "the TV",
    nextChannel: "next channel",
    toChannel: (n, name) => `to ch ${n} · ${name}`,
    onChannel: (n, name) => `ch ${n} · ${name}`,
    noticeEyebrow: "nordbye.it · my place",
    hardware: "hardware",
    hardwareNote: "Specifications from the hardware tables in the Homelab README.",
    certification: "certification",
    issued: "Issued",
    viewCert: "view the certificate",
    cheat: "cheat enabled · 30 lives",
    checking: "checking the cluster",
    snapshot: "snapshot · live feed unreachable",
    stale: "live feed stale",
    operational: "all systems operational",
    degraded: "partially degraded",
    noWebglTitle: "My place needs WebGL.",
    noWebglBody:
      "Your browser cannot render 3D on this machine, usually because WebGL is switched off or the graphics driver is blocked. Everything in here also exists on the site proper, which needs nothing special.",
    goToSite: "go to the site",
    lostTitle: "My place lost its graphics context.",
    lostBody:
      "The browser handed the canvas back to the system, which usually means a driver reset or the tab being reclaimed while it sat in the background. Reloading rebuilds it.",
    reload: "reload the page",
    goToSiteInstead: "go to the site instead",
    touchTitle: "A walkable version of this portfolio.",
    touchBody:
      "Drag to look around, use the stick to walk, tap an object to open it. It downloads about 2MB, served straight from the cluster in Oslo, so it is worth being on wifi.",
    enter: "come in",
    exit: "exit",
    tvBench: "TV bench",
    holdingRemote: "holding the remote",
    remoteNext: "on the TV · next channel",
    remotePutDown: "put it down where you look",
    remoteThrow: "throw it",
    snakePlaying: "playing · esc leaves",
    snakePlay: "play snake",
    clickLock: "click to lock the mouse",
    clickLook: "click to look around",
    clickRest: " · WASD to move · brass markers show what to open",
    touchDrag: "drag to look",
    touchMarkers: "brass markers show what to open",
    touchTap: "tap an object to open it",
  },
  no: {
    allPanels: "alle paneler",
    kind: (kind) => (kind === "professional" ? "kundeoppdrag" : kind),
    tv: "TV-en",
    nextChannel: "bytte kanal",
    toChannel: (n, name) => `til kanal ${n} · ${name}`,
    onChannel: (n, name) => `kanal ${n} · ${name}`,
    noticeEyebrow: "nordbye.it · hjemme hos meg",
    hardware: "maskinvare",
    hardwareNote: "Spesifikasjonene er hentet fra maskinvaretabellene i README-en til Homelab.",
    certification: "sertifikat",
    issued: "Utstedt",
    viewCert: "se sertifikatet",
    cheat: "juksekode på · 30 liv",
    checking: "sjekker clusteret",
    snapshot: "øyeblikksbilde · får ikke kontakt med live-data",
    stale: "live-data er utdatert",
    operational: "alle systemer i drift",
    degraded: "delvis nedsatt",
    noWebglTitle: "Denne siden trenger WebGL.",
    noWebglBody:
      "Nettleseren din kan ikke vise 3D på denne maskinen. Som regel er WebGL slått av, eller grafikkdriveren er blokkert. Alt her inne finnes også på den vanlige nettsiden, som ikke trenger noe spesielt.",
    goToSite: "gå til nettsiden",
    lostTitle: "Siden mistet grafikkonteksten.",
    lostBody:
      "Nettleseren ga lerretet tilbake til systemet. Som regel betyr det at grafikkdriveren ble startet på nytt, eller at fanen ble ryddet bort mens den lå i bakgrunnen. Last inn på nytt for å bygge alt opp igjen.",
    reload: "last inn siden på nytt",
    goToSiteInstead: "gå til nettsiden i stedet",
    touchTitle: "En versjon av porteføljen du kan gå rundt i.",
    touchBody:
      "Dra for å se deg rundt, bruk spaken for å gå og trykk på en ting for å åpne den. Siden laster ned rundt 2 MB rett fra clusteret i Oslo, så det lønner seg å være på wifi.",
    enter: "kom inn",
    exit: "gå ut",
    tvBench: "TV-benken",
    holdingRemote: "du holder fjernkontrollen",
    remoteNext: "på TV-en · neste kanal",
    remotePutDown: "legg den fra deg der du ser",
    remoteThrow: "kast den",
    snakePlaying: "spiller · Esc avslutter",
    snakePlay: "spill Snake",
    clickLock: "klikk for å låse musen",
    clickLook: "klikk for å se deg rundt",
    clickRest: " · WASD for å gå · messingnålene viser hva du kan åpne",
    touchDrag: "dra for å se deg rundt",
    touchMarkers: "messingnålene viser hva du kan åpne",
    touchTap: "trykk på en ting for å åpne den",
  },
};

/** How many things stagger on at boot: the desk monitor, then the television. */
const POWER_STEPS = 2;

const KONAMI = [
  "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
  "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
  "KeyB", "KeyA",
];

function ScreenWall({
  data,
  poweredCount,
  tvChannel,
  remote,
  snake,
}: {
  data: PanelProps;
  poweredCount: number;
  tvChannel: number;
  /** With the remote in hand the television is what you press. Without it the
   *  screen is still a target, disabled, so it blocks the crosshair silently. */
  remote: { held: boolean; detail: string; onPress: () => void };
  snake: { playing: boolean; exit: () => void };
}) {
  const lang = useRoomLang();
  const t = text[lang];
  return (
    <>
      <Interactive
        label={t.tv}
        verb={t.nextChannel}
        detail={remote.detail}
        onActivate={remote.onPress}
        disabled={!remote.held}
      >
        <Dashboard
          panels={WALL_PANELS_BY_LANG[lang]}
          data={data}
          position={TV_SCREEN.position}
          rotation={TV_SCREEN.rotation}
          width={TV_SCREEN.width}
          powered={poweredCount > 1}
          channel={tvChannel}
          playingSnake={snake.playing}
          onSnakeExit={snake.exit}
        />
      </Interactive>
    </>
  );
}

/**
 * The full-screen panel the room shows instead of itself.
 *
 * Three things need it — the touch entry gate, the no-WebGL fallback and the
 * lost-context notice — and they are the same panel with different words, so
 * they share one rather than drifting apart in three places.
 */
function Notice({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  const t = text[useRoomLang()];
  return (
    <div className="fixed inset-0 z-[210] grid place-content-center bg-[#04070a] px-8">
      <p className="eyebrow mb-5 text-[0.65rem] text-snow/35">
        {t.noticeEyebrow}
      </p>
      <h1 className="font-mono text-xl leading-snug text-fg">{title}</h1>
      <p className="mt-4 max-w-[42ch] text-[13px] leading-relaxed text-snow/60">
        {body}
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

const NOTICE_BUTTON =
  "focus-ring border border-brass px-4 py-2.5 font-mono text-xs text-fg transition-colors hover:border-copper";
const NOTICE_LINK =
  "focus-ring font-mono text-xs text-accent underline-offset-4 hover:underline";

/**
 * Watches for the GPU dropping the canvas (driver reset, wake, memory reclaim)
 * — React never hears about it on its own. The caller MUST unmount the Canvas,
 * not re-render it: any render against a dead context throws out of
 * EffectComposer.addPass and lands in Next's error boundary instead of the
 * notice. Unmounting means no canvas receives `webglcontextrestored`, so
 * recovery is a reload — hence no restore handler.
 */
function ContextGuard({ onLost }: { onLost: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener("webglcontextlost", onLost);
    return () => el.removeEventListener("webglcontextlost", onLost);
  }, [gl, onLost]);
  return null;
}

/**
 * World matrices, once a frame rather than once per render.
 *
 * three.js walks the whole scene graph at the start of every `render`, and this
 * room renders the scene several times a frame: the main pass, each reflector,
 * and N8AO's transparency pass. Priority 0.5 runs after every default-priority
 * callback has moved what it moves and before the composer draws at 1. The
 * reflectors render at 0 and see the previous frame's matrices, which their
 * blur hides.
 */
function WorldMatrices() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { scene } = get();
    scene.matrixWorldAutoUpdate = false;
    return () => {
      scene.matrixWorldAutoUpdate = true;
    };
  }, [get]);
  useFrame(({ scene }) => scene.updateMatrixWorld(), 0.5);
  return null;
}

/**
 * Every material the given passes hold, nested ones included: the bloom's blur
 * and luminance passes and N8AO's quads are not in any scene, so the scene
 * compile never sees them. Disabled passes never draw and are skipped.
 */
function postMaterials(passes: Pass[]): THREE.Material[] {
  const found = new Set<THREE.Material>();
  const seen = new Set<object>();
  const walk = (v: unknown, depth: number) => {
    if (!v || typeof v !== "object" || seen.has(v) || depth > 8) return;
    seen.add(v);
    if (v instanceof THREE.Material) {
      found.add(v);
      return;
    }
    if (v instanceof THREE.Mesh) {
      for (const m of [v.material].flat()) found.add(m);
      return;
    }
    if (
      (v instanceof Pass && !v.enabled) ||
      v instanceof THREE.Object3D ||
      v instanceof THREE.Texture ||
      v instanceof THREE.BufferGeometry ||
      v instanceof THREE.WebGLRenderTarget ||
      v instanceof THREE.WebGLRenderer
    ) {
      return;
    }
    for (const child of Object.values(v)) walk(child, depth + 1);
  };
  walk(passes, 0);
  return [...found];
}

/** Starts a parallel compile of `materials` against whatever target is bound. */
function compileQuads(gl: THREE.WebGLRenderer, materials: THREE.Material[], tri: THREE.BufferGeometry) {
  const quads = new THREE.Scene();
  for (const m of materials) {
    const mesh = new THREE.Mesh(tri, m);
    mesh.frustumCulled = false;
    quads.add(mesh);
  }
  return gl.compileAsync(quads, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
}

/**
 * Compiles the composer's programs in parallel the way `compileAsync` does the
 * scene's. The program key carries the target's colour space, so the passes
 * that draw into buffers compile under a render target and the last one, which
 * draws to the screen, without.
 */
function compilePost(gl: THREE.WebGLRenderer, composer: EffectComposerImpl): Promise<unknown> {
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  tri.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const target = new THREE.WebGLRenderTarget(1, 1);
  const prev = gl.getRenderTarget();
  gl.setRenderTarget(target);
  const buffered = compileQuads(gl, postMaterials(composer.passes), tri);
  gl.setRenderTarget(null);
  const screen = compileQuads(gl, [(composer.passes.at(-1) as Pass).fullscreenMaterial], tri);
  gl.setRenderTarget(prev);
  return Promise.all([buffered, screen]).finally(() => {
    target.dispose();
    tri.dispose();
  });
}

/** Mounts inside the Suspense boundary, so its effect cannot run until every
 *  asset under it has resolved. Then compiles every shader in the background,
 *  which is what the loading screen's building stage is waiting on. */
function SceneReady({
  onReady,
  onCompiled,
  composer,
}: {
  onReady: () => void;
  onCompiled: () => void;
  composer: React.RefObject<EffectComposerImpl | null>;
}) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    onReady();
    let live = true;
    let post: EffectComposerImpl | null = null;
    /* The composer is built in an effect and its passes added a commit after
       that, so neither is there yet when this first runs. */
    const postReady = async () => {
      for (let i = 0; i < 100 && live; i++) {
        const c = composer.current;
        if (c && c.passes.length > 1) {
          post = c;
          // The wrapper ends with a copy to the screen. Without it the last effect draws there itself.
          const last = c.passes.at(-1);
          if (last instanceof CopyPass) c.removePass(last);
          return compilePost(gl, c);
        }
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    /* Under a target: the room only ever draws into the composer's linear
       buffers, and a program compiled for the sRGB screen is not reused there. */
    const sceneTarget = new THREE.WebGLRenderTarget(1, 1);
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(sceneTarget);
    const sceneCompiled = gl.compileAsync(scene, camera).finally(() => sceneTarget.dispose());
    gl.setRenderTarget(prev);
    /* Upload every texture here, a few milliseconds per task, or the first
       frame uploads them all in one blocking call. */
    const uploadTextures = async () => {
      const textures = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
          for (const v of Object.values(mat)) {
            if ((v as THREE.Texture)?.isTexture) textures.add(v as THREE.Texture);
          }
        }
      });
      let since = performance.now();
      for (const t of textures) {
        if (!live) return;
        gl.initTexture(t);
        if (performance.now() - since < 8) continue;
        await new Promise((r) => setTimeout(r, 0));
        since = performance.now();
      }
    };
    Promise.all([sceneCompiled, postReady().catch(() => undefined), uploadTextures()]).then(async () => {
      /* One frame through the composer while the loading screen still covers
         it, so the shadow-map programs and the composer's buffers are made here
         rather than on the first frame the visitor sees. World matrices first:
         auto-update is off and the frame loop that refreshes them has not run. */
      try {
        const c = composer.current;
        if (live && post && c === post) {
          scene.updateMatrixWorld();
          const autoClear = gl.autoClear;
          gl.autoClear = true;
          try {
            c.render(0);
          } finally {
            gl.autoClear = autoClear;
          }
          gl.shadowMap.needsUpdate = true;
        }
      } finally {
        if (live) onCompiled();
      }
    });
    return () => {
      live = false;
    };
  }, [gl, scene, camera, onReady, onCompiled, composer]);
  return null;
}

/**
 * Black screen with a bar, then you are in the room. The bar tracks real
 * asset bytes through `useProgress`, held to whichever is slower — assets or
 * a short floor — so a warm cache does not flash.
 */
function LoadingScreen({
  progress,
  done,
  stage,
}: {
  progress: number;
  done: boolean;
  stage: LoadStage;
}) {
  return <RoomLoading progress={progress} done={done} stage={stage} />;
}

/**
 * How far back from the panel the seated view sits. Set so the 0.72m portrait
 * screen fills most of a 72° view without its edges reaching the frame.
 */
const TERMINAL_VIEW_DIST = 0.72;

/** How far back from the printer's lid screen the zoomed view sits. */
const PRINTER_VIEW_DIST = 0.22;

/** Where a screen faces from: its centre and the normal out of its face. */
type Aim = () => { screen: THREE.Vector3; normal: THREE.Vector3 };

const terminalAim: Aim = () => ({
  screen: new THREE.Vector3(...DESK_TERMINAL.position),
  // The panel faces its local +z, so the seat is that far along the normal.
  normal: new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(...DESK_TERMINAL.rotation)),
});

/** Close enough that the landscape monitor fills most of the view's width. */
const DESKTOP_VIEW_DIST = DESK_SCREEN.width * 0.6;

const desktopAim: Aim = () => ({
  screen: new THREE.Vector3(...DESK_SCREEN.position),
  normal: new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(...DESK_SCREEN.rotation)),
});

const printerAim: Aim = () => ({
  screen: PRINTER_SCREEN.getWorldPosition(new THREE.Vector3()),
  normal: PRINTER_SCREEN.getWorldDirection(new THREE.Vector3()),
});

/**
 * Leans the camera in at a screen and puts it back exactly where it was.
 * FirstPerson writes the camera every enabled frame (including y = EYE), so
 * it must stay off for the whole move — including the way back, after
 * `terminalActive` is already false; `onSettling` owns that window. The
 * return pose is captured, never recomputed: the visitor must end up where
 * they stood.
 */
function ScreenFocus({
  active,
  aim,
  dist,
  onSettling,
  reduced,
}: {
  active: boolean;
  aim: Aim;
  dist: number;
  onSettling: (busy: boolean) => void;
  reduced: boolean;
}) {
  const { camera } = useThree();
  const saved = useRef<{ pos: THREE.Vector3; quat: THREE.Quaternion } | null>(null);
  const mode = useRef<"idle" | "in" | "out">("idle");
  // Taken when the move starts: the printer's screen is only known in world
  // space once its furniture has been laid out.
  const view = useRef<{ pos: THREE.Vector3; quat: THREE.Quaternion } | null>(null);

  useEffect(() => {
    if (active) {
      mode.current = "in";
    } else if (saved.current) {
      mode.current = "out";
      onSettling(true);
    }
  }, [active, onSettling]);

  useFrame((_, rawDelta) => {
    if (mode.current === "idle") return;
    const delta = Math.min(rawDelta, 0.05);
    // Frame-rate independent ease, so the move takes the same time at 60fps as
    // at 120 rather than running twice as fast. Reduced motion cuts instead.
    const k = reduced ? 1 : 1 - Math.pow(0.0004, delta);

    if (mode.current === "in") {
      if (!view.current) {
        const { screen, normal } = aim();
        const pos = screen.clone().addScaledVector(normal, dist);
        const quat = new THREE.Quaternion().setFromRotationMatrix(
          new THREE.Matrix4().lookAt(pos, screen, new THREE.Vector3(0, 1, 0)),
        );
        view.current = { pos, quat };
      }
      if (!saved.current) {
        saved.current = {
          pos: camera.position.clone(),
          quat: camera.quaternion.clone(),
        };
      }
      camera.position.lerp(view.current.pos, k);
      camera.quaternion.slerp(view.current.quat, k);
      return;
    }

    const back = saved.current;
    if (!back) {
      mode.current = "idle";
      return;
    }
    camera.position.lerp(back.pos, k);
    camera.quaternion.slerp(back.quat, k);
    if (camera.position.distanceTo(back.pos) < 0.005) {
      camera.position.copy(back.pos);
      camera.quaternion.copy(back.quat);
      saved.current = null;
      view.current = null;
      mode.current = "idle";
      onSettling(false);
    }
  });

  return null;
}

/** How close the seat move has to get before the camera is handed back. */
const SEAT_ARRIVE = 0.02;

/**
 * Sits the visitor down in a seat and stands them back up where they were.
 * Unlike TerminalFocus, this lets go of the camera once the move lands —
 * sitting is somewhere you look around from. Safe only because FirstPerson
 * stays off for the whole time seated: position frozen, rotation free.
 */
function SeatedFocus({
  seat,
  onStandingUp,
  reduced,
}: {
  seat: Seat | null;
  onStandingUp: (busy: boolean) => void;
  reduced: boolean;
}) {
  const { camera } = useThree();
  const saved = useRef<{ pos: THREE.Vector3; quat: THREE.Quaternion } | null>(null);
  const mode = useRef<"idle" | "in" | "held" | "out">("idle");
  const active = seat !== null;

  const view = useMemo(() => {
    if (!seat) return null;
    const pos = new THREE.Vector3(...seat.pos);
    const quat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(pos, new THREE.Vector3(...seat.look), new THREE.Vector3(0, 1, 0)),
    );
    return { pos, quat };
  }, [seat]);

  useEffect(() => {
    if (active) mode.current = "in";
    else if (saved.current) {
      mode.current = "out";
      onStandingUp(true);
    }
  }, [active, onStandingUp]);

  useFrame((_, rawDelta) => {
    if (mode.current === "idle" || mode.current === "held") return;
    const delta = Math.min(rawDelta, 0.05);
    const k = reduced ? 1 : 1 - Math.pow(0.0004, delta);

    if (mode.current === "in") {
      if (!saved.current) {
        saved.current = {
          pos: camera.position.clone(),
          quat: camera.quaternion.clone(),
        };
      }
      if (!view) return;
      camera.position.lerp(view.pos, k);
      camera.quaternion.slerp(view.quat, k);
      if (camera.position.distanceTo(view.pos) < SEAT_ARRIVE) {
        camera.position.copy(view.pos);
        /* Position is snapped, the quaternion deliberately is not. It is within
           a degree or so by now, and the visitor's own mouse takes it from
           here — a snap they did not ask for would be more noticeable than the
           rounding error it fixes. */
        mode.current = "held";
      }
      return;
    }

    const back = saved.current;
    if (!back) {
      mode.current = "idle";
      onStandingUp(false);
      return;
    }
    camera.position.lerp(back.pos, k);
    camera.quaternion.slerp(back.quat, k);
    if (camera.position.distanceTo(back.pos) < 0.005) {
      camera.position.copy(back.pos);
      camera.quaternion.copy(back.quat);
      saved.current = null;
      mode.current = "idle";
      onStandingUp(false);
    }
  });

  return null;
}

/** Screens are the light source, so the fill has to follow them on. */
/**
 * The stove. Two sines that never come back into phase, so it reads as burning
 * rather than as a lamp on a timer, and it is the one source in the flat that
 * is allowed to move.
 *
 * Cheap because it casts nothing: the shadow map is drawn on demand (see
 * `Lighting`) and a caster that changed every frame would redraw all six faces
 * of it every frame with it.
 */
const FIRE_BAKE = { bakeLayer: "stove", bake: { intensity: 2.6, color: "#ff8b3a" } };

function FireLight({ on }: { on: boolean }) {
  const ref = useRef<THREE.PointLight>(null);
  const [reduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useFrame(({ clock, scene }) => {
    const l = ref.current;
    if (!l || scene.userData.baking) return;
    const t = reduced ? 0 : clock.elapsedTime;
    l.intensity = on
      ? 2.6 + Math.sin(t * 7.1) * 0.3 + Math.sin(t * 2.7 + 1.7) * 0.45
      : 0;
  });
  return (
    <pointLight
      ref={ref}
      position={[STOVE.fire.x, STOVE.fire.y, STOVE.fire.z]}
      distance={5.4}
      decay={1.8}
      color="#ff8b3a"
      userData={FIRE_BAKE}
    />
  );
}

/** Development only: `scripts/bake-room-light.js` calls this to write light.bin. */
function BakeHook() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const w = window as unknown as { __bakeRoomLight?: () => Promise<string> };
    w.__bakeRoomLight = async () => {
      const { bakeAll } = await import("./light/bake");
      const { gl, scene } = get();
      return bakeAll(gl, scene);
    };
  }, [get]);
  return null;
}

function Lighting({
  poweredCount,
  lights,
}: {
  poweredCount: number;
  lights: Lights;
}) {
  const gl = useThree((s) => s.gl);

  /**
   * The shadow map is drawn on demand rather than every frame.
   *
   * There is one shadow caster in the flat and it is a lamp bolted to the
   * floor, so its cube map is the same six faces frame after frame — and
   * re-rendering them was measured at 238 draw calls and 138k triangles of the
   * 912 and 370k a frame costs, better than a quarter of the work, for a
   * picture that never changed. A point light's shadow is cast from the light,
   * not the eye, so walking around does not invalidate it either.
   *
   * What does invalidate it: these switches, and anything that moves and casts.
   * Those ask for a redraw themselves — `useEase` in openable.tsx for every
   * door and drawer, and the printer for its sheet. Add another moving caster
   * and it has to do the same or it will drag a stale shadow behind it.
   */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- renderer state is mutable by design; on-demand shadows are driven this way
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl, lights.lantern, poweredCount]);

  return (
    <>
      <FillLight />
      <PaperLight />
      {/* The lantern. Main light and the only shadow caster, sitting inside
          the shade at the height the shade actually is. A point light this low
          throws long shadows across the floor rather than short ones straight
          down, which is most of what separates lamplight from daylight. */}
      <Lamp
        channel="lantern"
        position={[LANTERN.x, LAMP_SHELF_BULB, LANTERN.z]}
        intensity={6.5}
        distance={8.5}
        decay={1.5}
        color="#ffe3c2"
        castShadow
        /* Coarse and blurred on purpose: the shade is a wide source, and its
           shadows have soft edges. Finer maps bring the hard line back. */
        shadow-mapSize={[256, 256]}
        shadow-radius={8}
        shadow-bias={-0.0015}
        shadow-normalBias={0.06}
      />
      <FireLight on={lights.stove} />
      {/* the mushroom lamp on the desk, the second pool of warm */}
      <Lamp
        channel="desk"
        position={[DESK_X - 0.66, 1.0, DESK_Z + 0.12]}
        intensity={2.2}
        distance={3.6}
        decay={1.9}
        color="#ffdfb8"
      />
      {/* Everything without a lamp of its own to stand in, and every bounce:
          the windows, the monitor, the three rooms with a ceiling fitting. A
          light added to `SOURCES` costs nothing per frame, one added here is
          paid for by every pixel. */}
      <BakedLight />
    </>
  );
}

/* Raw WebGL output is most of what reads as "someone's three.js demo".
   Filmic tone mapping, a little bloom on the screens, and a vignette do more
   for perceived quality than any texture resolution.

   Ambient occlusion comes first in the chain and matters most. Direct lights
   cannot darken a crease, so without AO every corner, every join between leg
   and floor, every gap behind a device receives the same fill as an open wall
   and the eye reads the whole room as decals on a backdrop. AO is what makes
   objects look like they are resting on things. It costs no download, which
   is why it belongs ahead of any asset work. */
/** Off while the security camera is on, which draws over the whole picture. */
function Post({ composer, enabled }: { composer: React.RefObject<EffectComposerImpl | null>; enabled: boolean }) {
  return (
    /* No multisampling: at full sharpness it cost 3ms a frame, and SMAA on the
       finished picture gives the same clean edges for a tenth of that. */
    <EffectComposer ref={composer} enabled={enabled} multisampling={0} enableNormalPass={false}>
      <N8AO
        aoRadius={0.55}
        intensity={2.6}
        distanceFalloff={0.9}
        color="#2b2a26"
        halfRes
        aoSamples={10}
      />
      {/* Threshold lowered so the lamp shades bloom, not just the screens.
          The glow around a warm shade is doing real work here — it is what
          makes the lantern look like it is emitting rather than painted. */}
      <Bloom
        intensity={0.42}
        luminanceThreshold={0.92}
        luminanceSmoothing={0.26}
        mipmapBlur
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.34} darkness={0.28} blendFunction={BlendFunction.NORMAL} />
      {/* Its own pass: merged with the others it would read the picture from
          before the tone mapping. */}
      <EffectGroup>
        <SMAA />
      </EffectGroup>
    </EffectComposer>
  );
}

/** One element for good: it draws its light again whenever it renders. */
const STUDY = <StudyEnvironment scale={12} />;

/** Memoised, as the HUD beside it renders again with every look and caption. A
 *  prop made afresh in the parent undoes that without a sign. */
const Scene = memo(function Scene({
  data,
  source,
  phase,
  reduced,
  onSceneReady,
  onSceneCompiled,
  controlsRef,
  interacting,
  onPrompt,
  onCaption,
  shelf,
  career,
  onInspect,
  onOpenBook,
  onOpenCert,
  onOpenCard,
  onExitRoom,
  watching,
  onWatchCamera,
  onOpenPrinter,
  printerOpen,
  onClosePrinter,
  freeLook,
  desktopActive,
  onDesktopEnter,
  onDesktopExit,
  terminalActive,
  onTerminalEnter,
  onTerminalExit,
  onCrash,
  remoteHand,
  tv,
  paused,
  coarse,
  touchMove,
  lights,
  onToggleLight,
  seated,
  onSit,
  onStand,
  visitor,
  dragging,
  pulled,
  spotRef,
}: {
  data: PanelProps;
  source: SourceExcerpt;
  phase: Phase;
  reduced: boolean;
  coarse: boolean;
  touchMove: React.RefObject<MoveInput>;
  onSceneReady: () => void;
  onSceneCompiled: () => void;
  controlsRef: React.RefObject<PointerLockControlsImpl | null>;
  interacting: boolean;
  onPrompt: (p: Prompt) => void;
  onCaption: (msg: string | null) => void;
  shelf: ShelfData;
  career: CareerData;
  onInspect: (hw: Inspected) => void;
  onOpenBook: (b: ShelfBook) => void;
  onOpenCert: (c: ShelfCert) => void;
  onOpenCard: (c: InfoCard) => void;
  onExitRoom: () => void;
  /** Looking through the security camera on the TV bench. */
  watching: boolean;
  onWatchCamera: () => void;
  onOpenPrinter: () => void;
  /** Zoomed onto the printer's screen. */
  printerOpen: boolean;
  onClosePrinter: () => void;
  /** Turning the view without the lock, after an Esc exit. */
  freeLook: boolean;
  /** Zoomed onto the desk computer's desktop. */
  desktopActive: boolean;
  onDesktopEnter: () => void;
  onDesktopExit: () => void;
  terminalActive: boolean;
  onTerminalEnter: () => void;
  onTerminalExit: () => void;
  onCrash: () => void;
  /** The television: its channel, stepping it, and whether Snake has the keys. */
  tv: {
    channel: number;
    next: () => void;
    playingSnake: boolean;
    setPlayingSnake: (v: boolean) => void;
  };
  /** The TV remote: in hand, where it was put down, and the two moves. */
  remoteHand: {
    holdingRemote: boolean;
    remotePlace: RemotePlace | null;
    pickUpRemote: () => void;
    putDownRemote: (at: RemotePlace) => void;
    /** In the air after a throw, until it lands somewhere. */
    thrown: { from: THREE.Vector3; velocity: THREE.Vector3 } | null;
    throwRemote: (from: THREE.Vector3, velocity: THREE.Vector3) => void;
    landRemote: (at: RemotePlace) => void;
  };
  paused: boolean;
  lights: Lights;
  onToggleLight: (k: LightKey) => void;
  seated: SeatId | null;
  onSit: (seat: SeatId) => void;
  onStand: () => void;
  visitor: boolean;
  dragging: boolean;
  /** On the way into the server, or out of it. */
  pulled: boolean;
  /** Where they went in. A flat that is built anew puts them back there. */
  spotRef: React.RefObject<Spot | null>;
}) {
  const [stepsOn, setStepsOn] = useState(0);
  const composer = useRef<EffectComposerImpl | null>(null);
  /* True only while the camera is easing back out of the chair. `seated` has
     already gone false by then, and it is the flag that was keeping FirstPerson
     off, so without this the walk controller grabs the camera mid-move and
     snaps it to standing height halfway across the room. */
  const [standingUp, setStandingUp] = useState(false);
  /* True while the camera is easing back out of the terminal. `paused` has
     already gone false by then, so without this FirstPerson would grab the
     camera mid-move and snap it to eye height. */
  const [settling, setSettling] = useState(false);

  const { holdingRemote, remotePlace, pickUpRemote, putDownRemote, thrown, throwRemote, landRemote } = remoteHand;
  const { channel: tvChannel, next: nextChannel, playingSnake, setPlayingSnake } = tv;

  const lang = useRoomLang();
  const upNext = (tvChannel + 1) % TV_CHANNELS;
  const held = holdingRemote || thrown !== null;
  const remote = useMemo(() => ({ held, place: remotePlace, onPickUp: pickUpRemote }), [held, remotePlace, pickUpRemote]);
  const { lantern, desk, stove } = lights;
  const fittings = useMemo(() => ({ lantern, desk, stove }), [lantern, desk, stove]);
  const remoteDetail = text[lang].toChannel(upNext + 1, channelName(upNext, lang));
  const stopSnake = useCallback(() => setPlayingSnake(false), [setPlayingSnake]);
  /* P starts Snake while its channel is up and the remote is in hand. */
  useEffect(() => {
    if (!holdingRemote || tvChannel !== SNAKE_CHANNEL || playingSnake) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.code !== "KeyP") return;
      setPlayingSnake(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [holdingRemote, tvChannel, playingSnake, setPlayingSnake]);
  const { camera } = useThree();
  /* drei's Html portals into events.connected, which r3f sets only after the
     first commit. A screen mounted before that re-roots mid-commit and can
     lose its DOM layer, leaving a bare 1m occlusion hole on the desk. */
  const connected = useThree((s) => !!s.events.connected);

  // Screens come on once the room is up.
  useEffect(() => {
    if (phase !== "exploring" || reduced) return;
    const timers = Array.from({ length: POWER_STEPS }, (_, i) =>
      setTimeout(() => setStepsOn((c) => Math.max(c, i + 1)), 500 + i * 320),
    );
    return () => timers.forEach(clearTimeout);
  }, [phase, reduced]);
  const poweredCount = phase !== "exploring" ? 0 : reduced ? POWER_STEPS : stepsOn;

  /* Stand the visitor up just inside the door, looking down the flat.
     This runs once, behind the loading screen, so the first frame anyone sees
     is already the view they will be walking from. Stand any further east than
     4.2 and the bathroom's near corner takes the right third of that frame.
     There is no fly-in any more:
     an animated approach means the first few seconds of the room are a cutscene
     you cannot steer, and it read as a screensaver rather than a place. */
  useEffect(() => {
    if (phase !== "exploring") return;
    if (spotRef.current) {
      camera.position.copy(spotRef.current.pos);
      camera.quaternion.copy(spotRef.current.quat);
      return;
    }
    camera.position.set(...at(4.2, EYE, 5.25));
    camera.lookAt(...at(0.06, 1.5, 4.5));
  }, [phase, camera, spotRef]);

  return (
    <>
      <color attach="background" args={["#241a12"]} />
      <fog attach="fog" args={["#241a13", 16, 42]} />
      <SayProvider value={onCaption}>
      <InteractionProvider
        enabled={interacting && !paused}
        onPrompt={onPrompt}
        onEmptyActivate={onStand}
      >
      <Suspense fallback={null}>
        {/* Image-based lighting, the same one the shelf and the bench use.
            Without it metal and plastic have nothing to reflect and every
            surface reads as flat paint. */}
        {STUDY}
        <LightRig lights={lights} screens={poweredCount / POWER_STEPS}>
        <RoomReflection lamps={JSON.stringify(lights)} />
        <Lighting poweredCount={poweredCount} lights={lights} />
        <Room
          onCaption={onCaption}
          shelf={shelf}
          career={career}
          onInspect={onInspect}
          onOpenBook={onOpenBook}
          onOpenCert={onOpenCert}
          onOpenCard={onOpenCard}
          onExitRoom={onExitRoom}
          onWatchCamera={onWatchCamera}
          onOpenPrinter={onOpenPrinter}
          printerOpen={printerOpen}
          onClosePrinter={onClosePrinter}
          lights={fittings}
          onToggleLight={onToggleLight}
          seated={seated}
          onSit={onSit}
          remote={remote}
        />
        <Post composer={composer} enabled={!watching} />
        <CctvView active={watching} />
        {/* Fires only once everything above has resolved, which is the honest
            "the room is ready" signal. Progress percentage alone is not: it
            hits 100 while the last texture is still being uploaded and the
            scene has yet to mount, so a bar driven purely by it finishes to a
            blank canvas. */}
        <Body
          // Zoomed onto a screen from a stand, the eye has left the body behind.
          hidden={visitor || dragging || pulled || (seated === null && (desktopActive || printerOpen))}
          seat={seated}
          holding={holdingRemote}
          whole={watching}
        />
        {holdingRemote && !pulled && <HeldRemote onPutDown={putDownRemote} onThrow={throwRemote} />}
        {thrown && <ThrownRemote from={thrown.from} velocity={thrown.velocity} onLand={landRemote} />}
        <SceneReady onReady={onSceneReady} onCompiled={onSceneCompiled} composer={composer} />
        </LightRig>
      </Suspense>
      {/* Over the television, as in the real flat. */}
      <Painting
        art={{ kind: "riverbank" }}
        position={[px(0.005), 1.517, TV_SCREEN.position[2] + 0.4]}
        rotation={[0, Math.PI / 2, 0]}
        width={0.5}
        height={0.7}
      />
      <Painting
        art={{ kind: "tern" }}
        position={[px(0.005), 1.42, TV_SCREEN.position[2] - 0.17]}
        rotation={[0, Math.PI / 2, 0]}
        width={0.28}
        height={0.41}
      />
      {/* At the foot of the bed. Here and not in Room, because the fjord reads
          the live feed's uptime history. */}
      <Painting
        art={{ kind: "fjord", history: data.status?.history }}
        position={at(BED_FOOT_WALL, 1.55, 2.2)}
        rotation={[0, Math.PI / 2, 0]}
      />
      <Painting art={{ kind: "aurora" }} position={at(BED_FOOT_WALL, 1.55, 1.66)} rotation={[0, Math.PI / 2, 0]} />
      {connected && (
        <>
          <DesktopScreen
            position={DESK_SCREEN.position}
            rotation={DESK_SCREEN.rotation}
            width={DESK_SCREEN.width}
            powered={poweredCount > 0}
            active={desktopActive}
            onActivate={onDesktopEnter}
            onExit={onDesktopExit}
            data={data}
            source={source}
            shelf={shelf}
            room={{
              lights,
              onToggleLight,
              channel: text[lang].onChannel(tvChannel + 1, channelName(tvChannel, lang)),
              onNextChannel: nextChannel,
            }}
          />
          <ScreenWall
            data={data}
            poweredCount={poweredCount}
            tvChannel={tvChannel}
            remote={{ held: holdingRemote, detail: remoteDetail, onPress: nextChannel }}
            snake={{ playing: playingSnake, exit: stopSnake }}
          />
          <TerminalScreen
            position={DESK_TERMINAL.position}
            rotation={DESK_TERMINAL.rotation}
            width={DESK_TERMINAL.width}
            portrait
            shelf={shelf}
            data={data}
            active={terminalActive}
            onActivate={onTerminalEnter}
            onExit={onTerminalExit}
            onCrash={onCrash}
          />
        </>
      )}
      {/* Must sit inside the provider, not merely inside the Canvas: a tap
          resolves through the same pick registry the crosshair uses, and
          outside this boundary that context reads null and every tap silently
          does nothing. */}
      {/* Stays on while seated — look is exactly what the chair keeps — but off
          for the move back out, which would otherwise fight the drag. */}
      <TouchLook
        enabled={
          coarse && phase === "exploring" && !paused && !settling && !standingUp
        }
      />
      </InteractionProvider>
      </SayProvider>
      <ScreenFocus active={terminalActive} aim={terminalAim} dist={TERMINAL_VIEW_DIST} onSettling={setSettling} reduced={reduced} />
      <ScreenFocus active={desktopActive} aim={desktopAim} dist={DESKTOP_VIEW_DIST} onSettling={setSettling} reduced={reduced} />
      <ScreenFocus active={printerOpen} aim={printerAim} dist={PRINTER_VIEW_DIST} onSettling={setSettling} reduced={reduced} />
      <SeatedFocus seat={seated ? SEATS[seated] : null} onStandingUp={setStandingUp} reduced={reduced} />
      <Visitor active={visitor} dragging={dragging} onDragged={onStand} />
      {/* `seated` covers the move in and the whole time in the chair;
          `standingUp` covers the move back out, after seated has gone false. */}
      <FirstPerson
        enabled={
          phase === "exploring" && !paused && !settling && !seated && !standingUp
        }
        move={touchMove}
      />
      <FreeLook active={freeLook && phase === "exploring" && !paused && !seated} />
      {/* The selector is swapped for one that matches nothing while something
          has focus, and that is load-bearing rather than cosmetic. drei binds
          a click -> lock() handler to every element matching `selector`, and
          it does that regardless of `enabled`. The terminal's `Html` portals
          into the canvas wrapper, so it lives *inside* #place-lock-target: the
          very click that focuses the shell input bubbles up and re-locks the
          pointer. Esc is then eaten by the browser to release that lock and
          never reaches the handler below, which left the visitor stuck at the
          terminal with no way out but leaving the site. Pointing the selector
          at nothing unbinds the handler (`selector` is in drei's effect deps,
          so it genuinely rebinds). Cards are unaffected either way — they
          render outside the lock target — but they go through the same gate
          so a future zoomed surface cannot reintroduce this. */}
      {/* Never on touch: iOS has no exitPointerLock, so unlock() throws there. */}
      {!coarse && (
        <PointerLockControls
          ref={controlsRef}
          selector={paused ? "#place-lock-inert" : "#place-lock-target"}
        />
      )}
    </>
  );
});

type Phase = "loading" | "exploring";

/** Keys on the remote's plate, brighter than the engraved default. */
const KEY = "border-snow/40 text-snow/90";

/* Card builders. Hardware, case studies and certificates all reduce to the same
   shape, so InfoPanel renders one layout rather than three that drift apart. */

function hardwareCard(hw: Inspected, lang: Lang): InfoCard {
  return {
    kicker: text[lang].hardware,
    title: hw.model,
    subtitle: hw.tag,
    rows: hw.facts.map(([k, v]) => ({ k, v })),
    note: text[lang].hardwareNote,
  };
}

function bookCard(b: ShelfBook, lang: Lang): InfoCard {
  return {
    kicker: text[lang].kind(b.kind),
    title: b.title,
    subtitle: `${b.client} · ${b.period}`,
    rows: [],
    body: b.summary,
    tags: b.stack,
    href: localePath(lang, `/work/${b.slug}/`),
  };
}

function certCard(c: ShelfCert, lang: Lang): InfoCard {
  return {
    kicker: text[lang].certification,
    title: c.title,
    subtitle: c.issuer,
    rows: [{ k: text[lang].issued, v: c.date }],
    href: c.url,
    hrefLabel: text[lang].viewCert,
  };
}

/** Where the visitor is. "in" and "out" are the tunnel. */
export type Where = "flat" | "in" | "server" | "out";

export default function PlaceScene({
  shelf,
  career,
  source,
  where,
  stowed,
  onNearServer,
  onEnterServer,
  onBack,
}: {
  shelf: ShelfData;
  career: CareerData;
  source: SourceExcerpt;
  where: Where;
  /** The visitor is at the TV bench. */
  onNearServer: () => void;
  /** Taken out of memory while the visitor is in the server. */
  stowed: boolean;
  /** The pull is over, so the server takes the screen. */
  onEnterServer: () => void;
  /** Drawn again after it was stowed. */
  onBack: () => void;
}) {
  const lang = useRoomLang();
  const t = text[lang];
  const HOUSE = lang === "no" ? noHouse : enHouse;
  const home = localePath(lang, "/");
  const router = useRouter();
  const { status, feed, stale, ok, nodes, argocd } = useInfraFeed();
  const [phase, setPhase] = useState<Phase>("loading");
  const [sceneReady, setSceneReady] = useState(false);
  /* Nothing is drawn until the shaders have compiled in the background. A
     frame drawn sooner compiles them all on the main thread instead, which is
     the multi-second freeze this exists to avoid. */
  const [compiled, setCompiled] = useState(false);
  const [floorDone, setFloorDone] = useState(false);
  const { progress } = useProgress();
  const [locked, setLocked] = useState(false);
  /* Set by an Esc exit, which cannot re-lock; cleared by the next lock. */
  const [freeLook, setFreeLook] = useState(false);
  const [reduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [tvChannel, setTvChannel] = useState(0);
  const nextChannel = useCallback(() => setTvChannel((c) => (c + 1) % TV_CHANNELS), []);
  const [playingSnake, setPlayingSnake] = useState(false);
  const [holdingRemote, setHoldingRemote] = useState(false);
  const [remotePlace, setRemotePlace] = useState<RemotePlace | null>(null);
  const pickUpRemote = useCallback(() => setHoldingRemote(true), []);
  const putDownRemote = useCallback((at: RemotePlace) => {
    setRemotePlace(at);
    setHoldingRemote(false);
  }, []);
  const [thrown, setThrown] = useState<{ from: THREE.Vector3; velocity: THREE.Vector3 } | null>(null);
  const throwRemote = useCallback((from: THREE.Vector3, velocity: THREE.Vector3) => {
    setHoldingRemote(false);
    setThrown({ from, velocity });
  }, []);
  const landRemote = useCallback((at: RemotePlace) => {
    setRemotePlace(at);
    setThrown(null);
  }, []);

  const remoteHand = useMemo(
    () => ({ holdingRemote, remotePlace, pickUpRemote, putDownRemote, thrown, throwRemote, landRemote }),
    [holdingRemote, remotePlace, pickUpRemote, putDownRemote, thrown, throwRemote, landRemote],
  );
  const tv = useMemo(() => ({ channel: tvChannel, next: nextChannel, playingSnake, setPlayingSnake }), [tvChannel, nextChannel, playingSnake]);

  const [showBinds, setShowBinds] = useState(true);
  /* Read during the first render rather than in an effect. It gates whether
     the Canvas mounts at all, and a Canvas that mounts for one frame before the
     gate appears has already started pulling the megabytes of textures the
     gate exists to ask about. Safe to touch `window` here: this component is
     dynamic-imported with ssr:false. */
  const [coarse] = useState(() =>
    window.matchMedia("(pointer: coarse)").matches,
  );
  /** Touch visitors opt in before anything downloads. */
  const [entered, setEntered] = useState(false);
  /** Desktop reads the intro while the room loads behind it. Touch skips it:
   *  its opt-in screen already explains the room. */
  // Phones start a step down: they have the pixels but not the speed.
  const [sharpness, setSharpness] = useState(coarse ? 2 : 0);
  const [introOpen, setIntroOpen] = useState(!coarse);
  /** The intro covers the whole room, so the room rests behind it once it has
   *  drawn the frames that warm it up. */
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (!compiled) return;
    const t = setTimeout(() => setWarm(true), 1500);
    return () => clearTimeout(t);
  }, [compiled]);
  const touchMove = useRef<MoveInput>({ x: 0, y: 0 });
  const [contextLost, setContextLost] = useState(false);
  const onContextLost = useCallback(() => setContextLost(true), []);
  const [card, setCard] = useState<InfoCard | null>(null);
  const [terminalActive, setTerminalActive] = useState(false);
  const [watching, setWatching] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [desktopActive, setDesktopActive] = useState(false);
  const [seated, setSeated] = useState<SeatId | null>(null);
  /* All on from the start, always. The room is a lamplit evening and that is
     what it should be the first time you see it — the switches are something to
     find, not a state to arrive in. Not persisted for the same reason: a return
     visit opening into a dark room would read as broken, not as remembered. */
  const [lights, setLights] = useState<Lights>(EVENING);
  const [lightsOpen, setLightsOpen] = useState(false);
  const [lightsFound, setLightsFound] = useState(false);
  const toggleLight = useCallback(
    (k: LightKey) => setLights((l) => ({ ...l, [k]: !l[k] })),
    [],
  );
  const controlsRef = useRef<PointerLockControlsImpl | null>(null);

  /* Movement and look-at picking stop whenever something has taken focus.
     Without this, WASD still walks you across the room while a card is open
     or you are typing at the terminal — the pointer is released but the key
     handlers are on window and do not know that. */
  const away = where !== "flat";
  const [pull, setPull] = useState<PullState>("idle");
  const [wasAway, setWasAway] = useState(false);
  if (away !== wasAway) {
    setWasAway(away);
    if (!away) setPull(coarse ? "idle" : "out");
  }
  const spot = useRef<Spot | null>(null);
  const [wasStowed, setWasStowed] = useState(false);
  if (stowed !== wasStowed) {
    setWasStowed(stowed);
    // The next canvas has its own shaders to compile.
    if (stowed) setCompiled(false);
  }
  /* On a phone the flat is built anew behind the tunnel. The frames give the
     bench time to open its door again. */
  const returning = coarse && where === "out" && !stowed;
  useEffect(() => {
    if (contextLost && away) return onBack();
    if (!returning || !compiled) return;
    let left = 20;
    let id = requestAnimationFrame(function wait() {
      if (left-- > 0) id = requestAnimationFrame(wait);
      else onBack();
    });
    return () => cancelAnimationFrame(id);
  }, [returning, compiled, contextLost, away, onBack]);
  const onPulled = useCallback(() => {
    if (pull === "in") onEnterServer();
    else setPull("idle");
  }, [pull, onEnterServer]);
  const enterServer = useCallback(() => {
    setSeated(null);
    setPull("in");
  }, []);
  const wayIn = useMemo(
    () => ({ near: onNearServer, enter: enterServer, touch: coarse, reduced }),
    [onNearServer, enterServer, coarse, reduced],
  );
  const paused = away || pull !== "idle" || card !== null || terminalActive || introOpen || playingSnake || watching || printerOpen || desktopActive || lightsOpen;

  /* Opening a card releases the pointer, because the card is a DOM panel and
     the visitor needs a cursor to click its link. Closing it hands the pointer
     straight back so they are not left looking at a room they cannot move in. */
  const openCard = useCallback((c: InfoCard) => {
    setCard(c);
    setTerminalActive(false);
    controlsRef.current?.unlock();
  }, []);
  const openHardware = useCallback((hw: Parameters<typeof hardwareCard>[0]) => openCard(hardwareCard(hw, lang)), [openCard, lang]);
  const openBook = useCallback((b: Parameters<typeof bookCard>[0]) => openCard(bookCard(b, lang)), [openCard, lang]);
  const openCert = useCallback((c: Parameters<typeof certCard>[0]) => openCard(certCard(c, lang)), [openCard, lang]);

  /* The terminal needs the cursor released to take keystrokes, same as a card,
     but it stays in the room rather than opening an overlay. */
  const enterTerminal = useCallback(() => {
    setTerminalActive(true);
    controlsRef.current?.unlock();
  }, []);
  /* Every way out but Esc re-locks, so the visitor is straight back in the
     room. requestPointerLock needs transient user activation: a click, E or
     Enter carry it, Esc never does, so the Esc paths leave the lock to the next
     click. Touch has no pointer lock to ask for. */
  const relock = useCallback(() => {
    if (!coarse) controlsRef.current?.lock();
  }, [coarse]);
  /* Asked for while the tunnel still covers the screen: once the server's canvas
     is gone the lock is gone with it, and there is no key press left to carry. */
  useEffect(() => {
    if (where === "out") relock();
  }, [where, relock]);
  const exitTerminal = useCallback(() => {
    setTerminalActive(false);
    relock();
  }, [relock]);

  /* Released on the way in like a card, so the feed's button can be clicked. */
  const watchCamera = useCallback(() => {
    setWatching(true);
    controlsRef.current?.unlock();
  }, []);
  const stopWatching = useCallback(() => {
    setWatching(false);
    relock();
  }, [relock]);

  /* Zoomed onto the printer's screen: released so its buttons take clicks,
     re-locked on the way out like a card. */
  const openPrinter = useCallback(() => {
    setPrinterOpen(true);
    controlsRef.current?.unlock();
  }, []);
  const closePrinter = useCallback(() => {
    setPrinterOpen(false);
    relock();
  }, [relock]);

  const openLights = useCallback(() => {
    setLightsOpen(true);
    setLightsFound(true);
    controlsRef.current?.unlock();
  }, []);
  const closeLights = useCallback(() => {
    setLightsOpen(false);
    relock();
  }, [relock]);

  /* The desk computer: released like the printer so its desktop takes clicks. */
  const enterDesktop = useCallback(() => {
    setDesktopActive(true);
    controlsRef.current?.unlock();
  }, []);
  const exitDesktop = useCallback(() => {
    setDesktopActive(false);
    relock();
  }, [relock]);

  const sleep = useSleep(seated === "bed", reduced);
  const armSleep = sleep.arm;
  const sitDown = useCallback(
    (seat: SeatId) => {
      if (seat === "bed") armSleep();
      setSeated(seat);
    },
    [armSleep],
  );
  /* Reached by every interact that hit nothing, not only the ones made while
     seated. That is fine and is why it is written as a plain set rather than a
     toggle: standing when already standing is a no-op React bails out of, and
     an empty press should never be able to seat someone who was not aiming at
     the chair. */
  const standUp = useCallback(() => setSeated(null), []);

  /* The intro ignores Esc, so whatever enters can carry the lock. */
  const enterRoom = useCallback(() => {
    setIntroOpen(false);
    relock();
  }, [relock]);

  /* Walking out of the door leaves the room. Uses the router rather than
     window.location so it is a client navigation like any other nav link —
     the visitor lands on the site proper, not on a full page reload.
     The pointer is released first: leaving with the pointer still locked
     drops you onto the front page unable to move the mouse. */
  const exitRoom = useCallback(() => {
    controlsRef.current?.unlock();
    router.push(home);
  }, [router, home]);

  /* Re-locks; see `relock`. */
  const closeCard = useCallback(() => {
    setCard(null);
    relock();
  }, [relock]);

  /* A floor on how briefly the loading screen can exist. On a warm cache the
     room is ready in well under a second, and a bar that flashes to 100 and
     vanishes reads as a glitch rather than as loading. */
  useEffect(() => {
    const t = setTimeout(() => setFloorDone(true), 900);
    return () => clearTimeout(t);
  }, []);

  /* The room counts as ready the moment it actually is; on desktop the intro
     then holds the visitor until they press something. Both conditions matter: `sceneReady` is the Suspense boundary resolving,
     which is the real signal, and the floor keeps the transition legible. */
  useEffect(() => {
    if (compiled && floorDone) {
      const t = setTimeout(() => setPhase("exploring"), 260);
      return () => clearTimeout(t);
    }
  }, [compiled, floorDone]);

  const onSceneReady = useCallback(() => setSceneReady(true), []);
  const onSceneCompiled = useCallback(() => setCompiled(true), []);

  /* The bar cannot show real progress and also wait on the floor, so it shows
     whichever is further behind. It never goes backwards. */
  const shownProgress = sceneReady ? 100 : Math.min(progress, 96);

  // Esc closes an open card. PointerLockControls already owns Esc for
  // releasing the cursor, but the cursor is deliberately released while a card
  // is up, so Esc has nothing else to do and closing is what you expect.
  useEffect(() => {
    if (!card && !terminalActive && !watching && !printerOpen && !desktopActive) return;
    const onKey = (e: KeyboardEvent) => {
      // E closes too, and carries the activation to re-lock; Esc cannot.
      if (e.code === "KeyE" && (watching || card || printerOpen || desktopActive)) {
        if (watching) stopWatching();
        else if (printerOpen) closePrinter();
        else if (desktopActive) exitDesktop();
        else closeCard();
        return;
      }
      if (e.code !== "Escape") return;
      if (!coarse) setFreeLook(true);
      if (watching) setWatching(false);
      else if (printerOpen) setPrinterOpen(false);
      else if (desktopActive) setDesktopActive(false);
      else if (card) setCard(null);
      else setTerminalActive(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, terminalActive, watching, printerOpen, desktopActive, coarse, closeCard, stopWatching, closePrinter, exitDesktop]);

  // H hides the keybind card, for people who want a clean look.
  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      // Same trap as the movement keys: `help` is the shell's most-typed
      // command and every `h` in it was toggling the keybind card.
      if (isTyping(e.target)) return;
      if (e.code === "KeyH") setShowBinds((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused]);

  // L opens the lights from anywhere in the room, and closes them.
  useEffect(() => {
    if (phase !== "exploring" || (paused && !lightsOpen)) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.repeat || e.metaKey || e.ctrlKey) return;
      if (e.code === "KeyL") {
        if (lightsOpen) closeLights();
        else openLights();
      } else if (lightsOpen && e.code === "Escape") {
        if (!coarse) setFreeLook(true);
        setLightsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, paused, lightsOpen, openLights, closeLights, coarse]);

  /* Konami code: the room goes disco for a while. Reduced motion gets the
     caption only; a flashing overlay is exactly what that setting refuses. */
  const [disco, setDisco] = useState(false);
  const [crashed, setCrashed] = useState(false);
  const crash = useCallback(() => setCrashed(true), []);
  const endCrash = useCallback(() => setCrashed(false), []);
  useEffect(() => {
    if (paused) return;
    let at = 0;
    let off: number | undefined;
    let hush: number | undefined;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      at = e.code === KONAMI[at] ? at + 1 : e.code === KONAMI[0] ? 1 : 0;
      if (at < KONAMI.length) return;
      at = 0;
      if (!reduced) setDisco(true);
      setCaption(t.cheat);
      window.clearTimeout(off);
      window.clearTimeout(hush);
      off = window.setTimeout(() => setDisco(false), 20000);
      hush = window.setTimeout(() => setCaption(null), 3000);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(off);
      window.clearTimeout(hush);
    };
  }, [paused, reduced, t]);

  // Hide the site chrome and lock scrolling while the room owns the viewport.
  useEffect(() => {
    document.body.classList.add("place-immersive");
    return () => document.body.classList.remove("place-immersive");
  }, []);

  const data: PanelProps = useMemo(
    () => ({ status, feed, stale, ok, nodes, argocd }),
    [status, feed, stale, ok, nodes, argocd],
  );

  useEffect(() => {
    const c = controlsRef.current;
    if (!c) return;
    const onLock = () => {
      setLocked(true);
      setFreeLook(false);
    };
    const onUnlock = () => setLocked(false);
    c.addEventListener("lock", onLock);
    c.addEventListener("unlock", onUnlock);
    return () => {
      c.removeEventListener("lock", onLock);
      c.removeEventListener("unlock", onUnlock);
    };
  }, [phase]);

  const feedTone =
    feed === "snapshot" || stale ? ACCENT.amber : ok ? ACCENT.green : ACCENT.amber;
  const feedLabel =
    feed === "loading"
      ? t.checking
      : feed === "snapshot"
        ? t.snapshot
        : stale
          ? t.stale
          : ok
            ? t.operational
            : t.degraded;

  /* No WebGL, no room. Checked before everything else because it is the one
     condition with no version of this page that works — the touch gate below
     offers a choice, this one only explains. The site proper carries every
     section the room does, which is what makes saying so honest rather than
     an apology. */
  if (!WEBGL_OK) {
    return (
      <Notice
        title={t.noWebglTitle}
        body={t.noWebglBody}
      >
        <Link href={home} className={NOTICE_BUTTON}>
          {t.goToSite}
        </Link>
      </Notice>
    );
  }

  /* Replaces the room rather than covering it, which is what takes the Canvas
     out of the tree — see ContextGuard for why re-rendering it instead takes
     the whole page down with it. */
  if (contextLost) {
    return (
      <Notice
        title={t.lostTitle}
        body={t.lostBody}
      >
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={NOTICE_BUTTON}
        >
          {t.reload}
        </button>
        <Link href={home} className={NOTICE_LINK}>
          {t.goToSiteInstead}
        </Link>
      </Notice>
    );
  }

  /* The one screen a phone visitor sees before anything heavy loads.
     Two honest facts and two ways out: the room costs real bandwidth (no CDN
     in front of it, so every megabyte comes off a home uplink), and the site
     proper has all of the same content. Nobody arrives here by accident —
     /place is a nav link — so this asks rather than redirects. */
  if (coarse && !entered) {
    return (
      <Notice
        title={t.touchTitle}
        body={t.touchBody}
      >
        <button
          type="button"
          onClick={() => {
            // The module-scope preload skipped touch, so kick it here. Both
            // are cache-backed, so this stays the overlap it is on desktop
            // rather than a second round of fetches.
            preloadRoom();
            setEntered(true);
          }}
          className={NOTICE_BUTTON}
        >
          {t.enter}
        </button>
        <Link href={home} className={NOTICE_LINK}>
          {t.goToSiteInstead}
        </Link>
      </Notice>
    );
  }

  return (
    <div className="fixed inset-0 z-[200] bg-[#04070a]">
      {/* While watching, the screens' DOM layers are hidden: they are placed
          for the visitor's eye, not the camera's. */}
      <div
        id="place-lock-target"
        className={cn("absolute inset-0 z-0", watching && "room-cctv")}
        style={watching ? { ...sleep.canvasStyle, filter: "grayscale(1) contrast(1.15)" } : sleep.canvasStyle}
      >
        {!stowed && (
        <Canvas
          camera={{ fov: 72, near: 0.1, far: 60, position: at(4.4, 1.5, 5.2) }}
          /* PCF, set explicitly: "soft" asks for PCFSoftShadowMap, which three.js
             r185 no longer has and replaces with PCF plus a warning. */
          shadows="percentage"
          /* The largest cost in the scene is pixels, so this is what gives way
             on a slow machine. See Sharpness. */
          dpr={[1, SHARPNESS[sharpness]]}
          frameloop={compiled && (!away || returning) && !(introOpen && warm) ? "always" : "never"}
          gl={{
            antialias: false, // the composer multisamples instead
            powerPreference: "high-performance",
            // the ToneMapping effect owns this; leaving it on here double-applies
            toneMapping: THREE.NoToneMapping,
          }}
          /* Reading each shader's error log makes the browser finish compiling
             it on the spot, one at a time, which blocks the loading screen. */
          onCreated={({ gl }) => {
            gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
          }}
        >
          {/* Re-provided: the Canvas is its own React root. */}
          <RoomLangContext value={lang}>
          <WayInContext value={wayIn}>
          <Scene
            data={data}
            source={source}
            phase={phase}
            reduced={reduced}
            onSceneReady={onSceneReady}
            onSceneCompiled={onSceneCompiled}
            controlsRef={controlsRef}
            interacting={phase === "exploring"}
            onPrompt={setPrompt}
            onCaption={setCaption}
            shelf={shelf}
            career={career}
            onInspect={openHardware}
            onOpenBook={openBook}
            onOpenCert={openCert}
            onOpenCard={openCard}
            onExitRoom={exitRoom}
            watching={watching}
            onWatchCamera={watchCamera}
            onOpenPrinter={openPrinter}
            printerOpen={printerOpen}
            onClosePrinter={closePrinter}
            freeLook={freeLook}
            desktopActive={desktopActive}
            onDesktopEnter={enterDesktop}
            onDesktopExit={exitDesktop}
            terminalActive={terminalActive}
            onTerminalEnter={enterTerminal}
            onTerminalExit={exitTerminal}
            onCrash={crash}
            remoteHand={remoteHand}
            tv={tv}
            paused={paused}
            lights={lights}
            onToggleLight={toggleLight}
            coarse={coarse}
            touchMove={touchMove}
            seated={seated}
            onSit={sitDown}
            onStand={standUp}
            visitor={sleep.visitor}
            dragging={sleep.dragging}
            pulled={pull !== "idle"}
            spotRef={spot}
          />
          </WayInContext>
          <Pull state={pull} reduced={reduced} spotRef={spot} onDone={onPulled} />
          <WorldMatrices />
          {sharpness < SHARPNESS.length - 1 && <Sharpness onSlow={() => setSharpness((s) => s + 1)} />}
          {process.env.NODE_ENV !== "production" && <BakeHook />}
          <WallCull />
          <ContextGuard onLost={onContextLost} />
          </RoomLangContext>
        </Canvas>
        )}
      </div>

      {disco && <div aria-hidden className="room-disco pointer-events-none absolute inset-0 z-[5]" />}
      {crashed && <FakeCrash onDone={endCrash} />}

      {/* vignette + grade, sells the "camera in a dark room" look */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(ellipse at 50% 52%, transparent 42%, rgba(0,0,0,0.55) 100%)",
        }}
      />

      {/* persistent status line */}
      <div className="pointer-events-none absolute left-6 top-6 z-20 font-mono text-xs max-sm:right-20">
        {/* The room's one lit point: live cluster state, and nothing else in
            the frame spends green. A dot, not a glow — nothing emits here. */}
        <div className="flex items-center gap-2.5">
          <span className="h-[3px] w-[3px] rounded-full" style={{ background: feedTone }} />
          <span style={{ color: feedTone, textShadow: "0 0 8px rgba(0,0,0,0.95)" }}>{feedLabel}</span>
          <span className="text-fg-3 max-sm:hidden" style={{ textShadow: "0 0 8px rgba(0,0,0,0.95)" }}>
            · genesis · oslo
          </span>
        </div>
      </div>

      {/* The touch controls in words. Narrow and wrapped, so they never run into the centred hint. */}
      {coarse && phase === "exploring" && !paused && !seated && (
        <p
          className="pointer-events-none absolute bottom-6 right-6 z-20 max-w-[14rem] text-right font-mono text-[10px] leading-relaxed text-fg-3 max-sm:max-w-[46vw]"
          style={{ textShadow: "0 0 8px rgba(0,0,0,0.95)" }}
        >
          {t.touchDrag}
          <br />
          {t.touchMarkers}
          <br />
          {t.touchTap}
        </p>
      )}

      {/* exit */}
      <Link
        href={home}
        className="focus-ring absolute right-6 top-6 z-20 font-mono text-xs text-fg-3 transition-colors hover:text-fg"
        style={{ textShadow: "0 0 8px rgba(0,0,0,0.95)" }}
      >
        {t.exit}
      </Link>

      {phase === "exploring" && !introOpen && !watching && (
        <LightsButton open={lightsOpen} fresh={!lightsFound} touch={coarse} onClick={lightsOpen ? closeLights : openLights} />
      )}
      {lightsOpen && <LightPanel lights={lights} onChange={setLights} onClose={closeLights} touch={coarse} />}

      {watching && (
        <CctvOverlay model={HOUSE.camera.model} where={t.tvBench} touch={coarse} onExit={stopWatching} />
      )}

      <SleepOverlay lid={sleep.lid} asleep={sleep.asleep} blast={sleep.blast} shout={sleep.shout} reduced={reduced} />

      {phase === "exploring" && !paused && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <Crosshair active={prompt !== null} />
          <InteractPrompt prompt={prompt} touch={coarse} />
          {/* Both occupy the same spot under the crosshair, so a live prompt
              wins: while seated and looking at the shell the useful line is
              "open the terminal", not the way out of a chair. */}
          {seated && prompt === null && <SeatedHint caption={SEAT_LABELS[lang][seated]} touch={coarse} />}
          {/* Every bind on that card is a key, and touch has no keyboard —
              it would sit under the walk stick advertising controls that do
              not exist. The touch hint bottom-right says the equivalent. */}
          {!coarse && <Keybinds visible={showBinds} />}
        </div>
      )}

      <InfoPanel card={card} onClose={closeCard} touch={coarse} />

      {caption && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 z-20 -translate-x-1/2 max-sm:bottom-[288px]">
          <LeaderLabel caption={caption} />
        </div>
      )}

      {/* Up for as long as the remote is in hand, apart from the caption slot,
          which every other passing line takes over. */}
      {holdingRemote && (
        /* On a dark plate: the line sits over whatever is in front of the
           visitor, often the lit rug or the hand, and bare grey text vanishes
           there. Solid, not blurred; see LeaderLabel. */
        <div className="pointer-events-none absolute bottom-40 left-1/2 z-20 flex -translate-x-1/2 items-center gap-4 whitespace-nowrap rounded-[2px] bg-black/65 px-4 py-2 font-mono text-xs text-fg max-sm:bottom-[340px]">
          <span className="text-fg-2">{t.holdingRemote}</span>
          <span className="flex items-center gap-2">
            <Kbd className={KEY}>E</Kbd> {t.remoteNext}
          </span>
          <span className="flex items-center gap-2">
            <Kbd className={KEY}>Q</Kbd> {t.remotePutDown}
          </span>
          <span className="flex items-center gap-2">
            <Kbd className={KEY}>T</Kbd> {t.remoteThrow}
          </span>
          {tvChannel === SNAKE_CHANNEL && (
            <span className="flex items-center gap-2">
              <Kbd className={KEY}>P</Kbd> {playingSnake ? t.snakePlaying : t.snakePlay}
            </span>
          )}
        </div>
      )}

      {/* Stays mounted and fades rather than unmounting, so the room is already
          rendering behind it as it goes. pointer-events-none throughout, which
          is what lets the very first click land on the canvas and take the
          pointer lock instead of being eaten by an overlay. */}
      {coarse ? (
        <LoadingScreen
          progress={shownProgress}
          done={phase === "exploring"}
          stage={sceneReady ? "building" : progress >= 100 ? "assets" : "code"}
        />
      ) : (
        <RoomIntro
          progress={shownProgress}
          ready={phase === "exploring"}
          entered={!introOpen}
          onEnter={enterRoom}
        />
      )}

      {/* A hint, not a gate.
          Pointer lock cannot be taken without a user gesture, and the click on
          the nav link that got us here does not carry across the navigation —
          so mouse-look genuinely needs one click and there is no way around it.
          WASD works immediately, which is why this is a line of text in the
          corner rather than the modal that used to sit here: the visitor is in
          the room and moving, and the click buys them the mouse when they want
          it. Not shown while a card is open, which releases the pointer on
          purpose. */}
      {phase === "exploring" && !locked && !coarse && !paused && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-30 -translate-x-1/2 max-sm:bottom-14 max-sm:left-6 max-sm:translate-x-0">
          <p
            className="font-mono text-[11px] text-fg-3"
            style={{ textShadow: "0 0 8px rgba(0,0,0,0.95)" }}
          >
            {freeLook ? t.clickLock : t.clickLook}
            {t.clickRest}
          </p>
        </div>
      )}

      {/* Touch walk stick. It drops away while a card or the terminal has focus,
          where it would sit on top of the panel. */}
      {/* The stick goes while seated too: the chair switches walking off, and a
          joystick that visibly does nothing reads as the room having broken
          rather than as the chair holding you. */}
      {coarse && phase === "exploring" && !paused && !seated && (
        <TouchStick move={touchMove} />
      )}
    </div>
  );
}
