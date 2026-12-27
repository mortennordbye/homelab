"use client";

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cloth } from "@/components/materials/cloth";
import { lathe, loft, noise, once, smooth, surface, sweep, type V3 } from "./geo";
import { eased } from "./softgoods";

/** One finish for shoes, webbing and rubber, so they all merge into one mesh. */
export const MATTE = { roughness: 0.8, metalness: 0 } as const;
/** Polished leather, and the enamel of the extinguisher. */
export const POLISHED = { roughness: 0.42, metalness: 0 } as const;
const LINING = "#2c2b2a";

const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const range = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** A flat strap along a path. `out` is the way its broad face looks; `arch` drops its edges. */
export function ribbon(path: V3[], out: (p: V3, t: number) => V3, width: number, thick: number, arch = 0) {
  const pts = path.map((p) => new THREE.Vector3(...p));
  const last = pts.length - 1;
  const across = arch ? [-1, -0.5, 0, 0.5, 1] : [-1, 1];
  const rings = pts.map((c, i) => {
    const t = pts[Math.min(i + 1, last)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const n = new THREE.Vector3(...out(path[i], i / last));
    n.addScaledVector(t, -n.dot(t)).normalize();
    const s = t.clone().cross(n);
    const at = (u: number, h: number) =>
      c.clone().addScaledVector(s, (u * width) / 2).addScaledVector(n, h - arch * u * u).toArray() as V3;
    return [...across.map((u) => at(u, thick / 2)), ...across.toReversed().map((u) => at(u, -thick / 2))];
  });
  const shut = (i: number) => rings[i].map(() => path[i]);
  return loft([shut(0), ...rings, shut(last)]);
}

/** What makes one shoe unlike another. Metres, toe at +z, on y = 0. */
type Last = {
  /** The ankle opening: centre z, half length, half width. */
  hole: V3;
  rim: (c: number) => number;
  toe: number;
  /** How far the vamp runs forward before it turns up, and how far under the rim. */
  vamp: [number, number];
  sole: number;
};
const LOW: Last = { hole: [-0.056, 0.068, 0.028], rim: (c) => 0.073 + (c > 0 ? 0.013 : 0.027) * c * c, toe: 0.036, vamp: [0.064, 0.012], sole: 0.026 };
const BOOT: Last = { hole: [-0.074, 0.05, 0.033], rim: (c) => 0.148 + 0.008 * c * c, toe: 0.034, vamp: [0.028, 0.082], sole: 0.016 };

const HALF = 0.138;
/** The sole's outline at angle `a` from the toe, `e` outside the upper, and how far along the foot it is. */
function outline(a: number, e: number, side: number) {
  const z = (HALF + e) * pow(Math.cos(a), 0.96);
  const t = (z / HALF + 1) / 2;
  const w = 0.034 + 0.012 * smooth(0.3, 0.7, t) + e;
  return { x: -pow(Math.sin(a), 0.7) * w, mid: side * 0.009 * (smooth(0.5, 1, t) - 0.4), z, t };
}

/** The upper's skin: `a` round the foot from the toe, `v` from the sole to the rim. */
const skin = (l: Last, side: number) => (a: number, v: number, lift = 0): V3 => {
  const point = (a: number, v: number) => {
    const { x, mid, z, t } = outline(a, 0, side);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = l.sole - 0.006 + 0.005 * smooth(0.75, 1, t);
    const [ox, oy, oz] = [-pow(s, 0.75) * l.hole[2], l.rim(c), l.hole[0] + c * l.hole[1]];
    const b = [(1 - v) ** 3, 3 * v * (1 - v) ** 2, 3 * v * v * (1 - v), v ** 3];
    return new THREE.Vector3(
      (x + mid) * b[0] + (x * 1.04 + mid) * b[1] + ox * 1.1 * b[2] + ox * b[3],
      y * b[0] + (y + l.toe) * b[1] + (oy - l.vamp[1]) * b[2] + oy * b[3],
      z * b[0] + z * b[1] + (oz + l.vamp[0] * Math.max(0, c)) * b[2] + oz * b[3],
    );
  };
  const p = point(a, v);
  if (lift) {
    const n = point(a + 0.02, v).sub(point(a - 0.02, v)).cross(point(a, v - 0.02).sub(point(a, v + 0.02)));
    p.addScaledVector(n.normalize(), lift);
  }
  return p.toArray() as V3;
};

const N = 32;
const round = (f: (a: number) => V3) => Array.from({ length: N }, (_, i) => f((i / N) * Math.PI * 2));

function upper(l: Last, side: number) {
  const at = skin(l, side);
  const lip = (k: number, dy: number) =>
    round((a) => { const [x, y, z] = at(a, 1); return [x * k, y + dy, l.hole[0] + (z - l.hole[0]) * k]; });
  return loft([lip(0.84, -0.01), lip(0.86, 0), lip(0.93, 0.0025), ...range(9).map((v) => round((a) => at(a, 1 - v)))]);
}

/** The dark inside, down to the insole. */
function lining(l: Last) {
  const ring = (k: number, y?: number) =>
    round((a) => [-pow(Math.sin(a), 0.75) * l.hole[2] * k, y ?? l.rim(Math.cos(a)) - 0.007, l.hole[0] + Math.cos(a) * l.hole[1] * k]);
  return loft([ring(0.02, 0.036), ring(0.9, 0.036), ring(0.86)]);
}

/** One step of the skin's own grid. A patch off that grid breaks through it in teeth. */
const A = (Math.PI * 2) / N;
const V = 1 / 9;

/** A second layer sewn onto the skin, its edges sunk into it. */
function patch(l: Last, side: number, [a0, a1]: [number, number], v: (u: number) => [number, number], nu = 10, nv = 4) {
  const at = skin(l, side);
  return surface(nu, nv, (i, j) => {
    const u = i / nu;
    const [lo, hi] = v(u);
    const rim = i === 0 || i === nu || j === 0 || j === nv;
    return at(a0 + (a1 - a0) * u, hi + ((lo - hi) * j) / nv, rim ? -0.0006 : 0.0022);
  });
}

function sole(l: Last, side: number, heel: boolean) {
  const under = (t: number) =>
    0.005 * smooth(0.78, 1, t) + (heel ? 0.011 * smooth(0.3, 0.33, t) * (1 - smooth(0.42, 0.62, t)) : 0);
  const ring = (e: number, h: number, flat = 1) =>
    round((a) => {
      const { x, mid, z, t } = outline(a, e, side);
      const top = l.sole + 0.005 * smooth(0.75, 1, t) + (heel ? 0 : 0.004 * (1 - smooth(0.1, 0.5, t)));
      return [x * flat + mid, under(t) + (top - under(t)) * h, z];
    });
  return loft(
    heel
      ? [ring(-0.004, 1), ring(0.003, 0.98), ring(0.0036, 0.75), ring(0.001, 0.04), ring(-0.003, 0), ring(-0.003, 0, 0)]
      : [ring(-0.004, 1), ring(0.0016, 1), ring(0.0032, 0.88), ring(0.0034, 0.52), ring(0.0016, 0.46), ring(0.0034, 0.4), ring(0.002, 0.06), ring(-0.002, 0), ring(-0.002, 0, 0)],
  );
}

function laces(side: number) {
  const at = skin(LOW, side);
  const bars = [0.6, 0.71, 0.82, 0.93].map((v, k) => {
    const a = 0.34 + (v - 0.6) * 1.05;
    const tilt = (k % 2 ? 1 : -1) * 0.022;
    return sweep(range(4).map((u) => at(a * (2 * u - 1), v + tilt * (2 * u - 1), 0.0022 + 0.0028 * Math.sin(Math.PI * u))), 0.0025, 4);
  });
  const [, y, z] = at(0, 0.93, 0.006);
  const bow = [-1, 1].flatMap((s) => [
    sweep(eased([[0, y, z], [s * 0.017, y + 0.006, z + 0.004], [s * 0.034, y - 0.007, z + 0.012], [s * 0.026, y - 0.009, z + 0.018], [0, y - 0.001, z + 0.004]], 9), 0.0019, 4),
    sweep(eased([[0, y, z], [s * 0.014, y - 0.001, z + 0.014], [s * 0.026, y - 0.017, z + 0.027 + s * 0.004]], 5), 0.0019, 4),
  ]);
  return mergeGeometries([...bars, ...bow])!;
}

type ShoeKind = "sneaker" | "boot";

/** One shoe. The two sides are built apart: a mirrored transform would stay out of the merge. */
function Shoe({ kind, colour, side }: { kind: ShoeKind; colour: string; side: 1 | -1 }) {
  const key = `${kind}${side}`;
  const low = kind === "sneaker";
  const l = low ? LOW : BOOT;
  const pale = "#d8d2c6";
  const main = once(`${key}-upper`, () =>
    mergeGeometries(
      low
        ? [
            upper(l, side),
            ribbon(eased([[0, 0.076, 0.034], [0, 0.092, 0.008], [0, 0.108, -0.007], [0, 0.119, -0.011]], 6), () => [0, 0.6, 1], 0.042, 0.007, 0.007),
          ]
        : [
            upper(l, side),
            // The pull tab at the heel.
            ribbon(eased([[0, 0.135, -0.1255], [0, 0.166, -0.127], [0, 0.172, -0.1215], [0, 0.166, -0.116], [0, 0.14, -0.1155]], 8), (_, t) => [0, Math.sin(Math.PI * t), 2 * t - 1], 0.016, 0.0022),
          ],
    )!,
  );
  const trim = once(`${key}-trim`, () =>
    mergeGeometries(
      low
        ? [
            patch(l, side, [-5 * A, 5 * A], () => [0, 3 * V], 10, 3),
            patch(l, side, [12 * A, 20 * A], () => [0, 7 * V], 8, 7),
            // Eyestays either side of the laces.
            patch(l, side, [2 * A, 5 * A], () => [5 * V, 1], 3, 4),
            patch(l, side, [-5 * A, -2 * A], () => [5 * V, 1], 3, 4),
          ]
        : [-1, 1].map((s) => patch(l, side, [s * 1.62 - 0.52, s * 1.62 + 0.52], (u) => [0.93 - 0.36 * Math.sin(Math.PI * u) ** 0.6, 0.985], 8, 4)),
    )!,
  );
  const shade = new THREE.Color(colour).multiplyScalar(low ? 0.74 : 0.6).getStyle();
  return (
    <>
      <mesh geometry={main} castShadow receiveShadow><meshStandardMaterial {...(low ? MATTE : POLISHED)} color={colour} /></mesh>
      <mesh geometry={trim} castShadow={false} receiveShadow><meshStandardMaterial {...MATTE} color={shade} /></mesh>
      <mesh geometry={once(`${key}-sole`, () => sole(l, side, !low))} castShadow receiveShadow>
        <meshStandardMaterial {...MATTE} color={low ? pale : "#5a4530"} />
      </mesh>
      <mesh geometry={once(`${kind}-lining`, () => lining(l))} castShadow={false} receiveShadow>
        <meshStandardMaterial {...MATTE} color={LINING} />
      </mesh>
      {low && (
        <mesh geometry={once(`${key}-laces`, () => laces(side))} castShadow={false} receiveShadow>
          <meshStandardMaterial {...MATTE} color={pale} />
        </mesh>
      )}
    </>
  );
}

/** A pair side by side on y = 0, toes to +z. About 0.2 wide and 0.28 long. */
export function Pair({ position, turn = 0, kind, colour }: { position: V3; turn?: number; kind: ShoeKind; colour: string }) {
  return (
    <group position={position} rotation={[0, turn, 0]}>
      {([-1, 1] as const).map((s) => (
        // Kicked off by hand, so never quite square to each other.
        <group key={s} position={[s * 0.051, 0, s * 0.008]} rotation={[0, s * 0.045, 0]}>
          <Shoe kind={kind} colour={colour} side={s} />
        </group>
      ))}
    </group>
  );
}

/** Knitted wool. The cord map's wales read as ribs, with u in rib widths of 1/80 m. */
const knit = (colour: string) => <meshStandardMaterial {...cloth("cord")} color={colour} roughness={0.95} metalness={0} />;

/** A ribbed beanie set down on its cuff, the crown slumped to one side. */
export function Beanie({ position, turn = 0, colour }: { position: V3; turn?: number; colour: string }) {
  const g = once("beanie", () => {
    const profile: [number, number][] = [[0.002, 0.137], [0.03, 0.135], [0.057, 0.126], [0.078, 0.108], [0.09, 0.086], [0.094, 0.066], [0.0945, 0.06], [0.101, 0.061], [0.105, 0.055], [0.1065, 0.03], [0.105, 0.007], [0.1, 0.001], [0.094, 0.002]];
    const n = 44;
    return surface(n, profile.length - 1, (i, j) => {
      const a = ((i % n) / n) * Math.PI * 2;
      const [r0, h] = profile[j];
      const up = smooth(0.06, 0.137, h);
      const r = r0 * (1 + noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6 + h * 12, 5) * 0.07 * (0.4 + up));
      const dent = Math.exp(-(((Math.cos(a) * r - 0.02) / 0.035) ** 2)) * 0.016 * up;
      return [Math.cos(a) * r * 1.06 + up * 0.02, h - dent + (h > 0.05 && h < 0.063 ? noise(Math.cos(a) * 2, Math.sin(a) * 2, 8) * 0.004 : 0), Math.sin(a) * r * 0.92];
    }, (i, j) => [(i / n) * 0.8, (1 - j / 12) * 0.2]);
  });
  return <mesh position={position} rotation={[0, turn, 0]} geometry={g} castShadow>{knit(colour)}</mesh>;
}

