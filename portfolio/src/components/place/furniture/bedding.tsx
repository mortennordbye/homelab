"use client";

import * as THREE from "three";
import { cloth } from "@/components/materials/cloth";
import { noise, once, smooth, surface, sweep, type V3 } from "./geo";

/** The loose cloth on the bed. In the bed's own frame: origin on the floor at
 *  the centre, head at -z, the built-out wall at +x. */

const TOP = 0.645;
const MATTRESS = 0.542;
/** Nothing may pass these: the ledge's face at +x, and the wardrobe's side at
 *  -x for everything behind its front. */
const WALL_X = 0.7165;
const WARDROBE_X = -0.7145;
const WARDROBE_FRONT = -0.35;

/** Creases: thin ridges where a warped noise crosses zero. */
function crease(x: number, z: number, seed: number) {
  const wx = x + 0.35 * noise(x * 1.9, z * 1.9, seed + 5);
  const wz = z + 0.35 * noise(x * 1.7, z * 1.7, seed + 9);
  return Math.pow(1 - Math.abs(noise(wx * 3.1, wz * 2.1, seed)), 5);
}

function duvetTop(x: number, z: number) {
  const puff = 0.02 * noise(x * 2.1, z * 2.1, 3) + 0.008 * noise(x * 5.1, z * 4.3, 11);
  const lines = 0.019 * crease(x, z, 21) + 0.011 * crease(x * 1.6 + 4, z * 1.6, 33);
  return TOP - 0.009 + puff + lines;
}

/**
 * One sheet. Inside the rectangle it lies on the bed; past an edge it rolls
 * over and hangs. At the wall and beside the wardrobe there is no room to
 * hang, so it only rolls down onto the mattress.
 */
function duvetGeometry() {
  const X = [-0.665, 0.655];
  const Z = [-0.47, 0.935];
  const HANG = 14;
  const [NX, NZ] = [54, 56];
  const lines = (from: number, to: number, inner: number, before: number, after: number) => [
    ...Array.from({ length: before }, (_, k) => [from, -(before - k) / before] as const),
    ...Array.from({ length: inner + 1 }, (_, k) => [from + ((to - from) * k) / inner, 0] as const),
    ...Array.from({ length: after }, (_, k) => [to, (k + 1) / after] as const),
  ];
  const xs = lines(X[0], X[1], NX, HANG, 6);
  const zs = lines(Z[0], Z[1], NZ, 5, HANG);

  const point = (i: number, j: number): V3 => {
    const [x, a] = xs[i];
    const [z, b] = zs[j];
    const [ax, az] = [Math.abs(a), Math.abs(b)];
    const v = Math.max(ax, az);
    const y = duvetTop(x, z);
    if (v === 0) return [x, y, z];

    // Corners fan out: v is the way down the edge, phi the way round it.
    const phi = ax >= az ? (Math.PI / 4) * (az / ax) : Math.PI / 2 - (Math.PI / 4) * (ax / az);
    const [cx, cz] = [Math.cos(phi), Math.sin(phi)];
    const free = {
      x: a < 0 ? smooth(WARDROBE_FRONT, WARDROBE_FRONT + 0.3, z) : 0,
      z: b > 0 ? 1 : 0,
    };
    const loose = free.x * cx * cx + free.z * cz * cz;
    const along = (ax >= az ? z : x) + (a < 0 ? -1 : 1) * phi * 0.24;
    const hem = 1 + 0.07 * noise(along * 2.1, a < 0 ? 4 : 8, 2) + 0.015 * noise(along * 6, 1, 4);
    const drop = THREE.MathUtils.lerp(y - MATTRESS, 0.325 * hem, loose);
    const reach = { x: a > 0 ? 0.06 : 0.048 + 0.034 * free.x, z: b > 0 ? 0.1 : 0.05 };

    /* Roll over the edge, straight down, then a hem turned back under. */
    const roll = Math.min(0.115, drop);
    const TURN = 0.9;
    let out: number;
    let down: number;
    const t = Math.min(v / TURN, 1) * (roll * 1.3 + (drop - roll));
    if (t < roll * 1.3) {
      const q = (t / (roll * 1.3)) * (Math.PI / 2);
      out = Math.sin(q);
      down = roll * (1 - Math.cos(q));
    } else {
      out = 1;
      down = roll + (t - roll * 1.3);
    }
    const under = v > TURN ? (v - TURN) / (1 - TURN) : 0;
    down -= under * 0.012;

    /* Folds deepen on the way down, and a corner has cloth to spare. */
    const spare = Math.sin(2 * phi);
    const wave =
      Math.sin(along * 16 + 2.2 * noise(along * 2.6, 3, 6)) * (0.55 + 0.45 * noise(along * 3.3, 7, 8)) +
      0.16 * Math.sin(along * 35 + 1.3);
    const depth = loose * smooth(0.12, 0.9, v) * (0.033 + 0.012 * spare);
    const flare = loose * smooth(0.25, 1, v) * 0.02;
    const extra = wave * depth + depth * 0.8 + flare + loose * 0.012 * Math.sin(Math.PI * v) - under * 0.034;

    let px = x + Math.sign(a) * cx * (reach.x * out + extra);
    const pz = z + Math.sign(b) * cz * (reach.z * out + extra);
    px = Math.min(px, WALL_X);
    if (pz < WARDROBE_FRONT) px = Math.max(px, WARDROBE_X);
    return [px, y - down, pz];
  };
  const uv = (i: number, j: number): [number, number] => [xs[i][0] + xs[i][1] * 0.4, zs[j][0] + zs[j][1] * 0.4];
  // du x dv points down for x then z, so the columns run backwards.
  const n = xs.length - 1;
  return surface(n, zs.length - 1, (i, j) => point(n - i, j), (i, j) => uv(n - i, j));
}

