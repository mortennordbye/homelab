import * as THREE from "three";
import type { V3 } from "../furniture/geo";
import type { Land } from "../server/Walk";
import { rng } from "./spruce";

/** Where the lamp stands. The visitor comes out of the wardrobe at the origin, facing -z. */
export const LAMP: [number, number] = [1.15, -6.2];
/** The wardrobe in the snow. */
export const WARDROBE = { z: 1.5, w: 1.11, h: 2.36, d: 0.58 };

/** Smooth noise in metres. */
function noise(x: number, z: number) {
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x),
    j = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const f = s(x - i),
    g = s(z - j);
  return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
}
/** The middle of the path at a given depth. */
export const path = (z: number) => Math.sin(z * 0.19) * 1.5 * Math.min(1, Math.max(0, -z / 7));
/** The height of the snow. */
export function height(x: number, z: number) {
  const bank = THREE.MathUtils.smoothstep(Math.abs(x - path(z)), 0.55, 2.4);
  return (
    bank * (0.22 + noise(x * 0.32, z * 0.32) * 0.75 + noise(x * 1.1 + 9, z * 1.1) * 0.16) +
    noise(x * 2.6, z * 2.6) * 0.035
  );
}

/** The part that people can walk in. */
const GLADE = { x: 0.3, z: -5, r: 10 };
/** From here out, a tree is never seen up close. */
const FAR = 13.5;

export type Tree = { x: number; z: number; wide: number; far: boolean; kind: number; m: THREE.Matrix4 };
export const TREES: Tree[] = (() => {
  const r = rng(4);
  const out: Tree[] = [];
  for (let i = 0; i < 2600 && out.length < 210; i++) {
    const z = 9 - r() * 42;
    const side = r() - 0.5;
    const x = path(z) + Math.sign(side) * (2 * Math.abs(side)) ** 1.5 * 23;
    const tall = 4.5 + r() * 7.5;
    const wide = tall * 0.2;
    if (Math.abs(x - path(z)) < 0.95 + wide * 0.72) continue;
    if (Math.hypot(x, z) < 2.1 + wide) continue;
    if (Math.hypot(x - LAMP[0], z - LAMP[1]) < 2.3 + wide * 0.42) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < (t.wide + wide) * 0.42)) continue;
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler((r() - 0.5) * 0.05, r() * 6.3, (r() - 0.5) * 0.05),
    );
    const s = tall * (0.92 + r() * 0.16);
    out.push({
      x,
      z,
      wide,
      far: Math.hypot(x - GLADE.x, z - GLADE.z) > FAR,
      kind: Math.floor(r() * 3),
      m: new THREE.Matrix4().compose(
        new THREE.Vector3(x, height(x, z) - 0.12, z),
        q,
        new THREE.Vector3(s, tall, s),
      ),
    });
  }
  return out;
})();

const BODY = 0.2;
const inBox = (x: number, z: number, cx: number, cz: number, hx: number, hz: number) =>
  Math.abs(x - cx) < hx + BODY && Math.abs(z - cz) < hz + BODY;
const { z: WZ, w: WW } = WARDROBE;
function canStand(x: number, z: number) {
  // Between the coats.
  if (Math.abs(x) < 0.32 && z > 0 && z < WZ + 0.2) return true;
  if (Math.hypot(x - GLADE.x, z - GLADE.z) > GLADE.r) return false;
  if (inBox(x, z, 0, WZ, WW / 2, 0.29)) return false;
  // The open doors.
  if ([-1, 1].some((s) => inBox(x, z, s * 0.66, 0.95, 0.11, 0.26))) return false;
  if (Math.hypot(x - LAMP[0], z - LAMP[1]) < 0.17 + BODY) return false;
  return !TREES.some((t) => !t.far && Math.hypot(x - t.x, z - t.z) < t.wide * 0.72 + BODY);
}

const START: V3 = [0, 1.62, 0.45];
export const FOREST: Land = {
  start: START,
  walk: 1.9,
  run: 4.2,
  fov: 62,
  canStand,
  isOut: (x, z) => Math.abs(x) < 0.4 && z > WZ - 0.32,
  ground: height,
};