/** A thick scarf folded in five, its fringed end out on the shelf in front. */
export function Scarf({ position, turn = 0, colour }: { position: V3; turn?: number; colour: string }) {
  const g = once("scarf", () => {
    const W = 0.2;
    const path: V3[] = [];
    for (let k = 0; k < 5; k++) {
      const y = 0.0105 + k * 0.0232;
      // The first layer has to start at the front, where the fringe lies.
      const s = k % 2 ? 1 : -1;
      const reach = 0.086 - ((k * 7) % 5) * 0.0025;
      for (const u of [-1, -0.5, 0, 0.5, 1]) path.push([0, y + (1 - u * u) * 0.003 * Math.cos(k * 2), s * u * reach]);
      if (k < 4) path.push([0, y + 0.0116, s * (reach + 0.0125)]);
    }
    const line = eased(path, 64);
    const out = (p: V3, t: number): V3 => {
      const i = Math.min(line.length - 2, Math.round(t * (line.length - 1)));
      const [a, b] = [line[Math.max(0, i - 1)], line[i + 1]];
      return [0, b[2] - a[2], a[1] - b[1]];
    };
    const wool = ribbon(line, out, W, 0.019, 0.0015);
    const fringe = Array.from({ length: 18 }, (_, k) => {
      const x = (k / 17 - 0.5) * (W - 0.012);
      const f = noise(k * 1.7, 3) * 0.007;
      return sweep([[x, 0.01, 0.08], [x + f * 0.4, 0.007, 0.1], [x + f, 0.0036, 0.128 + f]], (t) => 0.0042 - t * 0.0012, 4);
    });
    const g = mergeGeometries([wool, ...fringe])!;
    // The layers never lie square on each other. Shifted here, since a path that
    // wanders sideways would swing the wide edges at every fold.
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.006 * Math.sin(p.getY(i) * 95) + noise(p.getZ(i) * 30, p.getY(i) * 30, 6) * 0.003);
    return g;
  });
  return (
    <mesh position={position} rotation={[0, turn, 0]} geometry={g} castShadow>
      <meshStandardMaterial {...cloth("linen")} color={colour} roughness={0.96} metalness={0} />
    </mesh>
  );
}