/** The head end turned back over itself: a soft flattened roll. */
function turndownGeometry() {
  const NU = 26;
  const NV = 52;
  const [x0, x1] = [WARDROBE_X, WALL_X];
  return surface(
    NU,
    NV,
    (i, j) => {
      const s = j / NV;
      const e = Math.min(s, 1 - s);
      const cap = Math.sqrt(1 - (1 - Math.min(e / 0.035, 1)) ** 2);
      const x = x0 + (x1 - x0) * s;
      const a = -(i / NU) * Math.PI * 2;
      const half = 0.112 + 0.012 * noise(x * 3, 2, 14);
      const mid = -0.43 + 0.012 * noise(x * 2.4, 5, 15);
      const cz = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.62);
      const sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.8);
      const z = mid + cz * half * (0.9 + 0.1 * cap);
      const top = duvetTop(x, z);
      // Fuller at the folded edge by the pillows than at the hem.
      const thick = (0.019 + 0.012 * smooth(0.05, -0.1, z - mid)) * (1 + 0.35 * noise(x * 5, z * 9, 16));
      const y = top + 0.011 + sy * thick * cap + 0.006 * crease(x * 1.4, z * 1.4, 41) * Math.max(0, sy);
      return [x, y - (1 - cap) * 0.02, z];
    },
    (i, j) => [((i / NU) * 0.5), (j / NV) * 1.43],
  );
}

const PILLOW = { w: 0.325, d: 0.205, h: 0.098 };

/** Edges drawn in between the corners, so the corners stand out as ears. */
function pillowEdge(a: number, b: number): [number, number] {
  return [
    PILLOW.w * a * (1 - 0.06 * (1 - b * b) * a * a),
    PILLOW.d * b * (1 - 0.085 * (1 - a * a) * b * b),
  ];
}

function pillowGeometry(seed: number) {
  const NU = 34;
  const NV = 26;
  // Denser at the edges, where the cloth turns.
  const line = (k: number, n: number) => Math.sin(((k / n) * 2 - 1) * (Math.PI / 2));
  /* Top, then bottom, as one strip in v: past the far edge it comes back. */
  return surface(
    NU,
    NV * 2,
    (i, j) => {
      const under = j > NV;
      const a = -line(i, NU);
      const b = line(under ? 2 * NV - j : j, NV);
      const [x, z] = pillowEdge(a, b);
      const full = Math.pow(Math.max(0, (1 - a * a) * (1 - b * b)), 0.36);
      if (under) return [x, -full * PILLOW.h * 0.55, z];
      const dent = 0.03 * Math.exp(-(((a - 0.12 * (seed - 1)) / 0.5) ** 2 + ((b + 0.1) / 0.5) ** 2));
      const corner = Math.abs(a * b);
      const angle = Math.atan2(Math.abs(b) - 1, Math.abs(a) - 1.02);
      const tuck = 0.007 * Math.sin(angle * 17 + seed) * smooth(0.25, 0.7, corner) * full;
      const wrinkle = 0.009 * crease(x * 2.2 + seed * 3, z * 2.2, 50 + seed) + 0.007 * noise(x * 9, z * 9, 60 + seed);
      return [x, full * (PILLOW.h - dent + wrinkle) + tuck, z];
    },
    (i, j) => [(i / NU) * 0.65, (j / NV) * 0.42],
  );
}

/** The welt round the pillow's seam. */
function pillowWelt() {
  const N = 72;
  const path = Array.from({ length: N + 1 }, (_, k): V3 => {
    const t = ((k / N) * 4) % 4;
    const s = Math.sin(((t % 1) * 2 - 1) * (Math.PI / 2));
    const [a, b] = t < 1 ? [s, -1] : t < 2 ? [1, s] : t < 3 ? [-s, 1] : [-1, -s];
    const [x, z] = pillowEdge(a, b);
    return [x, 0, z];
  });
  return sweep(path, 0.0042, 6);
}

function Linen({ colour }: { colour: string }) {
  return <meshStandardMaterial {...cloth("linen")} color={colour} roughness={0.97} metalness={0} />;
}

export function Bedding({ colour }: { colour: string }) {
  return (
    <>
      <mesh geometry={once("duvet", duvetGeometry)} castShadow receiveShadow>
        <Linen colour={colour} />
      </mesh>
      <mesh geometry={once("turndown", turndownGeometry)} castShadow receiveShadow>
        <Linen colour={colour} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          position={[side * 0.345, MATTRESS + 0.073, -0.765]}
          rotation={[0.17, side * 0.035, side * 0.02]}
        >
          <mesh geometry={once(`pillow${side}`, () => pillowGeometry(side + 2))} castShadow receiveShadow>
            <Linen colour={colour} />
          </mesh>
          <mesh geometry={once("welt", pillowWelt)} castShadow receiveShadow>
            <Linen colour={colour} />
          </mesh>
        </group>
      ))}
    </>
  );
}
