"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Kbd } from "@/components/primitives/Kbd";
import { useReducedMotion } from "@/lib/reduced-motion";
import type { MoveInput } from "../FirstPerson";
import { useRoomLang } from "../lang";
import { Walk, type Land } from "../server/Walk";
import { SHARPNESS, Sharpness } from "../Sharpness";
import { BUTTON, OnContextLost, Ready, SHADE, TAP } from "../stage";
import { TouchLook, TouchStick } from "../Touch";
import { EYE } from "../walking";
import { coatWalk } from "./coatWalk";
import { makeFjord, prepare, type Fjord } from "./fjord";
import { text } from "./text";
import { WARDROBE, WayBack } from "./WayBack";

/** How long the walk between the coats takes at least, in seconds: the first time, and after that. */
const SECONDS = [3.5, 2];
/** The walk slows down here when the fjord is not ready, and never gets past `HOLD`. */
const SLOW = 0.5,
  HOLD = 0.93;
let been = false;
export { prepare };
const nothing = () => {};

/** The walk between the coats. It draws in place of the fjord until that is ready. */
function CoatWalk({
  walking,
  ready,
  onDrawn,
  onEnd,
}: {
  walking: boolean;
  ready: boolean;
  onDrawn: () => void;
  onEnd: () => void;
}) {
  const walk = useMemo(() => coatWalk(), []);
  useEffect(() => () => walk.dispose(), [walk]);
  const at = useRef({ t: 0, frames: 0, hurry: false, done: false });
  useEffect(() => {
    if (!walking) return;
    const skip = (e: Event) => {
      if (!(e as KeyboardEvent).repeat) at.current.hurry = true;
    };
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [walking]);
  // A priority above 0 takes the drawing over from React Three Fiber.
  useFrame(({ gl, clock, size }, raw) => {
    const a = at.current;
    if (++a.frames === 3) onDrawn();
    if (walking && !a.done) {
      let v = 1 / SECONDS[been ? 1 : 0];
      if (ready && a.hurry) v *= 5;
      if (!ready && a.t > SLOW) v *= Math.max(0, (HOLD - a.t) / (HOLD - SLOW));
      a.t = Math.min(1, a.t + Math.min(raw, 0.05) * v);
      if (ready && a.t > 0.95) {
        a.done = true;
        been = true;
        onEnd();
      }
    }
    walk.frame(a.t, clock.elapsedTime, size.width / size.height);
    gl.render(walk.scene, walk.camera);
  }, 1);
  return null;
}

/** Makes the fjord while the visitor walks. */
function Maker({
  small,
  onMade,
  onFail,
}: {
  small: boolean;
  onMade: (f: Fjord) => void;
  onFail: () => void;
}) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    let mounted = true;
    let made: Fjord | undefined;
    const { gl, scene, camera } = get();
    camera.layers.enable(1);
    makeFjord(gl, small).then(
      (f) => {
        if (!mounted) return f.dispose();
        made = f;
        scene.environment = f.environment;
        scene.environmentIntensity = 1.25;
        onMade(f);
      },
      () => mounted && onFail(),
    );
    return () => {
      mounted = false;
      made?.dispose();
    };
  }, [get, small, onMade, onFail]);
  return null;
}

function Alive({ fjord, onDrawn }: { fjord: Fjord; onDrawn: () => void }) {
  const frames = useRef(0);
  // Before the walk moves the camera would be one frame late.
  useFrame(({ camera, clock }) => {
    fjord.frame(camera, clock.elapsedTime);
    if (++frames.current === 5) onDrawn();
  });
  return null;
}

