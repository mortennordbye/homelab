/** The shape of the fjord. Pure numbers, so that the worker and the page share it. */

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ss = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x: number, z: number) => {
  const i = Math.floor(x),
    j = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const f = s(x - i),
    g = s(z - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g);
};
function fbm(x: number, z: number, n: number) {
  let a = 0.5,
    s = 0;
  for (let i = 0; i < n; i++) {
    s += a * noise(x, z);
    x = x * 2.03 + 17.1;
    z = z * 2.03 + 9.7;
    a *= 0.5;
  }
  return s;
}
function ridged(x: number, z: number) {
  let a = 0.55,
    s = 0,
    w = 1;
  for (let i = 0; i < 5; i++) {
    const n = (1 - Math.abs(noise(x, z) * 2 - 1)) ** 2 * w;
    s += n * a;
    w = Math.min(1, n * 1.7);
    x = x * 2.07 + 11.3;
    z = z * 2.07 + 5.1;
    a *= 0.5;
  }
  return s;
}

/* Geirangerfjord, at half its width and 0.62 of its height. `land.bin` holds the
   real heights in quarter metres: each value is the step from its west
   neighbour, first all low bytes, then all high bytes, in gzip. */
const W = 740,
  H = 800,
  PX = 4.47,
  UP = 0.62;
/** The pixel that is the origin of the world. */
const AX = 610,
  AY = 552;
export const EDGES = { x0: -(H - 4 - AY) * PX, x1: (AY - 4) * PX, z0: -(AX - 4) * PX, z1: (W - 4 - AX) * PX };

/** The low sun. */
const AZ = (-18 * Math.PI) / 180,
  EL = (11 * Math.PI) / 180;
export const SUN = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)] as const;

/** Heights, and the distance to the shore. Negative is in the water. */
export type Grids = { dem: Float32Array; dist: Float32Array };

export function readGrids(bytes: Uint8Array): Grids {
  const N = W * H;
  const dem = new Float32Array(N),
    wet = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    let v = 0;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      v += ((bytes[i] | (bytes[N + i] << 8)) << 16) >> 16;
      wet[i] = v < 6 ? 1 : 0;
      dem[i] = (v / 4) * UP;
    }
  }
  const away = (from: number) => {
    const a = Float32Array.from(wet, (w) => (w === from ? 1e6 : 0));
    const near = (i: number, j: number, d: number) => {
      if (a[j] + d < a[i]) a[i] = a[j] + d;
    };
    for (let y = 1; y < H; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        near(i, i - 1, 1);
        near(i, i - W, 1);
        near(i, i - W - 1, 1.414);
        near(i, i - W + 1, 1.414);
      }
    for (let y = H - 2; y >= 0; y--)
      for (let x = W - 2; x > 0; x--) {
        const i = y * W + x;
        near(i, i + 1, 1);
        near(i, i + W, 1);
        near(i, i + W + 1, 1.414);
        near(i, i + W - 1, 1.414);
      }
    return a;
  };
  const dry = away(0),
    sea = away(1);
  let dist = dry.map((v, i) => (v - sea[i]) * PX);
  for (let p = 0; p < 6; p++) {
    const n = dist.slice();
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        n[i] = (dist[i] * 2 + dist[i - 1] + dist[i + 1] + dist[i - W] + dist[i + W]) / 6;
      }
    dist = n;
  }
  return { dem, dist };
}

const cubic = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function pick(g: Float32Array, x: number, z: number) {
  const u = Math.min(W - 3, Math.max(1, AX + z / PX)),
    v = Math.min(H - 3, Math.max(1, AY - x / PX));
  const i = Math.floor(u),
    j = Math.floor(v),
    f = u - i;
  const row = (k: number) => {
    const o = (j + k) * W + i;
    return cubic(g[o - 1], g[o], g[o + 1], g[o + 2], f);
  };
  return cubic(row(-1), row(0), row(1), row(2), v - j);
}

