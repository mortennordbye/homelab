import * as THREE from "three";

/** Geometry, finishes and drawn textures the appliances share. Everything here
 *  is cached and shared, so never mutate or dispose it. */

/** Brushed steel. Low metalness: the room's reflections are dim, and a full
 *  metal comes back near black. */
export const STEEL = { color: "#b4b6b6", roughness: 0.36, metalness: 0.42, envMapIntensity: 1.8 } as const;
/** Handles, knobs and rims: the same steel, polished. */
export const BRIGHT = { color: "#c6c8c8", roughness: 0.2, metalness: 0.55, envMapIntensity: 2.4 } as const;
export const BLACK = { color: "#17181a", roughness: 0.46, metalness: 0.1 } as const;
/** Holes, slots and gaskets. */
export const VOID = { color: "#060607", roughness: 0.95, metalness: 0 } as const;
/** Black glass over a drawn map. */
export const GLOSS = { roughness: 0.09, metalness: 0, envMapIntensity: 3.2 } as const;

const geometries = new Map<string, THREE.BufferGeometry>();

function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geometries.get(key);
  if (!g) geometries.set(key, (g = make()));
  return g;
}

function build(position: number[], normal: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Edges that turn less than this are shaded round, the rest stay sharp. */
const CREASE = 0.85;

/** [inset from the outline, z, corner radius there]. The radius defaults to
 *  the outline's own, less the inset. */
export type Profile = readonly (readonly [number, number, number?])[];

/**
 * A section swept round a rounded rectangle in the XY plane, facing +z: a
 * frame, a bevelled plate, a pressed bowl. With `r` at half the size it is a
 * turned part. Walk the section from the outer back edge to the inner front,
 * or the faces come out inside out. `cap` fills the middle; `up` lays it down
 * with +z pointing up. UVs are 0..1 across the outline.
 */
export function sweep(
  w: number,
  h: number,
  r: number,
  profile: Profile,
  { cap = false, up = false, seg = 5 }: { cap?: boolean; up?: boolean; seg?: number } = {},
) {
  return cached(`s${w},${h},${r},${profile.join(";")},${cap},${up},${seg}`, () => {
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const n = 4 * (seg + 1);

    const row = (k: number, out: number, front: number) => {
      const [inset, z, own] = profile[k];
      const rad = own ?? Math.max(r - inset, 0);
      for (let i = 0; i < n; i++) {
        const q = Math.floor(i / (seg + 1));
        const a = ((q + (i % (seg + 1)) / seg) * Math.PI) / 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const x = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - inset - rad) + c * rad;
        const y = (q < 2 ? 1 : -1) * (h / 2 - inset - rad) + s * rad;
        position.push(x, y, z);
        normal.push(c * out, s * out, front);
        uv.push(x / w + 0.5, y / h + 0.5);
      }
      return position.length / 3 - n;
    };
    const near = (a: number, b: number) =>
      Math.hypot(...[0, 1, 2].map((k) => position[a * 3 + k] - position[b * 3 + k])) < 1e-6;

    // Per segment: its normal in the section plane, scaled by its length.
    const segs = profile.slice(1).map(([i, z], k) => [z - profile[k][1], i - profile[k][0]] as const);
    let last = -1;
    segs.forEach(([out, front], k) => {
      const len = Math.hypot(out, front);
      const blend = (other?: readonly [number, number]) => {
        if (other) {
          const l = Math.hypot(...other);
          if ((other[0] * out + other[1] * front) / (l * len) > Math.cos(CREASE)) {
            const [a, b] = [other[0] + out, other[1] + front];
            const m = Math.hypot(a, b);
            return [a / m, b / m, 1];
          }
        }
        return [out / len, front / len, 0];
      };
      const start = blend(segs[k - 1]);
      const end = blend(segs[k + 1]);
      const a = start[2] && last >= 0 ? last : row(k, start[0], start[1]);
      const b = row(k + 1, end[0], end[1]);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (!near(a + i, a + j)) index.push(a + i, a + j, b + j);
        if (!near(b + i, b + j)) index.push(a + i, b + j, b + i);
      }
      last = b;
    });
    if (cap) {
      const z = profile[profile.length - 1][1];
      const c = position.length / 3;
      position.push(0, 0, z);
      normal.push(0, 0, 1);
      uv.push(0.5, 0.5);
      const e = row(profile.length - 1, 0, 1);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (!near(e + i, e + j)) index.push(c, e + i, e + j);
      }
    }
    const g = build(position, normal, uv, index);
    if (up) g.rotateX(-Math.PI / 2);
    return g;
  });
}

