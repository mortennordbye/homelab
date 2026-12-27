import * as THREE from "three";

/** Woven cloth drawn to canvases: a normal map for the threads and a pale
 *  colour map for uneven dye. Seeded, tileable, no request. */

type ClothSpec = {
  /** Metres one tile covers. */
  span: number;
  size: number;
  /** Height of the thread relief, in pixels. */
  depth: number;
  height: (n: number, rnd: () => number) => Float32Array;
};

const TAU = Math.PI * 2;

const seeded = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** Low-frequency waves with whole periods over `n` pixels, so the sum tiles.
 *  Range -1 to 1. Whole periods also mean `n` sines are all there are. */
function waves(n: number, rnd: () => number, count: number, lo: number, hi: number) {
  const list = Array.from({ length: count }, () => {
    const a = rnd() * TAU;
    const f = lo + rnd() * (hi - lo);
    const [fx, fy, p] = [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rnd() * TAU];
    return { fx, fy, sine: Float64Array.from({ length: n }, (_, i) => Math.sin((TAU * i) / n + p)) };
  });
  // `n` is a power of two, so the mask wraps, negative numbers too.
  return (x: number, y: number) => {
    let sum = 0;
    for (const { fx, fy, sine } of list) sum += sine[(fx * x + fy * y) & (n - 1)];
    return sum / count;
  };
}

/** Plain weave, 4 px a thread. Uneven threads keep it from reading as a grid. */
function linenHeight(n: number, rnd: () => number) {
  const threads = n / 4;
  const warp = Array.from({ length: threads }, () => 0.55 + rnd() * 0.45);
  const weft = Array.from({ length: threads }, () => 0.55 + rnd() * 0.45);
  const crease = waves(n, rnd, 9, 1, 6);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = x >> 2;
      const j = y >> 2;
      const across = Math.sin(Math.PI * (((x & 3) + 0.5) / 4));
      const along = Math.sin(Math.PI * (((y & 3) + 0.5) / 4));
      const over = (i + j) % 2 === 0;
      const thread = over ? across * (0.6 + 0.4 * along) * warp[i] : along * (0.6 + 0.4 * across) * weft[j];
      h[y * n + x] = thread + crease(x, y) * 5;
    }
  }
  return h;
}

/** Corduroy, 32 wales a tile along v, with a nap that wanders. */
function cordHeight(n: number, rnd: () => number) {
  const wales = 32;
  const tall = Array.from({ length: wales }, () => 0.8 + rnd() * 0.2);
  const nap = waves(n, rnd, 10, 4, 24);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const w = (x / n) * wales;
      const ridge = Math.sqrt(Math.sin(Math.PI * (w % 1)));
      h[y * n + x] = ridge * tall[Math.floor(w)] * 5 + rnd() * 0.5 + nap(x, y) * 0.8;
    }
  }
  return h;
}

/** The jute rug's nubs, on the grid `weaveTexture` in textiles.tsx paints. */
function juteHeight(n: number) {
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const row = Math.floor((y / n) * 4);
      const u = ((x / n) * 4 + (row % 2 ? 0.5 : 0)) % 1;
      const v = ((y / n) * 4) % 1;
      const r = ((u - 0.5) / 0.46) ** 2 + ((v - 0.5) / 0.4) ** 2;
      h[y * n + x] = 6 * Math.sqrt(Math.max(0, 1 - r));
    }
  }
  return h;
}

const CLOTHS = {
  linen: { span: 0.5, size: 512, depth: 0.9, height: linenHeight },
  cord: { span: 0.4, size: 512, depth: 0.8, height: cordHeight },
  jute: { span: 0.03, size: 64, depth: 0.5, height: juteHeight },
} satisfies Record<string, ClothSpec>;

export type ClothKind = keyof typeof CLOTHS;

const cache = new Map<string, THREE.Texture>();

function canvasTexture(n: number, pixel: (i: number, out: Uint8ClampedArray) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    pixel(i, img.data);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function drawNormal(kind: ClothKind) {
  const { size: n, depth, height } = CLOTHS[kind];
  const h = height(n, seeded(17));
  return canvasTexture(n, (i, out) => {
    const x = i % n;
    const y = (i - x) / n;
    // Canvas y runs down and v runs up, hence the opposite sign on y.
    const dx = (h[y * n + ((x + n - 1) % n)] - h[y * n + ((x + 1) % n)]) * 0.5 * depth;
    const dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * 0.5 * depth;
    const k = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
    out[i * 4] = 127.5 + dx * k;
    out[i * 4 + 1] = 127.5 + dy * k;
    out[i * 4 + 2] = 127.5 + k;
  });
}

/** Slubs along both threads and soft patches; for cord, dark wale valleys too. */
function drawColour(kind: ClothKind) {
  const n = 512;
  const rnd = seeded(29);
  const patch = waves(n, rnd, 12, 1, 7);
  const cols = Array.from({ length: n }, () => rnd());
  const rows = Array.from({ length: n }, () => rnd());
  const t = canvasTexture(n, (i, out) => {
    const x = i % n;
    const y = (i - x) / n;
    let v = 240 + patch(x, y) * 12;
    if (kind === "cord") v -= 55 * (1 - Math.sin(Math.PI * ((x / 16) % 1))) + rnd() * 18;
    else v -= cols[x] * 12 + rows[y] * 16 + rnd() * 12;
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v;
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tiled(key: string, repeat: [number, number], draw: () => THREE.Texture) {
  const full = `${key}:${repeat}`;
  let t = cache.get(full);
  if (t) return t;
  let base = cache.get(key);
  if (!base) cache.set(key, (base = draw()));
  // A clone shares the canvas, so one upload serves every repeat.
  t = base.clone();
  t.repeat.set(...repeat);
  cache.set(full, t);
  return t;
}

/** Only the threads, for cloth with a colour map of its own. */
export function clothNormal(kind: ClothKind, size: [number, number] = [1, 1]) {
  const { span } = CLOTHS[kind];
  return tiled(`${kind}:n`, [size[0] / span, size[1] / span], () => drawNormal(kind));
}

/**
 * Maps for cloth on geometry whose UVs span `size` metres. RoundedBox UVs are
 * already in metres, so it takes the default. Shared: never dispose or mutate.
 * A normal map, not a bump map: StaticMerge leaves bump-mapped meshes unmerged.
 */
export function cloth(kind: ClothKind, size: [number, number] = [1, 1]) {
  const { span } = CLOTHS[kind];
  // Cord's valleys must sit on its wales; the others tile wider to hide repeats.
  const wide = kind === "cord" ? span : span * 1.7;
  return {
    normalMap: clothNormal(kind, size),
    defines: { STANDARD: "", CLOTH: "" },
    map: tiled(`${kind}:c`, [size[0] / wide, size[1] / wide], () => drawColour(kind)),
  };
}