export type Terrain = ReturnType<typeof terrain>;
/** Metres in the world. The path runs towards -z, with the water on the +x side. */
export function terrain({ dem, dist }: Grids) {
  const real = (x: number, z: number) => pick(dem, x, z);
  const shore = (x: number, z: number) => pick(dist, x, z);
  /** The meadow. The only land that is not there in the real fjord. */
  const meadow = (x: number, z: number) => ss(z, -330, -250) * ss(-z, -120, -50) * (1 - ss(x, 120, 200));
  /** x at a given distance from the water. */
  const at = (d: number, z: number) => {
    let lo = -250,
      hi = 160;
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2;
      if (shore(m, z) > d) lo = m;
      else hi = m;
    }
    return lo;
  };
  const church = { x: at(25, -92), y: 0, z: -92 };
  const cabin = { x: at(17, -46), y: 0, z: -46 };
  let levelled = false;
  const height = (x: number, z: number, fine = true) => {
    const d = shore(x, z);
    if (d < 0) return Math.max(-14, d * 0.45) - 0.35;
    const rock = Math.max(real(x, z), 0) * ss(d, 0, 14);
    let y = rock + ss(rock, 14, 60) * (ridged(x * 0.017, z * 0.017) - 0.4) * 16;
    const m = meadow(x, z);
    if (m > 0) {
      const soft =
        ss(d, 0, 9) * 2.2 +
        ss(d, 4, 46) * 8 +
        ss(d, 34, 100) * 9 +
        (fbm(x * 0.03, z * 0.03, 3) - 0.45) * 6 * ss(d, 8, 30);
      y = lerp(y, lerp(soft, y, ss(d, 62, 165)), m);
    }
    if (levelled) y = lerp(church.y, y, ss(Math.hypot(x - church.x, z - church.z), 8, 19));
    return y + (fine ? (noise(x * 0.45, z * 0.45) - 0.5) * 0.2 * ss(d, 1, 5) : 0);
  };
  church.y = height(church.x, church.z, false) + 2.6;
  levelled = true;
  cabin.y = height(cabin.x, cabin.z) + 0.15;

  const bends = new Map<number, number>();
  /** The middle of the path at a given depth. */
  const path = (z: number) => {
    const k = Math.round(z * 2);
    let x = bends.get(k);
    if (x === undefined) bends.set(k, (x = at(31 + Math.sin(k * 0.021) * 7 + Math.sin(k * 0.05) * 2, k / 2)));
    return x;
  };
  /** How much of the sun comes past the mountains. */
  const lit = (x: number, y: number, z: number, stride = 1.13) => {
    let m = 1;
    for (let t = 25; t < 2300; t *= stride) {
      const over = y + SUN[1] * t - Math.max(0, real(x + SUN[0] * t, z + SUN[2] * t));
      m = Math.min(m, ss(over / t, -0.035, 0.05));
      if (m <= 0) return 0;
    }
    return m;
  };
  /** How thick the wood is. */
  const woods = (x: number, z: number, y: number, d: number) => {
    if (d < 7) return 0;
    const e = 7;
    const steep = Math.hypot(real(x + e, z) - real(x - e, z), real(x, z + e) - real(x, z - e)) / (2 * e);
    const line = 330 + noise(x * 0.006, z * 0.006) * 170;
    return (
      ss(-steep, -1.75, -1.05) *
      ss(-y, -line, -line + 90) *
      ss(noise(x * 0.012 + 9, z * 0.012) * 0.6 + noise(x * 0.04, z * 0.04) * 0.4, 0.14, 0.36) *
      (1 - meadow(x, z) * (1 - ss(d, 88, 118)))
    );
  };
  /** Somewhere a visitor or a flower can be. */
  const open = (x: number, z: number) => {
    const d = shore(x, z);
    return d > 1.2 && d < 125 && meadow(x, z) > 0.6;
  };
  return { shore, meadow, at, height, path, lit, woods, open, church, cabin };
}
