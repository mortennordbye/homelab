import * as THREE from "three";

/** The flat's own colours. Painted surfaces take no colour map: the plaster
 *  scan is dark and would multiply the paint down to brown. */
export const PAINT = {
  /** Window wall, partitions, chimney breast. */
  white: "#e4e1da",
  /** South and west walls. */
  green: "#929d8c",
  ceiling: "#e6e3dc",
  /** Skirting, linings, doors, window frames. */
  trim: "#e8e5de",
  /** Kitchen fronts and carcasses. */
  kitchen: "#ebe9e4",
} as const;

type WoodSpec = { base: [number, number, number]; spread: number; boards: number; seam: number };

const WOODS = {
  /** Wide grey boards, 1.6 x 2.4m per tile. */
  greyFloor: { base: [158, 152, 145], spread: 14, boards: 8, seam: 0.42 },
  /** The light oak worktop. */
  lightOak: { base: [203, 168, 126], spread: 12, boards: 6, seam: 0.1 },
  /** Furniture in the worktop's oak, one unbroken veneer. */
  oakVeneer: { base: [203, 168, 126], spread: 0, boards: 1, seam: 0 },
} satisfies Record<string, WoodSpec>;

const cache = new Map<string, THREE.CanvasTexture>();

/** Light wood drawn to a canvas, grain running along v, or along u when
 *  `turned`. Seeded, so the floor is the same floor on every visit. */
export function lightWood(
  kind: keyof typeof WOODS,
  repeat: [number, number],
  turned = false,
): THREE.CanvasTexture {
  const key = `${kind}:${repeat}:${turned}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { base, spread, boards, seam } = WOODS[kind];
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const bw = n / boards;
  const rgb = (d: number, a = 1) => `rgba(${base.map((v) => Math.round(v + d)).join(",")},${a})`;
  for (let b = 0; b < boards; b++) {
    const x0 = b * bw;
    const joint = rnd() * n;
    g.save();
    g.beginPath();
    g.rect(x0, 0, bw, n);
    g.clip();
    // Two boards per column, meeting at the joint and wrapping at the edge.
    for (const [y, h] of [[joint, n], [joint - n, n]]) {
      g.fillStyle = rgb((rnd() - 0.5) * 2 * spread);
      g.fillRect(x0, y, bw, h);
    }
    for (let i = 0; i < (46 * 8) / boards; i++) {
      const x = x0 + rnd() * bw;
      const sway = (rnd() - 0.5) * 5;
      g.strokeStyle = rgb(rnd() < 0.6 ? -34 : 24, 0.08 + rnd() * 0.16);
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + sway, n * 0.33, x - sway, n * 0.66, x, n);
      g.stroke();
    }
    g.fillStyle = `rgba(40,36,32,${seam})`;
    g.fillRect(x0, 0, 2, n);
    g.fillRect(x0, joint, bw, 2);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  if (turned) t.rotation = Math.PI / 2;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

type TileSpec = {
  /** One tile, in metres. */
  w: number;
  h: number;
  base: [number, number, number];
  grout: string;
  /** Grout line, in metres. */
  joint: number;
};

const TILES = {
  /** The bathroom walls, stacked with the joints in line. */
  beigeWall: { w: 0.6, h: 0.3, base: [186, 176, 165], grout: "#d8cfc3", joint: 0.003 },
  bathFloor: { w: 0.6, h: 0.3, base: [150, 146, 142], grout: "#8a8682", joint: 0.003 },
  showerFloor: { w: 0.05, h: 0.05, base: [168, 160, 150], grout: "#cfc7bb", joint: 0.003 },
} satisfies Record<string, TileSpec>;

export type TileKind = keyof typeof TILES;

const TILE_N = 4;
/** Metres one texture repeat covers. */
export const tileSpan = (kind: TileKind): [number, number] => [TILES[kind].w * TILE_N, TILES[kind].h * TILE_N];

/** A 4 x 4 block of tiles. Meant for geometry whose UVs are in repeats of
 *  `tileSpan`, so the joints keep their size on every wall. */
export function tile(kind: TileKind): THREE.CanvasTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const { w, h, base, grout, joint } = TILES[kind];
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const W = 1024;
  const H = Math.round((W * h) / w);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = grout;
  g.fillRect(0, 0, W, H);
  const tw = W / TILE_N;
  const th = H / TILE_N;
  const j = Math.max(1.5, (joint / w) * tw);
  for (let i = 0; i < TILE_N * TILE_N; i++) {
    const d = (rnd() - 0.5) * 6;
    g.fillStyle = `rgb(${base.map((v) => Math.round(v + d)).join(",")})`;
    g.fillRect((i % TILE_N) * tw + j / 2, Math.floor(i / TILE_N) * th + j / 2, tw - j, th - j);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  cache.set(kind, t);
  return t;
}