/** The fjord behind the coats. */
export default function Outside({
  go,
  onDrawn,
  home,
}: {
  /** The dark is gone. */
  go: boolean;
  onDrawn: () => void;
  home: () => void;
}) {
  const t = text[useRoomLang()];
  const reduced = useReducedMotion();
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [fjord, setFjord] = useState<Fjord | null>(null);
  const [ready, setReady] = useState(false);
  const [there, setThere] = useState(false);
  /** The evening light covers the change from the coats to the fjord. */
  const [bright, setBright] = useState(false);
  const [sharpness, setSharpness] = useState(coarse ? 2 : 0);
  const move = useRef<MoveInput>({ x: 0, y: 0 });
  const onCompiled = useCallback(() => setReady(true), []);
  // On the way home already: a late "drawn" would call that off.
  const failed = useRef(false);
  const onFail = useCallback(() => {
    failed.current = true;
    home();
  }, [home]);
  const drawn = useCallback(() => {
    if (!failed.current) onDrawn();
  }, [onDrawn]);
  const onEnd = useCallback(() => setBright(true), []);
  const seen = useCallback(() => {
    setBright(false);
    if (reduced) drawn();
  }, [reduced, drawn]);

  useEffect(() => {
    if (!bright) return;
    const id = setTimeout(() => setThere(true), 260);
    return () => clearTimeout(id);
  }, [bright]);

  useEffect(() => {
    if (!go) return;
    const key = (e: KeyboardEvent) => {
      if (e.code === "KeyQ" && !e.repeat && !e.metaKey && !e.ctrlKey) home();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, home]);

  const land = useMemo<Land | null>(() => {
    if (!fjord) return null;
    const { x: X } = fjord.door;
    const { z: Z, w: W } = WARDROBE;
    const BODY = 0.2;
    const box = (x: number, z: number, cx: number, cz: number, hx: number, hz: number) =>
      Math.abs(x - X - cx) < hx + BODY && Math.abs(z - cz) < hz + BODY;
    return {
      start: [X, EYE, 0.45],
      yaw: -0.36,
      walk: 1.9,
      run: 6,
      fov: 62,
      canStand: (x, z) => {
        // Between the coats.
        if (Math.abs(x - X) < 0.32 && z > 0 && z < Z + 0.2) return true;
        if (box(x, z, 0, Z, W / 2, 0.29) || [-1, 1].some((s) => box(x, z, s * 0.66, 0.95, 0.11, 0.26)))
          return false;
        return fjord.canStand(x, z);
      },
      isOut: (x, z) => Math.abs(x - X) < 0.4 && z > Z - 0.32,
      ground: fjord.ground,
    };
  }, [fjord]);

  const here = there || (reduced && ready);
  return (
    <div data-testid="fjord" className="fixed inset-0 z-[210] touch-none bg-[#0d0908]">
      <Canvas
        shadows="percentage"
        dpr={[1, SHARPNESS[sharpness]]}
        camera={{ fov: 62, near: 0.08, far: 9000, position: [0, EYE, 0] }}
        gl={{ antialias: true, powerPreference: "high-performance", toneMappingExposure: 0.95 }}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        }}
      >
        <Maker small={coarse} onMade={setFjord} onFail={onFail} />
        {!here && (
          <CoatWalk
            walking={go}
            ready={ready && !reduced}
            onDrawn={reduced ? nothing : drawn}
            onEnd={onEnd}
          />
        )}
        {fjord && land && (
          <Suspense fallback={null}>
            <primitive object={fjord.root} />
            <group position={[fjord.door.x, fjord.ground(fjord.door.x, WARDROBE.z) - 0.06, 0]}>
              <WayBack />
            </group>
            <Ready onCompiled={onCompiled} onDrawn={nothing} />
            {here && (
              <>
                <Walk land={land} go paused={!go} move={move} onOut={home} />
                <Alive fjord={fjord} onDrawn={seen} />
                <EffectComposer multisampling={coarse ? 0 : 4} enableNormalPass={false}>
                  <Bloom intensity={0.3} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur />
                  <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                </EffectComposer>
              </>
            )}
          </Suspense>
        )}
        <TouchLook enabled={coarse && go && here} onTap={nothing} />
        <OnContextLost run={home} />
        {here && sharpness < SHARPNESS.length - 1 && (
          <Sharpness key={sharpness} onSlow={() => setSharpness((s) => s + 1)} />
        )}
      </Canvas>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 transition-opacity ease-out"
        style={{
          background: "radial-gradient(circle at 50% 60%, #ffe6b0, #ffb070 45%, #d98a90)",
          opacity: bright ? 1 : 0,
          transitionDuration: bright ? "240ms" : "1400ms",
        }}
      />
      {go && (
        <button
          type="button"
          onClick={home}
          className={`${BUTTON} left-6 ${coarse ? TAP : ""}`}
          style={SHADE}
        >
          {!coarse && <Kbd className="mr-2">Q</Kbd>}
          {t.back}
        </button>
      )}
      {go && here && !coarse && (
        <p
          className="pointer-events-none absolute bottom-6 left-6 z-20 font-mono text-[11px] text-fg-2"
          style={SHADE}
        >
          {t.controls}
        </p>
      )}
      {go && here && (
        <a
          href="https://www.kartverket.no/"
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-6 right-6 z-20 font-mono text-[11px] text-fg-2"
          style={SHADE}
        >
          {t.credit}
        </a>
      )}
      {go && here && coarse && <TouchStick move={move} />}
    </div>
  );
}
