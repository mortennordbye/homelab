import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lerp, rng, ss } from "./land";

/* The plants up close. `plants.webp` holds a picture of each, for those far
   away: a change here needs a new picture. */

/** In the order of the pictures, from the bottom left. `wide` and `tall` are the picture's size on a plant of scale 1. */
export const KINDS = [
  { id: "pink", wide: 0.36, tall: 1.02 },
  { id: "violet", wide: 0.36, tall: 1.06 },
  { id: "blue", wide: 0.36, tall: 0.92 },
  { id: "fireweed", wide: 0.36, tall: 1.32 },
  { id: "poppy", wide: 0.3, tall: 0.64 },
  { id: "daisy", wide: 0.3, tall: 0.47 },
  { id: "buttercup", wide: 0.3, tall: 0.42 },
  { id: "grass", wide: 0.9, tall: 0.56 },
  { id: "birchA", wide: 0.72, tall: 1.05 },
  { id: "birchB", wide: 0.72, tall: 1.05 },
  { id: "spruceA", wide: 0.5, tall: 1.02 },
  { id: "spruceB", wide: 0.5, tall: 1.02 },
] as const;
/** Numbers for each plant in a list: x y z scale turn kind, and its light r g b. */
export const STRIDE = 9;
export const GRASS = 7,
  BIRCH = 8,
  SPRUCE = 10;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix = (a: string, b: string | THREE.Color, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

/** Colour, and the light that comes through a leaf, from the place in the part. */
function dye(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => [THREE.Color, number]) {
  const p = g.getAttribute("position");
  const c = new Float32Array(p.count * 3),
    l = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const [colour, glow] = f(p.getX(i), p.getY(i), p.getZ(i));
    colour.toArray(c, i * 3);
    l[i] = glow;
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  g.setAttribute("glow", new THREE.BufferAttribute(l, 1));
  g.deleteAttribute("uv");
  return g.index ? g.toNonIndexed() : g;
}
function join(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const stem = (tall: number, bend: number) =>
  dye(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([V(0, 0, 0), V(bend * 0.3, tall * 0.5, 0), V(bend, tall, 0)]),
      4,
      0.006,
      4,
    ),
    (_, y) => [mix("#2c4a1c", "#6f9a3a", y / tall), 0.03],
  );
function leaf(y: number, a: number, long: number, wide: number, up: number) {
  const g = new THREE.PlaneGeometry(wide, long, 2, 3).translate(0, long / 2, 0);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / long;
    const s = p.getX(i) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08));
    const out = t * long * (1 - up * 0.5);
    p.setXYZ(
      i,
      Math.cos(a) * out - Math.sin(a) * s,
      y + long * up * (t - t * t * 0.55) + Math.abs(s) * 0.25,
      Math.sin(a) * out + Math.cos(a) * s,
    );
  }
  g.computeVertexNormals();
  return dye(g, (_, h) => [mix("#2c4d1e", "#4d7a2c", ss(h - y, 0, long * up * 0.5)), 0.05]);
}
/** A spike of small flowers: lupin and fireweed. */
function spike(low: string, high: string, tip: string, tall: number, from: number, loose = false) {
  const parts = [stem(tall, 0.04)];
  for (let k = 0; k < 6; k++)
    parts.push(leaf(tall * (0.08 + k * 0.07), k * 2.4, 0.2, loose ? 0.035 : 0.07, 0.6));
  const n = loose ? 46 : 74;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const s = lerp(loose ? 0.03 : 0.024, 0.008, t);
    const g = new THREE.OctahedronGeometry(1.12, 0)
      .scale(s * (loose ? 1.2 : 1), s * (loose ? 0.45 : 0.8), s)
      .rotateZ(0.5)
      .translate(lerp(loose ? 0.075 : 0.052, 0.008, t ** 1.4), 0, 0)
      .rotateY(i * 2.4)
      .translate(0.035 * t, tall * lerp(from, 1.02, t), 0);
    const colour = mix(low, high, ss(t, 0.1, 0.7)).lerp(new THREE.Color(tip), ss(t, 0.75, 1));
    parts.push(dye(g, () => [colour, 0.32]));
  }
  return join(parts);
}
/** Petals round an eye: poppy, daisy, buttercup. */
function bloom(
  tall: number,
  petals: number,
  long: number,
  wide: number,
  cup: number,
  [inner, outer, eye]: [string, string, string],
  r: number,
) {
  const parts = [stem(tall, 0.03)];
  for (let k = 0; k < 3; k++) parts.push(leaf(tall * 0.05, k * 2.1, tall * 0.35, 0.035, 0.7));
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * Math.PI * 2;
    const g = new THREE.PlaneGeometry(wide, long, 2, 3).translate(0, long / 2, 0);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / long;
      const s = p.getX(i) * (0.35 + 0.9 * Math.sin(Math.PI * Math.min(0.93, t * 0.8 + 0.12)));
      p.setXYZ(
        i,
        0.03 + Math.cos(a) * t * long - Math.sin(a) * s,
        tall + cup * long * t * t + Math.abs(s) * cup * 0.5 + (k % 2) * 0.003,
        Math.sin(a) * t * long + Math.cos(a) * s,
      );
    }
    g.computeVertexNormals();
    parts.push(dye(g, (x, _, z) => [mix(inner, outer, ss(Math.hypot(x - 0.03, z) / long, 0.2, 1)), 0.3]));
  }
  const heart = new THREE.IcosahedronGeometry(r, 0).scale(1, 0.6, 1).translate(0.03, tall + r * 0.4, 0);
  parts.push(dye(heart, () => [new THREE.Color(eye), 0.25]));
  return join(parts);
}
function tuft(tall: number) {
  const r = rng(5);
  return join(
    Array.from({ length: 9 }, () => {
      const g = new THREE.PlaneGeometry(0.02, 1, 1, 2).translate(0, 0.5, 0);
      const p = g.getAttribute("position");
      const up = tall * (0.5 + r() * 0.6),
        a = r() * 6.28,
        bend = tall * (0.15 + r() * 0.35),
        ox = (r() - 0.5) * 0.4,
        oz = (r() - 0.5) * 0.4;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i),
          w = p.getX(i) * (1 - t * 0.92);
        p.setXYZ(
          i,
          ox + Math.cos(a) * w + Math.sin(a) * bend * t * t,
          t * up,
          oz - Math.sin(a) * w + Math.cos(a) * bend * t * t,
        );
      }
      g.computeVertexNormals();
      return dye(g, (_, y) => [mix("#1f4a14", "#a9cc4a", (y / tall) ** 1.2), 0.02 + 0.13 * (y / tall)]);
    }),
  );
}

