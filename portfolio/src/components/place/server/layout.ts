import * as THREE from "three";
import { sheet, texture } from "@/components/materials/paint";
import type { V3 } from "../furniture/geo";

/* One of the three small servers, seen by somebody six millimetres tall: one
   metre here is 3.5 mm there. The visitor lands at z = 0; the air grille, which
   is the way back to the flat, is at -D. */
export const W = 24,
  D = 50,
  H = 10.6;
export const MONO = "500 1em ui-monospace, Menlo, monospace";
/** Green is kept for the lights of nodes that are ready. */
export const READY = "#46e07f",
  DOWN = "#ff4a2e",
  AMBER = "#ffab3d";

let seed = 11;
/** The same board on every visit. */
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const CHIP = { color: "#17191a", roughness: 0.58, metalness: 0.05 } as const;
export const TIN = { color: "#b9bcbc", roughness: 0.28, metalness: 0.85, envMapIntensity: 2.2 } as const;
export const ALU = { color: "#a9adae", roughness: 0.4, metalness: 0.7, envMapIntensity: 1.8 } as const;
export const COPPER = { color: "#b9673a", roughness: 0.26, metalness: 0.85, envMapIntensity: 2.2 } as const;
export const GOLD = { color: "#d2a24a", roughness: 0.24, metalness: 0.9, envMapIntensity: 2.2 } as const;

/** A line of text on its own ground, for a chip or a plate. */
const plates = new Map<string, THREE.Texture>();
export function engraved(
  text: string,
  w: number,
  h: number,
  bg = "#a98448",
  ink = "#20160a",
  font = "600 1em Georgia, serif",
) {
  const key = [text, w, h, bg, ink].join();
  let t = plates.get(key);
  if (!t) {
    const H = 96,
      W = Math.round((H * w) / h);
    const [c, g] = sheet(W, H);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    let s = 56;
    do {
      g.font = font.replace("1em", `${s}px`);
      s -= 2;
    } while (g.measureText(text).width > W * 0.86 && s > 10);
    g.fillText(text, W / 2, H * 0.53);
    t = texture(c, true);
    plates.set(key, t);
  }
  return t;
}

/** One hole of the grille. */
export const hexes = (cx: number, cy: number, r: number) =>
  Array.from(
    { length: 6 },
    (_, k) =>
      new THREE.Vector2(
        cx + Math.cos((k / 6) * Math.PI * 2 + Math.PI / 6) * r,
        cy + Math.sin((k / 6) * Math.PI * 2 + Math.PI / 6) * r,
      ),
  );

/** What the visitor walks around: centre and half size. */
type Solid = [x: number, z: number, hx: number, hz: number];
const SOLIDS: Solid[] = [
  [-4.4, -13.4, 0.75, 9.3],
  [4.4, -13.4, 0.75, 9.3],
  [-3.15, -13.4, 0.5, 7.7],
  [3.15, -13.4, 0.5, 7.7],
  [0, -32, 4.4, 4.4],
  [16.8, -38.4, 5, 4.8],
  [-21, -30, 3, 2.7],
  [-12.6, -42, 10.8, 3],
  [-12.3, -34.4, 5.7, 0.5],
];
const KEEP: Solid[] = [
  ...SOLIDS,
  [0, -3, 2.6, 4],
  [0, -24, 2.6, 6],
  [0, -32, 7, 7],
  [-13, -30, 8, 2.2],
  [2.5, -42, 5, 9],
  [0, -13.4, 3, 11],
  [9, -31, 6, 2],
  [10.6, -40, 1, 8],
];
const free = (x: number, z: number, r: number, list: Solid[]) =>
  !list.some(([a, b, w, d]) => Math.abs(x - a) < w + r && Math.abs(z - b) < d + r);
const placed: Solid[] = [];
function scatter(n: number, r: number) {
  const out: [number, number, number][] = [];
  for (let t = 0; t < n * 40 && out.length < n; t++) {
    const x = (rnd() * 2 - 1) * (W - 1.5),
      z = -1.5 - rnd() * (D - 4);
    if (free(x, z, r, KEEP) && free(x, z, r, placed)) {
      out.push([x, z, rnd() < 0.5 ? 0 : Math.PI / 2]);
      placed.push([x, z, r, r]);
    }
  }
  return out;
}
export const CANS = scatter(26, 1.15),
  COILS = scatter(12, 1.5),
  ICS = scatter(16, 1.7),
  CAPS = scatter(330, 0.42);
SOLIDS.push(
  ...CANS.map(([x, z]) => [x, z, 0.95, 0.95] as Solid),
  ...COILS.map(([x, z]) => [x, z, 1.25, 1.25] as Solid),
  ...ICS.map(([x, z]) => [x, z, 1.5, 1.5] as Solid),
);

export const START: V3 = [0, 1.66, -2.4];
/** A doorway: half its width, and the height of its sides and of its point. */
export const DOOR = { half: 1.5, side: 2.5, top: 3.4 };
/** The two ways out on foot. One is right behind the landing, the other in the grille at the far end. */
export const EXITS = { near: { x: 0, z: 0 }, far: { x: 2.5, z: -D } };
const inDoor = (x: number, exit: { x: number }) => Math.abs(x - exit.x) < DOOR.half - 0.35;
export const canStand = (x: number, z: number) =>
  (Math.abs(x) < W - 0.6 && z < -0.6 && z > -D + 0.7 && free(x, z, 0.32, SOLIDS)) ||
  (inDoor(x, EXITS.far) && z <= -D + 0.75 && z > -D - 2) ||
  (inDoor(x, EXITS.near) && z >= -0.65 && z < 2);
/** Through a doorway and out of the machine. */
export const isOut = (z: number) => z < -D - 0.25 || z > 0.25;
