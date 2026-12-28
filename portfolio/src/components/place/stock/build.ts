import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { drawn } from "../furniture/parts";
import type { V3 } from "../furniture/geo";
import { LABELS, type Label } from "./labels";

/** Household stock as models. Each model is one geometry per finish with its
 *  colours on the vertices and its print in one shared picture, so everything
 *  behind the flat's doors is one batch per finish in `StaticMerge`. */

/** "glass" is see-through, so it is drawn on its own: one model for a whole row of glasses. */
export type Finish = "matt" | "gloss" | "metal" | "glass";
export type Model = Partial<Record<Finish, THREE.BufferGeometry>>;

const COLS = 8;
const CELL = 192;
const ORDER = Object.keys(LABELS) as Label[];
/* Cell 0 stays white: every part without a print samples it. */
const ROWS = Math.ceil((ORDER.length + 1) / COLS);

const print = () =>
  drawn("stock-print", COLS * CELL, ROWS * CELL, (g) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    ORDER.forEach((name, i) => {
      g.save();
      g.translate(((i + 1) % COLS) * CELL, Math.floor((i + 1) / COLS) * CELL);
      g.beginPath();
      g.rect(0, 0, CELL, CELL);
      g.clip();
      LABELS[name](g, CELL);
      g.restore();
    });
  });

const FINISH: Record<Finish, THREE.MeshStandardMaterialParameters> = {
  matt: { roughness: 0.72, metalness: 0 },
  gloss: { roughness: 0.2, metalness: 0, envMapIntensity: 1.6 },
  metal: { roughness: 0.3, metalness: 0.5, envMapIntensity: 2 },
  glass: { roughness: 0.06, metalness: 0, envMapIntensity: 2.4, transparent: true, opacity: 0.32, depthWrite: false },
};
const materials = new Map<Finish, THREE.MeshStandardMaterial>();

export function finish(f: Finish) {
  let m = materials.get(f);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ ...FINISH[f], vertexColors: true, map: print(), side: THREE.DoubleSide });
    materials.set(f, m);
  }
  return m;
}

export type Part = {
  g: THREE.BufferGeometry;
  colour?: string;
  at?: V3;
  turn?: V3;
  scale?: V3;
  /** Spreads this print over the part's own 0..1 UVs. */
  label?: Label;
  finish?: Finish;
};

const models = new Map<string, Model>();

/** Builds a model once per key. Its base stands on y = 0, its front looks along +z. */
export function model(key: string, parts: () => Part[]): Model {
  let m = models.get(key);
  if (m) return m;
  m = {};
  const colour = new THREE.Color();
  const by = new Map<Finish, THREE.BufferGeometry[]>();
  for (const p of parts()) {
    const g = p.g.clone();
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...(p.at ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.turn ?? [0, 0, 0]))),
        new THREE.Vector3(...(p.scale ?? [1, 1, 1])),
      ),
    );
    colour.set(p.colour ?? "#ffffff");
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colour.toArray(c, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const uv = g.attributes.uv;
    const cell = p.label ? ORDER.indexOf(p.label) + 1 : 0;
    // Two pixels in, so a neighbour's print does not bleed over the edge.
    const inset = 2 / CELL;
    for (let i = 0; i < n; i++) {
      const u = p.label ? inset + uv.getX(i) * (1 - 2 * inset) : 0.5;
      const v = p.label ? inset + uv.getY(i) * (1 - 2 * inset) : 0.5;
      uv.setXY(i, ((cell % COLS) + u) / COLS, 1 - (Math.floor(cell / COLS) + 1 - v) / ROWS);
    }
    const f = p.finish ?? "matt";
    by.set(f, [...(by.get(f) ?? []), g]);
  }
  for (const [f, list] of by) {
    m[f] = mergeGeometries(list)!;
    list.forEach((g) => g.dispose());
  }
  models.set(key, m);
  return m;
}
