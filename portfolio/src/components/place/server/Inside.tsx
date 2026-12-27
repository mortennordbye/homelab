"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { StudyEnvironment } from "@/components/materials/StudyEnvironment";
import { Kbd } from "@/components/primitives/Kbd";
import { useReducedMotion } from "@/lib/reduced-motion";
import type { MoveInput } from "../FirstPerson";
import { useInfraFeed, useProjectRepos } from "../feed";
import { Crosshair, InfoPanel, InteractPrompt, type InfoCard } from "../Hud";
import { useRoomLang } from "../lang";
import "../light/skipUnlit";
import { SHARPNESS, Sharpness } from "../Sharpness";
import { StaticMerge } from "../StaticMerge";
import { TouchLook, TouchStick } from "../Touch";
import { pick, type Item } from "./aim";
import { Callouts } from "./Callout";
import { Chassis, View } from "./Chassis";
import { Exit } from "./Exit";
import { ServerContext, specOf, type ServerData } from "./facts";
import { START } from "./layout";
import { Memory } from "./Memory";
import { Ports, Sleepers } from "./Ports";
import { Fan, Processor } from "./Processor";
import { Dust, Small } from "./Small";
import { SpecPanel } from "./SpecPanel";
import { text } from "./text";
import { Traces } from "./Traces";
import { Walk, lock } from "./Walk";

/** Copper under the mask, with the traffic running in it. */
const ROUTES: [number, number][][] = [
  // From the landing, round the processor and out.
  [
    [1.95, -2.4],
    [1.95, -24.6],
    [6.3, -28.95],
    [6.3, -43.2],
    [2.5, -47],
    [2.5, -49.9],
  ],
  [
    [-19, -30],
    [-9, -30],
    [-5, -31],
  ],
  [
    [-19, -31],
    [-9.4, -31],
    [-5, -32],
  ],
  [
    [-19, -29],
    [-8.6, -29],
    [-5, -30],
  ],
  ...[-1.5, -1.1, -0.7, 0.7, 1.1, 1.5].map(
    (x) =>
      [
        [x, -2.4],
        [x, -27],
      ] as [number, number][],
  ),
  [
    [-3, -36],
    [-3, -38],
    [-5, -40],
  ],
  [
    [-2.4, -36],
    [-2.4, -38.4],
    [-5, -41],
  ],
  [
    [5, -31],
    [9, -31],
    [11, -33],
    [11, -46],
  ],
  [
    [5, -32],
    [8.6, -32],
    [10.4, -33.8],
    [10.4, -46],
  ],
  [
    [5, -30],
    [14, -30],
    [17, -27],
    [17, -8],
  ],
];

const SHADE = { textShadow: "0 0 8px rgba(0,0,0,0.95)" };
const BUTTON = "focus-ring absolute top-6 z-20 font-mono text-xs text-fg-2 transition-colors hover:text-fg";
const TAP = "rounded-full border border-snow/25 bg-black/55 px-4 py-3";

/** Compiles the scene in the background, then says when it has drawn. */
function Ready({ onCompiled, onDrawn }: { onCompiled: () => void; onDrawn: () => void }) {
  const get = useThree((s) => s.get);
  const frames = useRef(0);
  useEffect(() => {
    let mounted = true;
    const { gl, scene, camera } = get();
    const target = new THREE.WebGLRenderTarget(1, 1);
    const before = gl.getRenderTarget();
    gl.setRenderTarget(target);
    const work = gl.compileAsync(scene, camera);
    gl.setRenderTarget(before);
    void work.finally(() => {
      target.dispose();
      if (mounted) onCompiled();
    });
    return () => {
      mounted = false;
    };
  }, [get, onCompiled]);
  useFrame(() => {
    if (++frames.current === 4) onDrawn();
  });
  return null;
}

/** Nothing in here that casts a shadow moves once the lamps have come on. */
function StillShadows() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { shadowMap } = get().gl;
    shadowMap.autoUpdate = false;
    const id = setInterval(() => (shadowMap.needsUpdate = true), 250);
    const stop = setTimeout(() => clearInterval(id), 3000);
    return () => {
      clearInterval(id);
      clearTimeout(stop);
    };
  }, [get]);
  return null;
}

function OnContextLost({ run }: { run: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener("webglcontextlost", run);
    return () => el.removeEventListener("webglcontextlost", run);
  }, [gl, run]);
  return null;
}

/** Without this the pass draws every see-through thing a second time. */
type AO = { configuration: { autoDetectTransparency?: boolean; transparencyAware: boolean } };
const plainAO = (pass: unknown) => {
  if (!pass) return;
  const c = (pass as AO).configuration;
  c.autoDetectTransparency = false;
  c.transparencyAware = false;
};

