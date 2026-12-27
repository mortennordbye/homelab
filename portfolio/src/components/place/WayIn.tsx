"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sheet, texture } from "@/components/materials/paint";
import { at } from "./flat";
import { Traces } from "./server/Traces";
import { NO_MERGE } from "./StaticMerge";

/** The two places outside the flat. */
export type Trip = "server" | "forest";

/** What the bench and the wardrobe may ask of the room. Set up by PlaceScene. */
export const WayInContext = createContext<{
  /** Someone came up to the way in. */
  near: (to: Trip) => void;
  enter: (to: Trip) => void;
  touch: boolean;
  reduced: boolean;
}>({ near: () => {}, enter: () => {}, touch: false, reduced: false });

/** The front of the machine that lets people in, in the world. +z points out of it. */
export const MOUTH = new THREE.Object3D();
export type PullState = "idle" | "in" | "out";

const PANEL = { w: 0.029, h: 0.054, y: -0.0605 };
const FOV = 72,
  WIDE = 122;

/** Its perforated front, lit from inside. */
function honeycomb() {
  const [c, g] = sheet(256, 480);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 256, 480);
  for (let j = 0; j < 14; j++)
    for (let i = 0; i < 9; i++) {
      const x = i * 32 + (j % 2 ? 16 : 0),
        y = j * 36 + 6,
        hot = 1 - Math.hypot(x - 128, (y - 240) * 0.55) / 230;
      g.fillStyle = `rgba(255,${150 + hot * 70},${60 + hot * 90},${0.35 + hot * 0.65})`;
      g.beginPath();
      for (let k = 0; k < 6; k++)
        g.lineTo(x + Math.sin((k * Math.PI) / 3) * 15, y + Math.cos((k * Math.PI) / 3) * 15);
      g.fill();
    }
  return texture(c, true);
}
function glow() {
  const [c, g] = sheet(128);
  const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, "rgba(255,170,80,1)");
  q.addColorStop(0.4, "rgba(255,140,50,0.35)");
  q.addColorStop(1, "rgba(255,120,40,0)");
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
  return texture(c, true);
}

const DUST = {
  vertexShader: `attribute vec4 seed; uniform float uTime, uOn; varying float vA;
    void main(){ float t = fract(uTime * (0.16 + seed.w * 0.16) + seed.w * 7.0); float k = t * t * t;
      vec3 p = mix(seed.xyz, vec3(0.0, ${PANEL.y.toFixed(4)}, 0.01), k); float a = seed.w * 40.0 + t * 7.0; p.xy += vec2(cos(a), sin(a)) * 0.05 * (1.0 - k) * t;
      vA = uOn * smoothstep(0.0, 0.25, t) * (0.35 + k * 1.6); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(5.5 / -m.z, 1.5, 9.0); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.68, 0.34) * 2.2, smoothstep(0.5, 0.05, d) * vA); }`,
};

/** No lamp in here: one more light costs every pixel in the flat.
 *  What makes this one of the three machines the one to look at. Sits at the
 *  machine's own origin; `onNear` runs when someone comes up to the bench. */
export function Lure({ depth, onNear }: { depth: number; onNear: () => void }) {
  const comb = useMemo(() => honeycomb(), []),
    halo = useMemo(() => glow(), []);
  const panel = useRef<THREE.MeshBasicMaterial>(null),
    spill = useRef<THREE.MeshBasicMaterial>(null),
    dust = useRef<THREE.ShaderMaterial>(null);
  const { reduced } = useContext(WayInContext);
  const told = useRef(false);
  const seeds = useMemo(() => {
    const g = new THREE.BufferGeometry(),
      n = 150,
      s = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => {
        const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      s.set([(r(1) - 0.35) * 1.1, r(2) * 0.75 - 0.1, 0.35 + r(3) * 0.75, r(4)], i * 4);
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("seed", new THREE.BufferAttribute(s, 4));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uOn: { value: 0 } }), []);
  const here = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock, camera }, dt) => {
    const near = MOUTH.getWorldPosition(here).distanceTo(camera.position) < 2.25;
    if (near && !told.current) {
      told.current = true;
      onNear();
    }
    const t = clock.elapsedTime,
      beat = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(t * (near ? 3.1 : 1.7)),
      power = (near ? 1.25 : 0.8) * (0.55 + beat * 0.45);
    panel.current!.color.setScalar(power * 2.3);
    spill.current!.opacity = power * 0.7;
    const u = dust.current?.uniforms;
    if (!u) return;
    u.uTime.value = t;
    u.uOn.value += ((near ? 1 : 0) - u.uOn.value) * Math.min(1, dt * 1.6);
  });
  return (
    <group position={[0, 0, depth / 2]} userData={NO_MERGE}>
      <primitive object={MOUTH} position={[0, PANEL.y, 0.004]} />
      <mesh position={[0, PANEL.y, 0.0035]} raycast={() => null}>
        <planeGeometry args={[PANEL.w, PANEL.h]} />
        <meshBasicMaterial ref={panel} map={comb} />
      </mesh>
      {/* the light on the floor in front of the bench */}
      <mesh position={[0, -0.2065, 0.26]} rotation-x={-Math.PI / 2} raycast={() => null}>
        <planeGeometry args={[0.95, 0.62]} />
        <meshBasicMaterial
          ref={spill}
          map={halo}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {!reduced && (
        <points geometry={seeds} frustumCulled={false} raycast={() => null}>
          <shaderMaterial
            ref={dust}
            args={[{ ...DUST, uniforms }]}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}
    </group>
  );
}

