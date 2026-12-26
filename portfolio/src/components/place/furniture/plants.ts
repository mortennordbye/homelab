import * as THREE from "three";
import { once, type V3 } from "./geo";

/** Leaves drawn as flat shapes, one geometry for a whole plant. Origin where
 *  the stems leave the soil. Draw them double-sided. */

type Leaf = { a: THREE.Vector3; b: THREE.Vector3; side: THREE.Vector3; wide: number };

const fract = (x: number) => x - Math.floor(x);
const rand = (i: number) => fract(Math.sin(i * 127.1 + 311.7) * 43758.5453);

/** Each leaf is a diamond, widest a third of the way out. */
function leaves(all: Leaf[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const n = new THREE.Vector3();
  const mid = new THREE.Vector3();
  for (const { a, b, side, wide } of all) {
    const k = pos.length / 3;
    n.subVectors(b, a).cross(side).normalize();
    if (n.y < 0) n.negate();
    mid.lerpVectors(a, b, 0.35);
    pos.push(...a.toArray(), ...mid.clone().addScaledVector(side, wide).toArray(), ...b.toArray(), ...mid.clone().addScaledVector(side, -wide).toArray());
    for (let i = 0; i < 4; i++) nor.push(n.x, n.y, n.z);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

/** A stem that leaves at `rise` and falls over by its own weight. */
function arch(angle: number, reach: number, rise: number, drop: number) {
  return (t: number): V3 => {
    const r = reach * t;
    return [Math.cos(angle) * r, rise * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) - drop * t * t * t, Math.sin(angle) * r];
  };
}

const UP = new THREE.Vector3(0, 1, 0);

export const fern = () =>
  once("fern", () => {
    const all: Leaf[] = [];
    const FRONDS = 34;
    for (let f = 0; f < FRONDS; f++) {
      const inner = f / FRONDS;
      const at = arch(f * 2.4, 0.09 + inner * 0.17 + rand(f) * 0.03, 0.2 - inner * 0.1 + rand(f + 50) * 0.03, 0.03 + inner * 0.23);
      const PAIRS = 26;
      for (let i = 2; i <= PAIRS; i++) {
        const t = i / PAIRS;
        const p = new THREE.Vector3(...at(t));
        const along = new THREE.Vector3(...at(t + 0.01)).sub(p).normalize();
        const out = along.clone().cross(UP).normalize();
        const long = 0.026 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)) + 0.002;
        for (const s of [-1, 1]) {
          const b = p.clone().addScaledVector(out, s * long).addScaledVector(along, long * 0.35);
          b.y -= long * 0.2;
          all.push({ a: p, b, side: along, wide: 0.0042 });
        }
      }
    }
    return leaves(all);
  });

/** A spider plant. `rim` is the pale edge of the same leaves. */
export const spider = (rim: boolean) =>
  once(`spider-${rim}`, () => {
    const all: Leaf[] = [];
    for (let f = 0; f < 26; f++) {
      const at = arch(f * 2.4 + 0.4, 0.07 + rand(f + 9) * 0.15, 0.1 + rand(f + 3) * 0.09, 0.03 + rand(f + 20) * 0.17);
      const STEPS = 9;
      for (let i = 0; i < STEPS; i++) {
        const a = new THREE.Vector3(...at(i / STEPS));
        const b = new THREE.Vector3(...at((i + 1.7) / STEPS));
        const side = b.clone().sub(a).cross(UP).normalize();
        const wide = 0.0062 * Math.sin(Math.PI * (0.25 + (0.72 * i) / STEPS)) * (rim ? 1 : 0.55);
        if (!rim) for (const p of [a, b]) p.y += 0.0008;
        all.push({ a, b, side, wide });
      }
    }
    return leaves(all);
  });
