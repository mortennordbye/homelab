"use client";

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cloth } from "@/components/materials/cloth";
import { lathe, noise, once, rrect, loft, surface, sweep, type V3 } from "./geo";
import { drawn } from "./parts";

type P = [number, number, number];

/** More points along the same line, for a bar that bends without corners. */
export const eased = (path: V3[], n = 24) =>
  new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))).getPoints(n).map((p) => p.toArray() as V3);

/** A felt storage bin, its sides bellied by what is in it, with a lid and a leather pull. */
export function Bin({ position, size: [w, h, d], colour }: { position: P; size: P; colour: string }) {
  const lid = 0.045;
  const body = once(`bin${w},${h},${d}`, () => {
    const rows = 10;
    const rings: V3[][] = [];
    for (let j = 0; j <= rows; j++) {
      const t = 1 - j / rows;
      const belly = Math.sin(Math.PI * t) * 0.006;
      rings.push(rrect(w / 2 - 0.004 + belly, d / 2 - 0.004 + belly, 0.02, t * (h - lid), 0, 0, 5, 8)
        .map(([x, y, z]) => [x + noise(z * 14, y * 11, 3) * 0.003, y, z + noise(x * 13, y * 12, 7) * 0.004] as V3));
    }
    return loft(rings);
  });
  const top = once(`lid${w},${h},${d}`, () => {
    const r = (i: number, y: number) => rrect(w / 2 + i, d / 2 + i, 0.022, y, 0, 0, 5, 8);
    const c = rrect(0.001, 0.001, 0.0005, h, 0, 0, 5, 8);
    return loft([c, r(-0.03, h + 0.001), r(-0.004, h), r(0, h - 0.004), r(0.001, h - lid), r(-0.004, h - lid - 0.001)]);
  });
  const felt = <meshStandardMaterial {...cloth("linen", [w * 2 + d * 2, h])} color={colour} roughness={0.96} metalness={0} />;
  return (
    <group position={position}>
      <mesh geometry={body} castShadow receiveShadow>{felt}</mesh>
      <mesh geometry={top} castShadow receiveShadow>{felt}</mesh>
      <mesh
        position={[0, h * 0.5, d / 2 + 0.004]}
        geometry={once("bin-pull", () => sweep(eased([[-0.045, 0.012, 0], [-0.038, -0.004, 0.012], [0, -0.012, 0.018], [0.038, -0.004, 0.012], [0.045, 0.012, 0]], 16), 0.0045, 6))}
        castShadow
      >
        <meshStandardMaterial color="#b08a63" roughness={0.6} metalness={0} />
      </mesh>
    </group>
  );
}

/** Hanging cloth: a flattened tube with folds that deepen towards the hem. `bias` above 1 gathers its rows at the top. */
function hang(key: string, len: number, width: (t: number) => number, deep: (t: number) => number, folds: number, seed: number, bias = 1) {
  return once(key, () => {
    const N = 56;
    const R = 26;
    return surface(N, R, (i, j) => {
      const a = ((i % N) / N) * Math.PI * 2;
      const t = (j / R) ** bias;
      const close = j === 0 ? 0.02 : 1;
      const fold = 1 + (0.03 + t * 0.2) * Math.sin(a * folds + seed + noise(t * 2, seed, 4) * 1.2) * (0.6 + 0.4 * noise(a * 1.2, t * 2, seed));
      const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.75;
      return [
        sq(Math.cos(a)) * width(t) * close + noise(t * 3, a, seed) * 0.006,
        -t * len + noise(a * 1.5, 0, seed + 2) * 0.012 * t,
        sq(Math.sin(a)) * deep(t) * fold * close,
      ];
    }, (i, j) => [(i / N) * 0.6, (1 - (j / R) ** bias) * len]);
  });
}

/** A coat seen from the side it hangs by: shoulder, sleeve and hem. */
export function Coat({ top, len, colour, seed }: { top: number; len: number; colour: string; seed: number }) {
  const wool = <meshStandardMaterial {...cloth("linen")} color={colour} roughness={0.96} metalness={0} side={THREE.DoubleSide} />;
  const ease = (t: number) => Math.min(1, t * 11) ** 0.6;
  const arm = (t: number) => Math.min(1, t * 14) ** 0.5;
  return (
    <group position={[0, top, 0]}>
      <mesh geometry={hang(`coat${len},${seed}`, len, (t) => 0.026 + ease(t) * 0.032 + t * 0.014, (t) => 0.04 + ease(t) * 0.068 + t * 0.022, 5, seed, 1.7)} castShadow>{wool}</mesh>
      <mesh
        position={[0.004, -0.034, 0.092]}
        rotation={[-0.03, 0, 0]}
        geometry={hang(`sleeve${len},${seed}`, Math.min(0.6, len * 0.7), (t) => arm(t) * (0.045 - t * 0.013), (t) => arm(t) * (0.042 - t * 0.012), 3, seed + 5, 1.7)}
        castShadow
      >{wool}</mesh>
      {/* The collar, turned down over itself and higher at the nape. */}
      <mesh
        geometry={once("coat-collar", () =>
          loft(([[0.027, 0.05, -0.05], [0.03, 0.053, -0.01], [0.034, 0.057, 0.008], [0.039, 0.062, 0.009], [0.045, 0.069, -0.004], [0.053, 0.08, -0.042], [0.05, 0.078, -0.045]] as V3[]).map(([x, z, y]) =>
            Array.from({ length: 24 }, (_, i) => {
              const a = (i / 24) * Math.PI * 2;
              return [Math.cos(a) * x, y - Math.cos(a) * 0.014, Math.sin(a) * z] as V3;
            }))))}
        castShadow
      >{wool}</mesh>
    </group>
  );
}

