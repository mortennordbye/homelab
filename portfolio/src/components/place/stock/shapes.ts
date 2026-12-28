import * as THREE from "three";
import { loft, noise, once, surface, type V3 } from "../furniture/geo";
import { turned } from "../furniture/parts";
import type { Part } from "./build";

/** Shapes that more than one kind of stock uses. */

export const flat = (w: number, h: number) => once(`flat${w},${h}`, () => new THREE.PlaneGeometry(w, h));

/** A print bent round a cylinder, `arc` radians wide and centred on +z. */
export const band = (r: number, y0: number, y1: number, arc: number, top = r) =>
  once(`band${r},${y0},${y1},${arc},${top}`, () => {
    const n = Math.ceil(arc * 7);
    return surface(n, 1, (i, j) => {
      const a = (i / n - 0.5) * arc;
      const rad = j ? top : r;
      return [Math.sin(a) * rad, j ? y1 : y0, Math.cos(a) * rad];
    });
  });

export const screw = (y: number, r: number, colour: string, h = 0.016): Part => ({
  g: turned([[r, 0], [r, h - 0.002], [r - 0.0015, h]], 6),
  at: [0, y, 0],
  colour,
  finish: "gloss",
});

/** A vessel with a wall: up the outside, over the rim and down to the inner floor. */
export const hollow = (outside: [number, number][], wall: number, floor = wall, seg = 8) => {
  const [r, h] = outside[outside.length - 1];
  const inside = outside
    .filter(([, y]) => y > floor * 2.2)
    .reverse()
    .map(([x, y]): [number, number] => [x - wall, Math.min(y, h - wall * 0.5)]);
  const low = outside.find(([, y]) => y > floor * 2.2) ?? [r, h];
  return turned([...outside, [r - wall * 0.5, h + wall * 0.35], ...inside, [Math.max(0.002, low[0] - wall * 2.5), floor]], seg);
};

/** A thin sheet along z: [z, half width, y, how much its edges rise]. */
export const strip = (key: string, rows: [number, number, number, number][], across = 4) =>
  once(`strip${key}`, () =>
    surface(across, rows.length - 1, (i, j) => {
      const s = (i / across) * 2 - 1;
      const [z, w, y, cup] = rows[j];
      return [s * w, y + s * s * cup, z];
    }),
  );

/** One layer of folded cloth: flat, with round edges that are never quite straight. */
export const fold = (w: number, t: number, d: number, seed: number) =>
  once(`fold${w},${t},${d},${seed}`, () => {
    const [nx, half] = [7, 5];
    const ring = (x: number, k: number): V3[] => {
      const out: V3[] = [];
      for (const side of [1, -1])
        for (let i = 0; i <= half; i++) {
          const a = side * (Math.PI / 2 - (i / half) * Math.PI);
          const end = side * (d / 2 - t / 2 + noise(x * 9, side * 3, seed) * d * 0.012);
          const wave = noise(x * 11, (i / half) * 2.4 + side, seed + 4) * t * 0.1;
          out.push([x, t / 2 + (Math.sin(a) * side * t * k) / 2 + wave * k, (end + Math.cos(a) * side * (t / 2)) * (0.985 + 0.015 * k)]);
        }
      return out;
    };
    const rings = Array.from({ length: nx + 1 }, (_, i) => ring((i / nx - 0.5) * w, 1));
    return loft([ring(-w / 2 - t * 0.2, 0.02), ring(-w / 2 - t * 0.12, 0.7), ...rings, ring(w / 2 + t * 0.12, 0.7), ring(w / 2 + t * 0.2, 0.02)]);
  });

/** Folded cloth in layers, the top one a little off from the rest. */
export const folded = (w: number, d: number, t: number, layers: number, colour: string, seed: number, y = 0): Part[] =>
  Array.from({ length: layers }, (_, k) => ({
    g: fold(w, t * 1.06, d, seed + k),
    at: [noise(k, seed, 2) * 0.004, y + k * t, noise(k, seed, 3) * 0.005] as V3,
    colour,
  }));