export const meadowPlants = () => [
  spike("#ff4f9e", "#ff86c0", "#ffd3e6", 0.95, 0.42),
  spike("#5b34d6", "#8d62ff", "#d3c2ff", 1, 0.42),
  spike("#2a62e0", "#5c9bff", "#cfe4ff", 0.85, 0.42),
  spike("#e0218f", "#ff3fae", "#b0246f", 1.25, 0.45, true),
  bloom(0.55, 5, 0.085, 0.1, 0.55, ["#ff3b1c", "#ff7a2e", "#22121a"], 0.018),
  bloom(0.42, 13, 0.062, 0.02, 0.1, ["#fff6e8", "#ffffff", "#ffc21f"], 0.019),
  bloom(0.36, 5, 0.04, 0.045, 0.6, ["#ffcf1a", "#ffe34d", "#e89a10"], 0.012),
  tuft(0.5),
];

/* --- trees. `twigs.webp`: a hanging birch twig and birch bark on the left, a spruce branch from above and from the side on the right. */

function shade(
  g: THREE.BufferGeometry,
  f: (x: number, y: number, z: number) => number | [number, number, number],
) {
  const p = g.getAttribute("position"),
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = f(p.getX(i), p.getY(i), p.getZ(i));
    c.set(typeof v === "number" ? [v, v, v] : v, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g.index ? g.toNonIndexed() : g;
}
/** A round limb that gets thinner, with bark on it. */
function limb(
  points: THREE.Vector3[],
  r0: number,
  r1: number,
  sides: number,
  tint: number | [number, number, number],
): [THREE.BufferGeometry, THREE.Curve<THREE.Vector3>] {
  const c = new THREE.CatmullRomCurve3(points),
    n = points.length * 2;
  const g = new THREE.TubeGeometry(c, n, 1, sides);
  const p = g.getAttribute("position"),
    u = g.getAttribute("uv"),
    m = V(0, 0, 0);
  const long = Math.min(1, c.getLength());
  for (let i = 0; i <= n; i++) {
    c.getPointAt(i / n, m);
    const r = lerp(r0, r1, i / n);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.setXYZ(k, m.x + (p.getX(k) - m.x) * r, m.y + (p.getY(k) - m.y) * r, m.z + (p.getZ(k) - m.z) * r);
      u.setXY(k, 0.01 + (j / sides) * 0.48, 0.01 + (i / n) * long * 0.48);
    }
  }
  g.computeVertexNormals();
  return [shade(g, () => tint), c];
}
// Inside its own quarter of the sheet, clear of the neighbours.
const quarter = (u: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, x: number) =>
  u.setXY(i, x + 0.012 + u.getX(i) * 0.476, 0.515 + u.getY(i) * 0.475);