const edge = (inset: number, t: number, b: number, inner: boolean): [number, number][] => {
  const p: [number, number][] = [
    [0, -b],
    [0.3 * b, -0.3 * b],
    [b, 0],
  ];
  return inner ? p.reverse().map(([i, z]) => [inset - i, t + z]) : p.map(([i, z]) => [i, t + z]);
};

/** A flat plate `t` thick with its front edge rounded by `b`. */
export const plate = (w: number, h: number, r: number, t: number, b: number, up = false) =>
  sweep(w, h, r, [[0, 0], ...edge(0, t, b, false)], { cap: true, up });

/** A frame `bar` wide and `t` thick, both front edges rounded by `b`. */
export const frame = (w: number, h: number, r: number, bar: number, t: number, b: number, up = false) =>
  sweep(w, h, r, [[0, 0], ...edge(0, t, b, false), ...edge(bar, t, b, true), [bar, 0]], { up });

/** A turned part standing on y = 0: [radius, height] from the bottom up. */
export const turned = (points: readonly (readonly [number, number])[], seg = 6) => {
  const R = Math.max(...points.map((p) => p[0]));
  return sweep(R * 2, R * 2, R, points.map(([r, y]) => [R - r, y] as const), { up: true, seg, cap: true });
};

/** Many small rectangles or, with `h` left out, discs `w` across, in one plane. */
export function marks(at: readonly (readonly [number, number, number, number?])[], seg = 10) {
  return cached(`m${at.join(";")},${seg}`, () => {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const add = (x: number, y: number) => {
      position.push(x, y, 0);
      uv.push(0, 0);
    };
    for (const [x, y, w, h] of at) {
      const b = position.length / 3;
      if (h !== undefined) {
        add(x - w / 2, y - h / 2);
        add(x + w / 2, y - h / 2);
        add(x + w / 2, y + h / 2);
        add(x - w / 2, y + h / 2);
        index.push(b, b + 1, b + 2, b, b + 2, b + 3);
        continue;
      }
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        add(x + (Math.cos(a) * w) / 2, y + (Math.sin(a) * w) / 2);
        if (i > 1) index.push(b, b + i - 1, b + i);
      }
    }
    const normal = position.map((_, i) => (i % 3 === 2 ? 1 : 0));
    return build(position, normal, uv, index);
  });
}

const textures = new Map<string, THREE.CanvasTexture>();

/** Draws once per key. `colour` false for data such as a normal map. */
export function drawn(
  key: string,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, rnd: () => number) => void,
  { colour = true, repeat = [1, 1] }: { colour?: boolean; repeat?: [number, number] } = {},
) {
  let t = textures.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let s = 13;
  draw(c.getContext("2d")!, () => (s = (s * 16807) % 2147483647) / 2147483647);
  t = new THREE.CanvasTexture(c);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  textures.set(key, t);
  return t;
}