/** A canvas tote on the rail, its straps over the bar. */
export function Bag({ position, size: [w, len, d], colour, turn }: { position: P; size: P; colour: string; turn: number }) {
  const canvas = <meshStandardMaterial {...cloth("linen")} color={colour} roughness={0.95} metalness={0} side={THREE.DoubleSide} />;
  const drop = len * 0.36;
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <mesh
        position={[0, -drop, 0]}
        geometry={hang(`bag${w},${len}`, len - drop + 0.04, (t) => (w / 2) * (0.94 + 0.08 * Math.sin(Math.PI * t)), (t) => d * (0.1 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.75))) * (t > 0.95 ? 0.8 : 1), 3, len * 9)}
        castShadow
      >{canvas}</mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={once(`strap${s}${w}${len}`, () => sweep(eased([[-w * 0.27, -drop - 0.06, s * 0.012], [-w * 0.25, -drop, s * 0.012], [-w * 0.1, -0.02, s * 0.008], [0, 0.014, 0], [w * 0.1, -0.02, s * 0.008], [w * 0.25, -drop, s * 0.012], [w * 0.27, -drop - 0.06, s * 0.012]]), 0.007, 6))} castShadow>{canvas}</mesh>
      ))}
    </group>
  );
}

/** Dracaena: stiff leaves from one point, cupped, twisted, with a pale edge. */
export const snakePlant = () =>
  once("snake-plant", () =>
    mergeGeometries(
      Array.from({ length: 13 }, (_, k) => {
        const f = (s: number) => { const v = Math.sin(k * 91.7 + s * 37.3) * 43758.5; return v - Math.floor(v); };
        const out = 0.008 + (k / 13) * 0.03;
        const a0 = k * 2.4;
        const h = 0.44 - (k / 13) * 0.2 + f(1) * 0.06;
        const lean = 0.05 + (k / 13) * 0.24;
        const wide = 0.017 + f(2) * 0.006;
        return surface(6, 14, (i, j) => {
          const t = j / 14;
          const s = i / 3 - 1;
          const w = wide * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.18))) * (t > 0.7 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.7) / 0.3) ** 1.6)) : 1);
          const yaw = a0 + Math.PI / 2 + (f(3) - 0.5) * 1.4 * t;
          const r = out + Math.sin(lean) * h * t * (0.6 + 0.4 * t);
          const cup = s * s * w * 0.5;
          return [
            Math.cos(a0) * (r - cup) + Math.cos(yaw) * s * w + noise(t * 3, k) * 0.004,
            h * t * Math.cos(lean * t),
            Math.sin(a0) * (r - cup) + Math.sin(yaw) * s * w + noise(t * 3, k + 40) * 0.004,
          ];
        });
      }),
    )!,
  );

export const snakeLeaf = () =>
  drawn("snake-leaf", 64, 256, (g, rnd) => {
    g.fillStyle = "#4f6b3c";
    g.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 3) {
      g.strokeStyle = rnd() < 0.5 ? `rgba(28,46,26,${0.25 + rnd() * 0.5})` : `rgba(150,170,120,${rnd() * 0.4})`;
      g.lineWidth = 1 + rnd() * 3.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 64; x += 8) g.lineTo(x, y + (rnd() - 0.5) * 7);
      g.stroke();
    }
    g.fillStyle = "#c6bf74";
    g.fillRect(0, 0, 6, 256);
    g.fillRect(58, 0, 6, 256);
  });

/** A mug with a wall, a foot, coffee in it and a handle. Centred like the cylinder it replaces. */
export const mug = () =>
  once("mug", () =>
    mergeGeometries([
      lathe([[0, 0.022], [0.0365, 0.022], [0.0375, 0.044], [0.0385, 0.0472], [0.0405, 0.0475], [0.0418, 0.045], [0.0415, 0], [0.0395, -0.032], [0.034, -0.043], [0.03, -0.0475], [0, -0.0475]], 36),
      sweep(eased([[-0.039, 0.028, 0], [-0.055, 0.03, 0], [-0.066, 0.018, 0], [-0.067, -0.002, 0], [-0.058, -0.02, 0], [-0.038, -0.027, 0]]), 0.0052, 10),
    ])!,
  );