/** A birch one metre tall: a pale stem, thin limbs that rise, and twigs that hang from them. */
export function birch(seed: number) {
  const r = rng(seed);
  const lean = (r() - 0.5) * 0.12;
  const [stemGeo, trunk] = limb(
    [V(0, -0.03, 0), V(lean * 0.3, 0.3, 0.012), V(lean, 0.62, -0.012), V(lean * 1.3, 0.97, 0)],
    0.0165,
    0.003,
    7,
    0.95,
  );
  const parts = [stemGeo];
  for (let i = 0; i < 30; i++) {
    const t = 0.2 + (i / 30) * 0.78,
      q = trunk.getPointAt(t),
      a = i * 2.4 + r();
    const l = (0.25 * Math.sin(Math.PI * Math.min(1, 0.32 + t * 0.62)) + 0.03) * (0.75 + r() * 0.5);
    const [g, c] = limb(
      [
        q,
        V(q.x + Math.cos(a) * l * 0.55, q.y + l * 0.55, q.z + Math.sin(a) * l * 0.55),
        V(q.x + Math.cos(a) * l, q.y + l * 0.6, q.z + Math.sin(a) * l),
      ],
      0.0042 * (1.2 - t),
      0.0008,
      3,
      0.4,
    );
    parts.push(g);
    for (let k = 0; k < 6; k++) {
      const e = c.getPointAt(0.25 + 0.75 * ((k + r()) / 6));
      const s = 0.075 + r() * 0.06;
      const twig = new THREE.PlaneGeometry(s, s * 1.12, 1, 2).translate(0, -s * 0.5, 0);
      const p = twig.getAttribute("position"),
        u = twig.getAttribute("uv"),
        n = twig.getAttribute("normal");
      for (let j = 0; j < p.count; j++) {
        p.setZ(j, (p.getX(j) / s) ** 2 * s * 0.4);
        quarter(u, j, 0);
      }
      twig
        .rotateX((r() - 0.5) * 0.9)
        .rotateY(r() * 6.3)
        .translate(e.x, e.y + 0.02, e.z);
      // Lit as one crown, not as loose cards.
      for (let j = 0; j < p.count; j++) {
        const v = V(p.getX(j) - lean * 0.8, (p.getY(j) - 0.55) * 0.8 + 0.1, p.getZ(j)).normalize();
        n.setXYZ(j, v.x, v.y, v.z);
      }
      parts.push(
        shade(
          twig,
          (x, y, z) => 0.55 + 0.45 * ss(Math.hypot(x - lean, z) / 0.24, 0.1, 1) + 0.28 * ss(y, 0.3, 1),
        ),
      );
    }
  }
  return join(parts);
}

/** One card along +x from the trunk, sagging, with the tip lifted a little. */
function branch(len: number, wide: number, sag: number, hang: boolean) {
  const g = new THREE.PlaneGeometry(len, wide, 3, 1).translate(len / 2, 0, 0);
  if (hang) g.translate(0, -wide * 0.4, 0);
  else g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position"),
    uv = g.getAttribute("uv");
  for (let i = 0; i < p.count; i++) {
    const f = p.getX(i) / len;
    const side = hang ? 0 : Math.abs(p.getZ(i)) * 0.35;
    p.setY(i, p.getY(i) - sag * len * (f * 1.35 - f * f * 0.62) - side);
    uv.setY(i, uv.getY(i) * 0.5 + (hang ? 0 : 0.5));
    quarter(uv, i, 0.5);
  }
  return g;
}
/** A spruce one metre tall. */
export function spruce(seed: number) {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const LEVELS = 34;
  for (let k = 0; k < LEVELS; k++) {
    const t = k / (LEVELS - 1);
    const y = 0.07 + 0.9 * t ** 0.92;
    const reach = 0.215 * (1 - t) ** 0.86 + 0.012;
    const n = t > 0.85 ? 4 : 7;
    const turn = r() * 6.3;
    for (let b = 0; b < n; b++) {
      const len = reach * (0.72 + r() * 0.45);
      const sag = 0.5 - t * 0.55 + (r() - 0.5) * 0.16;
      const a = turn + ((b + r() * 0.5) / n) * Math.PI * 2;
      for (const hang of [false, true])
        parts.push(
          branch(len, (hang ? 0.62 : 0.8) * len, sag, hang)
            .rotateY(a)
            .translate(0, y + (r() - 0.5) * 0.012, 0),
        );
    }
  }
  const g = join(parts);
  const p = g.getAttribute("position"),
    n = g.getAttribute("normal"),
    v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), 0, p.getZ(i)).normalize().multiplyScalar(0.8).setY(0.62).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  const crown = shade(
    g,
    (x, y, z) => 0.3 + 0.75 * ss(Math.hypot(x, z) / (0.215 * (1 - y) + 0.02), 0.15, 1) + 0.12 * y,
  );
  const [trunk] = limb([V(0, -0.04, 0), V(0, 0.45, 0), V(0, 0.9, 0)], 0.014, 0.003, 6, [0.2, 0.14, 0.11]);
  return join([crown, trunk]);
}
