import * as THREE from "three";
import { EDGES, lerp, noise, readGrids, rng, ss, terrain, type Grids, type Terrain } from "./land";
import { birch, BIRCH, GRASS, meadowPlants, spruce, SPRUCE, STRIDE } from "./plants";

/* Everything about the fjord that takes time to work out. Off the main thread,
   because the visitor walks between the coats meanwhile. */

export type Mesh = { index?: Uint32Array; attributes: Record<string, [Float32Array, number]> };
export type Built = {
  grids: Grids;
  land: Mesh[];
  /** Near models, in the order of `KINDS` up to the first spruce. */
  models: Mesh[];
  /** Flowers, grass and the trees of the meadow. */
  plants: Float32Array;
  /** The woods on the mountains, which nobody comes near. */
  woods: Float32Array;
  falls: Mesh[];
  /** Where falling water meets the fjord. */
  feet: [number, number, number][];
  trunks: [number, number][];
};

const pack = (g: THREE.BufferGeometry): Mesh => ({
  index: g.index ? Uint32Array.from(g.index.array) : undefined,
  attributes: Object.fromEntries(
    Object.entries(g.attributes).map(([k, a]) => [k, [a.array as Float32Array, a.itemSize]]),
  ),
});

function ground(
  t: Terrain,
  [x0, x1, z0, z1]: [number, number, number, number],
  step: number,
  keep: (x: number, z: number) => boolean,
  drop: (x: number, z: number) => number,
) {
  const nx = Math.round((x1 - x0) / step),
    nz = Math.round((z1 - z0) / step);
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz)
    .rotateX(-Math.PI / 2)
    .translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.getAttribute("position");
  // How much is grass, how far to the side the path is, how much sun, how much wood.
  const kind = new Float32Array(p.count * 4),
    shore = new Float32Array(p.count);
  const kept = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const d = t.shore(x, z);
    kept[i] = keep(x, z) && d > -30 ? 1 : 0;
    if (!kept[i] && d < -60) {
      p.setY(i, -14);
      continue;
    }
    const y = t.height(x, z),
      m = t.meadow(x, z);
    p.setY(i, y - drop(x, z));
    shore[i] = d;
    kind.set(
      [
        m * (1 - ss(d, 95, 175)),
        m > 0.5 && z < 6 && z > -245 ? x - t.path(z) : 9,
        d < -4 ? 0 : lerp(t.lit(x, y + 3, z), 1, m),
        t.woods(x, z, y, d),
      ],
      i * 4,
    );
  }
  const old = g.index!.array,
    index: number[] = [];
  for (let i = 0; i < old.length; i += 3)
    if (kept[old[i]] || kept[old[i + 1]] || kept[old[i + 2]]) index.push(old[i], old[i + 1], old[i + 2]);
  g.setIndex(index);
  g.computeVertexNormals();
  g.deleteAttribute("uv");
  g.setAttribute("kind", new THREE.BufferAttribute(kind, 4));
  g.setAttribute("shore", new THREE.BufferAttribute(shore, 1));
  return pack(g);
}

/** Water that follows the mountain down from its edge. */
function fall(t: Terrain, x: number, z: number, wide: number, id: number) {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 700; i++) {
    pts.push([x, t.height(x, z, false), z]);
    if (t.shore(x, z) < 1) break;
    const down = (f: (x: number, z: number) => number, e: number) => {
      const gx = f(x + e, z) - f(x - e, z),
        gz = f(x, z + e) - f(x, z - e);
      const l = Math.hypot(gx, gz) || 1;
      return [-gx / l, -gz / l];
    };
    const [ax, az] = down((a, b) => t.height(a, b, false), 5),
      [bx, bz] = down(t.shore, 8);
    const dx = ax * 0.55 + bx * 0.75,
      dz = az * 0.55 + bz * 0.75,
      l = Math.hypot(dx, dz) || 1;
    x += (dx / l) * 3;
    z += (dz / l) * 3;
  }
  const pos: number[] = [],
    uv: number[] = [],
    part: number[] = [],
    index: number[] = [];
  let run = 0;
  pts.forEach(([a, b, c], i) => {
    const n = pts[Math.min(i + 1, pts.length - 1)],
      m = pts[Math.max(i - 1, 0)];
    const tx = n[0] - m[0],
      tz = n[2] - m[2],
      l = Math.hypot(tx, tz) || 1;
    const f = i / pts.length;
    const w =
      wide * (0.55 + 1.5 * f ** 1.3 + 0.5 * noise(i * 0.12, id)) * (Math.abs(n[1] - m[1]) > l ? 1.15 : 0.7);
    for (const s of [-1, 1]) {
      const qx = a - (tz / l) * s * w,
        qz = c + (tx / l) * s * w;
      pos.push(qx, Math.max(b, t.height(qx, qz, false)) + 1.6, qz);
      uv.push(s, run);
      part.push(f, id);
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    run += Math.hypot(n[0] - a, n[1] - b, n[2] - c);
  });
  const mesh: Mesh = {
    index: Uint32Array.from(index),
    attributes: {
      position: [Float32Array.from(pos), 3],
      uv: [Float32Array.from(uv), 2],
      part: [Float32Array.from(part), 2],
    },
  };
  return { mesh, foot: pts.at(-1)! };
}