/** Fine horizontal brushing, close to white, to go under STEEL. */
export const brushed = () =>
  drawn("brushed", 256, 256, (g, rnd) => {
    g.fillStyle = "#ececec";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = rnd() < 0.5 ? 255 : 190;
      g.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.11})`;
      const [x, y, w] = [rnd() * 256, Math.floor(rnd() * 256), 60 + rnd() * 196];
      g.fillRect(x, y, w, 1);
      if (x + w > 256) g.fillRect(x - 256, y, w, 1);
    }
  });

const N = 256;

/** Tiling value noise, 0..1, `cells` across. */
function noise(rnd: () => number, cells: number) {
  const grid = Array.from({ length: cells * cells }, rnd);
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (px: number, py: number) => {
    const [x, y] = [(px / N) * cells, (py / N) * cells];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [ease(x - i), ease(y - j)];
    const at = (a: number, b: number) => grid[(a % cells) + (b % cells) * cells];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

function pixels(g: CanvasRenderingContext2D, at: (x: number, y: number) => [number, number, number]) {
  const d = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) d.data.set([...at(x, y), 255], (y * N + x) * 4);
  g.putImageData(d, 0, 0);
}

/** The same picture at another repeat; the upload is shared. */
function repeated(t: THREE.CanvasTexture, key: string, repeat: [number, number]) {
  let c = textures.get(`${key}:${repeat}`);
  if (!c) {
    c = t.clone();
    c.repeat.set(...repeat);
    textures.set(`${key}:${repeat}`, c);
  }
  return c;
}

/** Trowelled render: a cloudy tint, about 0.7 linear on average, and the grain
 *  as normals. */
export function render(repeat: [number, number]) {
  const map = drawn("render", N, N, (g, rnd) => {
    const [a, b, c] = [noise(rnd, 4), noise(rnd, 11), noise(rnd, 90)];
    pixels(g, (x, y) => {
      const v = 200 + a(x, y) * 26 + b(x, y) * 14 + c(x, y) * 15 - (rnd() > 0.996 ? 55 : 0);
      return [v, v, v * 0.985];
    });
  });
  const normalMap = drawn(
    "renderNormal",
    N,
    N,
    (g, rnd) => {
      const [a, b, c] = [noise(rnd, 14), noise(rnd, 48), noise(rnd, 120)];
      const height = (x: number, y: number) => a(x, y) * 2.4 + b(x, y) * 1.1 + c(x, y) * 0.7;
      pixels(g, (x, y) => {
        const dx = height(x, y) - height(x + 1, y);
        const dy = height(x, y + 1) - height(x, y);
        const l = Math.hypot(dx, dy, 1);
        return [(dx / l) * 127 + 128, (dy / l) * 127 + 128, 127 / l + 128];
      });
    },
    { colour: false },
  );
  return { map: repeated(map, "render", repeat), normalMap: repeated(normalMap, "renderNormal", repeat) };
}

/** Tiling cloud noise in three octaves, a different field in red, green and
 *  blue, so a shader gets its fbm in one read. */
export const clouds = () =>
  drawn(
    "clouds",
    N,
    N,
    (g, rnd) => {
      const fields = [0, 1, 2].map(() => [noise(rnd, 6), noise(rnd, 13), noise(rnd, 29)]);
      pixels(g, (x, y) => {
        const [r, gr, b] = fields.map(([a, c, d]) => {
          const v = a(x, y) * 0.55 + c(x, y) * 0.3 + d(x, y) * 0.15;
          return Math.max(0, Math.min(1, (v - 0.5) * 1.5 + 0.5)) * 255;
        });
        return [r, gr, b];
      });
    },
    { colour: false },
  );

/** Which of the seven bars each digit lights: top, upper left, upper right,
 *  middle, lower left, lower right, bottom. */
const DIGITS = ["1110111", "0010010", "1011101", "1011011", "0111010", "1101011", "1101111", "1010010", "1111111", "1111011"];

/** A seven-segment readout such as "12:45", `h` pixels high from (x, y). */
export function readout(g: CanvasRenderingContext2D, value: string, x: number, y: number, h: number, colour: string) {
  const w = h * 0.5;
  const t = h * 0.11;
  g.fillStyle = colour;
  for (const ch of value) {
    if (ch === ":") {
      g.fillRect(x + t * 0.4, y + h * 0.28, t, t);
      g.fillRect(x + t * 0.4, y + h * 0.64, t, t);
      x += t * 2.4;
      continue;
    }
    const on = DIGITS[Number(ch)];
    const bar = (i: number, bx: number, by: number, bw: number, bh: number) => {
      g.globalAlpha = on[i] === "1" ? 1 : 0.07;
      g.fillRect(x + bx, y + by, bw, bh);
    };
    const [half, gap] = [h / 2, t * 0.6];
    bar(0, gap, 0, w - gap * 2, t);
    bar(1, 0, gap, t, half - gap * 1.4);
    bar(2, w - t, gap, t, half - gap * 1.4);
    bar(3, gap, half - t / 2, w - gap * 2, t);
    bar(4, 0, half + gap * 0.4, t, half - gap * 1.4);
    bar(5, w - t, half + gap * 0.4, t, half - gap * 1.4);
    bar(6, gap, h - t, w - gap * 2, t);
    g.globalAlpha = 1;
    x += w + t * 1.7;
  }
}