/** A six-panel cap, peak to +z. */
export function Cap({ position, turn = 0, colour }: { position: V3; turn?: number; colour: string }) {
  const g = once("cap", () => {
    const n = 48;
    const crown = surface(n, 11, (i, j) => {
      const a = ((i % n) / n) * Math.PI * 2;
      const t = (j / 11) * 1.62;
      const seam = 1 - 0.022 * Math.max(0, 1 - Math.abs(Math.sin(a * 3)) * 3.2) * Math.min(1, t * 3);
      const r = pow(Math.sin(Math.min(t, Math.PI / 2)), 0.86) * seam;
      const front = Math.max(0, Math.sin(a));
      return [Math.cos(a) * r * 0.082, Math.max(0, pow(Math.cos(Math.min(t, Math.PI / 2)), 0.8)) * (0.108 + front * 0.006) + (t > 1.6 ? 0 : 0.002), Math.sin(a) * r * 0.098];
    });
    const peak = (u: number, v: number, under: number): V3 => {
      const a = u * 1.2;
      const edge = Math.min(1, (1 - Math.abs(u)) * 8, (1 - v) * 8);
      return [0.082 * Math.sin(a) * (1 + 0.05 * v), 0.024 - 0.02 * u * u - 0.01 * v * v - under * 0.0045 * edge, 0.097 * Math.cos(a) + 0.072 * v * Math.cos((u * Math.PI) / 2) ** 0.55];
    };
    const button = lathe([[0, 0.117], [0.006, 0.1155], [0.0075, 0.111], [0.004, 0.105]], 8);
    return mergeGeometries([
      crown,
      surface(18, 7, (i, j) => peak((i / 18) * 2 - 1, 1 - j / 7, 0)),
      surface(18, 7, (i, j) => peak(1 - (i / 18) * 2, 1 - j / 7, 1)),
      button,
    ])!;
  });
  return (
    <mesh position={position} rotation={[0, turn, 0]} geometry={g} castShadow receiveShadow>
      <meshStandardMaterial {...MATTE} color={colour} />
    </mesh>
  );
}