/** Light that runs along the floor to the bench. Plan metres. */
const plan = (p: [number, number][]) =>
  p.map(([x, z]) => {
    const q = at(x, 0, z);
    return [q[0], q[2]] as [number, number];
  });
const THREADS = [0, 1, 2].map((i) => {
  const o = i * 0.035;
  return plan([
    [3.9, 4.55 + o],
    [1.12 + o, 4.55 + o],
    [0.6 + o, 4.03 + o * 0.6],
    [0.6 + o, 2.5 + o * 0.4],
    [0.5, 2.21 + (i - 1) * 0.012],
  ]);
});
export function Threads() {
  const { reduced } = useContext(WayInContext);
  return (
    <group userData={NO_MERGE}>
      <Traces routes={THREADS} width={0.007} bare still={reduced} />
    </group>
  );
}

/** Where the visitor stood when they went in. */
export type Spot = { pos: THREE.Vector3; quat: THREE.Quaternion };

/** Drags the camera into the machine, and puts it back where it was. With
 *  reduced motion the camera stays put and the fade does the work. */
export function Pull({
  state,
  reduced,
  spotRef,
  onDone,
}: {
  state: PullState;
  reduced: boolean;
  spotRef: React.RefObject<Spot | null>;
  onDone: () => void;
}) {
  const get = useThree((s) => s.get);
  const run = useRef<(Spot & { t: number }) | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (state === "idle") return;
    const { camera } = get();
    if (state === "in") spotRef.current = { pos: camera.position.clone(), quat: camera.quaternion.clone() };
    if (reduced) return done.current();
    run.current = { t: 0, ...spotRef.current! };
  }, [state, reduced, spotRef, get]);
  useFrame(({ camera }, raw) => {
    const r = run.current;
    if (state === "idle" || reduced || !r || r.t >= 1) return;
    const cam = camera as THREE.PerspectiveCamera,
      dt = Math.min(raw, 0.05);
    r.t = Math.min(1, r.t + dt / (state === "in" ? 1.75 : 1.25));
    const hold = 0.24;
    // 0 is where the visitor stood, 1 is through the front.
    const wind = state === "in" ? Math.min(1, r.t / hold) : 0;
    const s = state === "in" ? Math.pow(Math.max(0, (r.t - hold) / (1 - hold)), 2.6) : Math.pow(1 - r.t, 3);
    const mouth = MOUTH.getWorldPosition(new THREE.Vector3()),
      out = MOUTH.getWorldDirection(new THREE.Vector3());
    const end = mouth.clone().addScaledVector(out, 0.011),
      mid = mouth
        .clone()
        .addScaledVector(out, 0.75)
        .add(new THREE.Vector3(0, 0.12, 0));
    const p = new THREE.QuadraticBezierCurve3(r.pos, mid, end).getPoint(s);
    const face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(end, mouth, cam.up));
    const aim = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, mouth, cam.up));
    const shake = Math.sin(r.t * 90) * 0.0035 * wind * (1 - s);
    cam.position.copy(p).addScaledVector(cam.up, shake);
    cam.quaternion
      .copy(r.quat)
      .slerp(
        s > 0.9 ? face : aim,
        THREE.MathUtils.smoothstep(state === "in" ? r.t : s, 0.02, state === "in" ? 0.62 : 0.5),
      );
    if (state === "in") cam.rotateZ(Math.sin(s * Math.PI) * 0.16);
    cam.fov = FOV - wind * (1 - s) * 7 + s * (WIDE - FOV);
    cam.near = r.t < 1 || state === "in" ? 0.004 : 0.1;
    if (r.t >= 1 && state === "out") {
      cam.position.copy(r.pos);
      cam.quaternion.copy(r.quat);
      cam.fov = FOV;
    }
    cam.updateProjectionMatrix();
    if (r.t >= 1) done.current();
  });
  return null;
}