function build(bytes: Uint8Array, small: boolean): Built {
  const grids = readGrids(bytes),
    t = terrain(grids);
  const near = { x0: -150, x1: 60, z0: -262, z1: 24 };
  const inside = (x: number, z: number) =>
    ss(x, near.x0, near.x0 + 12) *
    ss(-x, -near.x1, -near.x1 + 12) *
    ss(z, near.z0, near.z0 + 12) *
    ss(-z, -near.z1, -near.z1 + 12);
  const land = [
    // Under the near one, so that the two never show together.
    ground(
      t,
      [EDGES.x0, EDGES.x1, EDGES.z0, EDGES.z1],
      small ? 21 : 12,
      () => true,
      (x, z) => inside(x, z) * 3,
    ),
    ground(
      t,
      [near.x0, near.x1, near.z0, near.z1],
      small ? 2.4 : 1.4,
      () => true,
      () => 0,
    ),
  ];

  const r = rng(7);
  const { church, cabin } = t;
  const plants: number[] = [],
    trunks: [number, number][] = [];
  const SUNC = [1, 0.56, 0.3],
    SKYC = [0.5, 0.5, 0.72];
  /** The sky from above, and the sun where no mountain stands in its way. */
  const add = (
    list: number[],
    x: number,
    y: number,
    z: number,
    s: number,
    kind: number,
    sunny: number,
    tint: number,
  ) => {
    const l = (list === plants ? 1 : t.lit(x, y + 5, z, 1.3)) * sunny;
    list.push(x, y, z, s, r() * 6.28, kind, ...SUNC.map((c, i) => (SKYC[i] * 0.62 + c * 1.35 * l) * tint));
  };
  const free = (x: number, z: number, gap: number) => {
    const d = t.shore(x, z);
    return (
      d > 7 &&
      d < 118 &&
      t.meadow(x, z) > 0.9 &&
      (z > 4 || Math.abs(x - t.path(z)) > gap) &&
      Math.hypot(x - cabin.x, z - cabin.z) > 4.6 &&
      Math.hypot(x - church.x, z - church.z) > 8.2 &&
      Math.hypot(x - t.path(0), z - 1.6) > 1.1
    );
  };
  for (let i = 0; i < (small ? 15000 : 38000); i++) {
    const z = 14 - r() ** 1.35 * 250,
      x = t.at(8 + r() * 95, z);
    if (!free(x, z, 0.8)) continue;
    const q = noise(x * 0.07 + 4, z * 0.07) * 1.15 + (r() - 0.5) * 0.3,
      e = r();
    if (noise(x * 0.11 + 40, z * 0.11) < 0.2 && e < 0.7) continue;
    const patch = q < 0.27 ? 1 : q < 0.42 ? 0 : q < 0.53 ? 6 : q < 0.62 ? 4 : q < 0.84 ? 3 : 2;
    add(plants, x, t.height(x, z) - 0.03, z, 0.62 + r() * 0.55, e < 0.16 ? 5 : e < 0.27 ? 6 : patch, 0.8, 1);
  }
  for (let i = 0; i < (small ? 16000 : 60000); i++) {
    const z = 16 - r() ** 1.7 * 230;
    const x = r() < 0.55 ? t.path(Math.min(2, z)) + (r() - 0.5) * 2 * r() * 26 : t.at(7 + r() * 100, z);
    if (free(x, z, 0.55)) add(plants, x, t.height(x, z) - 0.03, z, 0.7 + r() * 0.75, GRASS, 0.8, 1);
  }
  for (let i = 0; i < 4000 && trunks.length < 190; i++) {
    const z = 10 - r() * 262,
      d = r() < 0.12 ? 9 + r() * 6 : 50 + r() * 66,
      x = t.at(d, z);
    if (!free(x, z, 7) || (d < 20 && z > -62)) continue;
    if (Math.hypot(x - church.x, z - church.z) < 15 || Math.hypot(x - cabin.x, z - cabin.z) < 9) continue;
    if (trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.2)) continue;
    trunks.push([x, z]);
    const kind = d > 74 && r() < 0.5 ? SPRUCE : BIRCH + (i % 2);
    add(plants, x, t.height(x, z) - 0.15, z, 6 + r() * 5, kind, 0.8, 0.85 + r() * 0.3);
  }

  const woods: number[] = [];
  const most = (small ? 20000 : 80000) * STRIDE;
  for (let i = 0; i < 260000 && woods.length < most; i++) {
    const z = 90 - r() ** 1.35 * 2300,
      x = -620 + r() * 1800,
      d = t.shore(x, z);
    if (d < 7) continue;
    const y = t.height(x, z, false);
    if (r() > t.woods(x, z, y, d) * 1.15 - 0.12) continue;
    const con = noise(x * 0.009, z * 0.009 + 50) * 0.7 + y / 900 + r() * 0.25 > 0.62;
    const far = ss(Math.hypot(x, z), 300, 1500);
    const s = (con ? 6.5 : 4.2) + r() ** 2 * 5 + far * 1.5;
    add(woods, x, y - 0.7, z, small ? s * 1.3 : s, (con ? SPRUCE : BIRCH) + (i % 2), 0.55, 0.72 + r() * 0.5);
  }

  const falls: Mesh[] = [],
    feet: [number, number, number][] = [];
  const edge = (z: number, top: number) => {
    let x = t.at(-30, z);
    while (t.shore(x, z) < 0 && x < 900) x += 3;
    for (let q = 0; q < 160; q++) {
      x += 3;
      if (t.height(x, z, false) > top) break;
    }
    return x;
  };
  [5.5, 3.4, 7, 4, 5, 8, 3.6].forEach((wide, k) => {
    const z = -330 - k * 24 - (k > 3 ? 14 : 0);
    const { mesh, foot } = fall(t, edge(z, 300 + (k % 3) * 34), z, wide, k);
    falls.push(mesh);
    feet.push(foot);
  });
  const last = fall(t, t.at(150, -238) - 90, -262, 5, 11);
  falls.push(last.mesh);
  feet.push(last.foot);

  const models = [...meadowPlants(), birch(2), birch(9), spruce(3)].map(pack);
  return {
    grids,
    land,
    models,
    plants: Float32Array.from(plants),
    woods: Float32Array.from(woods),
    falls,
    feet,
    trunks,
  };
}

const post = self as unknown as {
  onmessage: (e: MessageEvent<{ url: string; small: boolean }>) => void;
  postMessage: (m: Built | { error: string }, t?: Transferable[]) => void;
};
post.onmessage = async ({ data }) => {
  try {
    const res = await fetch(data.url);
    if (!res.ok) throw new Error(`land ${res.status}`);
    const raw = res.body!.pipeThrough(new DecompressionStream("gzip"));
    const built = build(new Uint8Array(await new Response(raw).arrayBuffer()), data.small);
    const own = new Set<ArrayBuffer>();
    const take = (a?: { buffer: ArrayBufferLike }) => a && own.add(a.buffer as ArrayBuffer);
    [built.grids.dem, built.grids.dist, built.plants, built.woods].forEach(take);
    [...built.land, ...built.models, ...built.falls].forEach((m) => {
      take(m.index);
      Object.values(m.attributes).forEach(([a]) => take(a));
    });
    post.postMessage(built, [...own]);
  } catch (e) {
    post.postMessage({ error: String(e) });
  }
};