/** The duffel's skin at `x` along it and `f` round it from the top, `lift` outside the cloth. */
function duffel(x: number, f: number, lift = 0, scale = 1): V3 {
  const e = Math.abs(x) / 0.21;
  const [c, s] = [Math.cos(f), Math.sin(f)];
  const tall = 0.232 - 0.024 * smooth(0.1, 1, 1 - e) - 0.012 * smooth(0.8, 1, e);
  const mid = 0.01 + tall * 0.46;
  const crease = noise(x * 26, f * 2.2, 11) * 0.0045 + noise(x * 60 + f * 3, f * 1.5, 4) * 0.0022;
  // The straps pull the cloth in where they run.
  const pinch = 0.004 * Math.exp(-(((Math.abs(x) - 0.088) / 0.016) ** 2));
  const r = (c > -0.7 ? crease * (0.5 + 0.5 * smooth(-0.7, 0, c)) - pinch : 0) + lift;
  return [
    x,
    mid + (c > 0 ? (tall * 0.54 + r) * pow(c, 0.82) : (tall * 0.46 + lift) * pow(c, 0.5)) * scale,
    (0.114 - 0.006 * e * e + r) * pow(s, 0.8) * scale,
  ];
}

export const duffelBody = () =>
  once("duffel", () => {
    const n = 40;
    const end: [number, number][] = [[0.219, 0], [0.2185, 0.45], [0.216, 0.8], [0.212, 0.96]];
    const rows = [
      ...end.map(([x, k]) => [-x, k]),
      ...range(24).map((t) => [-0.21 + t * 0.42, 1]),
      ...end.toReversed().map(([x, k]) => [x, k]),
    ];
    return surface(n, rows.length - 1, (i, j) => {
      const [x, k] = rows[j];
      const [, y, z] = duffel(THREE.MathUtils.clamp(x, -0.21, 0.21), ((i % n) / n) * Math.PI * 2, 0, k);
      return [x, y, z];
    }, (i, j) => [(i / n) * 0.75, rows[j][0]]);
  });

