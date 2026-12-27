import * as THREE from "three";
import type { V3 } from "../furniture/geo";
import { START, canStand, isOut } from "./layout";
import type { Land } from "./Walk";

/** In through one hole of the grille, over the processor, down the street of memory. */
const PATH = new THREE.CatmullRomCurve3(
  (
    [
      [0, 4.81, -58],
      [0, 4.81, -52],
      [0, 4.81, -47],
      [-0.6, 4.9, -38],
      [-0.4, 4.4, -29],
      [0, 3, -18],
      [0, 1.9, -8],
      START,
    ] as V3[]
  ).map((p) => new THREE.Vector3(...p)),
);

export const SERVER: Land = {
  start: START,
  walk: 3.4,
  run: 7.5,
  fov: 72,
  canStand,
  isOut: (_, z) => isOut(z),
  flight: PATH,
};