/** The inside of the server, from the end of the tunnel to the way home. */
export default function Inside({
  go,
  onDrawn,
  home,
}: {
  /** The tunnel is gone. */
  go: boolean;
  onDrawn: () => void;
  home: () => void;
}) {
  const lang = useRoomLang();
  const t = text[lang];
  const reduced = useReducedMotion();
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const { status, feed, stale } = useInfraFeed();
  const projects = useProjectRepos();
  const data = useMemo<ServerData>(
    () => ({
      lang,
      t: text[lang],
      spec: specOf(lang),
      status: feed === "live" ? status : null,
      fresh: feed === "live" && !stale,
      projects,
    }),
    [lang, status, feed, stale, projects],
  );

  const [compiled, setCompiled] = useState(false);
  const onCompiled = useCallback(() => setCompiled(true), []);
  const [sharpness, setSharpness] = useState(coarse ? 3 : 2);
  const [landed, setLanded] = useState(false);
  const onLand = useCallback(() => setLanded(true), []);
  const [aim, setAim] = useState<Item | null>(null);
  const [card, setCard] = useState<InfoCard | null>(null);
  // It would cover half of a phone.
  const [specs, setSpecs] = useState(!coarse);
  const move = useRef<MoveInput>({ x: 0, y: 0 });
  const frame = useRef<HTMLDivElement>(null);

  const use = useCallback((item: Item | null) => {
    const next = item?.use();
    if (!next) return;
    setCard(next);
    // A card is a page with a link in it, so it needs the cursor.
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);
  const close = useCallback(() => {
    setCard(null);
    const canvas = frame.current?.querySelector("canvas");
    if (canvas && !coarse) lock(canvas);
  }, [coarse]);
  const tap = useCallback(
    (ndc: THREE.Vector2, camera: THREE.Camera) => {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const middle = ndc.length() < 0.35;
      use(pick(ray.ray.origin, ray.ray.direction, middle ? 0.9 : 0.96));
    },
    [use],
  );

  useEffect(() => {
    if (!go) return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey) return;
      if (e.code === "KeyQ") home();
      else if (card && e.code === "KeyE") close();
      // Esc cannot take the lock back, so the next click does.
      else if (card && e.code === "Escape") setCard(null);
      else if (!card && e.code === "KeyI") setSpecs((v) => !v);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, card, close, home]);

  const walking = go && landed && !card;
  return (
    <ServerContext value={data}>
      <div ref={frame} data-testid="server" className="fixed inset-0 z-[210] touch-none bg-[#0a100d]">
        <Canvas
          frameloop={compiled ? "always" : "never"}
          shadows="percentage"
          dpr={[1, SHARPNESS[sharpness]]}
          camera={{ fov: 72, near: 0.05, far: 140, position: START }}
          gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }}
          onCreated={({ gl }) => {
            gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
          }}
        >
          <ServerContext value={data}>
            <color attach="background" args={["#0a100d"]} />
            <fog attach="fog" args={["#0a100d", 16, 120]} />
            <Suspense fallback={null}>
              <StudyEnvironment scale={12} />
              <hemisphereLight args={["#a9bcc4", "#2c5444", 1]} />
              <StaticMerge>
                <Chassis />
                <Memory />
                <Processor />
                <Ports />
                <Exit home={home} />
              </StaticMerge>
              <View />
              <Traces routes={ROUTES} />
              <Fan />
              <Callouts />
              <Sleepers />
              <Small />
              <Dust />
              {FILL.map(([x, z]) => (
                <pointLight
                  key={z + x}
                  position={[x, 7, z]}
                  intensity={42}
                  distance={22}
                  decay={1.6}
                  color="#b9d0dc"
                />
              ))}
              <mesh position={[0, 2.75, -0.16]}>
                <sphereGeometry args={[0.13, 28, 20]} />
                <meshStandardMaterial color="#e9dfcc" emissive="#ffdcae" emissiveIntensity={1.1} />
              </mesh>
              <pointLight position={[0, 2.7, -0.7]} intensity={7} distance={8} decay={1.6} color="#ffd3a0" />
              <StillShadows />
              <EffectComposer multisampling={0} enableNormalPass={false}>
                <N8AO
                  ref={plainAO}
                  aoRadius={0.55}
                  intensity={2.6}
                  distanceFalloff={0.9}
                  color="#2b2a26"
                  halfRes
                  aoSamples={6}
                />
                <Bloom intensity={0.42} luminanceThreshold={0.92} luminanceSmoothing={0.26} mipmapBlur />
                <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                <Vignette offset={0.34} darkness={0.28} />
                <SMAA />
              </EffectComposer>
              <Ready onCompiled={onCompiled} onDrawn={onDrawn} />
            </Suspense>
            <Walk
              go={go}
              fly={!reduced}
              paused={card !== null}
              move={move}
              onLand={onLand}
              onOut={home}
              onAim={setAim}
              onUse={use}
            />
            <TouchLook enabled={coarse && walking} onTap={tap} />
            <OnContextLost run={home} />
            {compiled && sharpness < SHARPNESS.length - 1 && (
              <Sharpness key={sharpness} onSlow={() => setSharpness((s) => s + 1)} />
            )}
          </ServerContext>
        </Canvas>

        {go && (
          <>
            <button
              type="button"
              onClick={home}
              className={`${BUTTON} left-6 ${coarse ? TAP : ""}`}
              style={SHADE}
            >
              {!coarse && <Kbd className="mr-2">Q</Kbd>}
              {t.back}
            </button>
            {specs && <SpecPanel touch={coarse} />}
            <button
              type="button"
              aria-pressed={specs}
              onClick={() => setSpecs((v) => !v)}
              className={`${BUTTON} right-6 ${coarse ? TAP : ""}`}
              style={SHADE}
            >
              {!coarse && <Kbd className="mr-2">I</Kbd>}
              {t.hardware}
            </button>
          </>
        )}
        {go && !landed && (
          <p
            className="pointer-events-none absolute inset-x-0 bottom-6 z-20 text-center font-mono text-xs text-fg-2"
            style={SHADE}
          >
            {coarse ? t.tapSkip : t.skip}
          </p>
        )}
        {walking && (
          <div className="pointer-events-none absolute inset-0 z-20">
            <Crosshair active={aim !== null} />
            <InteractPrompt prompt={aim} touch={coarse} />
            {!coarse && (
              <p className="absolute bottom-6 left-6 font-mono text-[11px] text-fg-3" style={SHADE}>
                {t.controls}
              </p>
            )}
          </div>
        )}
        {walking && coarse && <TouchStick move={move} />}
        <InfoPanel card={card} onClose={close} touch={coarse} />
      </div>
    </ServerContext>
  );
}

const FILL = [
  [-14, -12],
  [14, -14],
  [16, -26],
];