const RADIAL = (p: V3): V3 => [0, p[1] - 0.12, p[2]];

/** Webbing, handles and the piping round both ends. */
const duffelStraps = () =>
  once("duffel-straps", () => {
    const strap = [-1, 1].map((s) => {
      const up = [2.35, 2, 1.7, 1.4, 1.1, 0.85, 0.62].map((f) => duffel(0.088, s * f, 0.0028));
      const arch: V3[] = [[0.078, 0.262, s * 0.05], [0.054, 0.297, s * 0.026], [0.024, 0.312, s * 0.013]];
      const half = [...up, ...arch];
      return ribbon(eased([...half, ...half.toReversed().map(([x, y, z]) => [-x, y, z] as V3)], 60), RADIAL, 0.026, 0.0035);
    });
    const piping = [-1, 1].map((s) => {
      const ring = range(28).map((t) => duffel(s * 0.2095, t * Math.PI * 2, 0.0012));
      return sweep(ring, 0.0042, 5);
    });
    const grip = sweep(eased([[-0.042, 0.306, 0], [0, 0.313, 0], [0.042, 0.306, 0]], 6), 0.017, 10);
    return mergeGeometries([...strap, ...piping, grip])!;
  });

const zipLine = (lift: number) => range(20).map((t) => duffel(-0.185 + t * 0.37, 0, lift));

/** The parts of the gym bag that never change: straps, zip and rings. */
export function DuffelTrim() {
  return (
    <>
      <mesh geometry={duffelStraps()} castShadow receiveShadow><meshStandardMaterial {...MATTE} color="#2c2f33" /></mesh>
      <mesh geometry={once("duffel-tape", () => ribbon(zipLine(0.0012), () => [0, 1, 0], 0.03, 0.002, 0.0012))} castShadow={false} receiveShadow>
        <meshStandardMaterial {...MATTE} color="#2c2f33" />
      </mesh>
      <mesh
        geometry={once("duffel-metal", () => {
          const [x, y] = duffel(0.13, 0, 0.004);
          const rings = [-1, 1].map((s) => {
            const [, ry] = duffel(s * 0.2, 0);
            return sweep(range(14).map((t) => { const a = t * Math.PI * 2; return [s * (0.222 + 0.003 * Math.cos(a)), ry - 0.05 + Math.cos(a) * 0.015, Math.sin(a) * 0.017] as V3; }), 0.0022, 5);
          });
          return mergeGeometries([
            ribbon(zipLine(0.003), () => [0, 1, 0], 0.007, 0.002),
            ribbon([[x - 0.008, y, 0], [x + 0.008, y, 0]], () => [0, 1, 0], 0.012, 0.006),
            ribbon([[x + 0.006, y + 0.003, 0], [x + 0.022, y + 0.002, 0.006], [x + 0.034, y - 0.001, 0.011]], () => [0, 1, 0], 0.007, 0.002),
            ...rings,
          ])!;
        })}
        castShadow={false}
        receiveShadow
      >
        <meshStandardMaterial color="#8b949e" roughness={0.45} metalness={0.4} />
      </mesh>
    </>
  );
}
