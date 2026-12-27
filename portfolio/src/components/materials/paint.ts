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

/** What a drawn surface gives a material: spread it in. */
export type Drawn = {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalScale: THREE.Vector2;
  roughness: number;
};

type WoodSpec = {
  base: [number, number, number];
  spread: number;
  boards: number;
  seam: number;
  /** Texture side in pixels. */
  size: number;
  relief: number;
};

const WOODS = {
  /** Wide grey boards, 1.6 x 2.4m per tile. */
  greyFloor: { base: [158, 152, 145], spread: 11, boards: 8, seam: 0.5, size: 2048, relief: 0.7 },
  /** The light oak worktop. */
  lightOak: { base: [203, 168, 126], spread: 9, boards: 6, seam: 0.12, size: 1024, relief: 0.35 },
  /** Furniture in the worktop's oak, one unbroken veneer. */
  oakVeneer: { base: [203, 168, 126], spread: 0, boards: 1, seam: 0, size: 1024, relief: 0.3 },
} satisfies Record<string, WoodSpec>;

const drawn = new Map<string, Drawn>();
const sheets = new Map<string, Record<keyof Sheet, THREE.CanvasTexture>>();

type Sheet = { colour: HTMLCanvasElement; normal: HTMLCanvasElement; rough: HTMLCanvasElement };

export function sheet(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
}

/** Turns a grey height drawing into the two maps that catch the light: slopes
 *  as a normal map, and low places as rougher than high ones. */
export function relief(height: HTMLCanvasElement, rough: [low: number, high: number]) {
  const { width: w, height: h } = height;
  const src = height.getContext("2d")!.getImageData(0, 0, w, h).data;
  const [normal, ng] = sheet(w, h);
  const [roughC, rg] = sheet(w, h);
  const n = ng.createImageData(w, h);
  const r = rg.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const up = ((y + h - 1) % h) * w;
    const down = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = src[(y * w + ((x + w - 1) % w)) * 4] - src[(y * w + ((x + 1) % w)) * 4];
      const dy = src[(down + x) * 4] - src[(up + x) * 4];
      const l = 127 / Math.sqrt(dx * dx + dy * dy + 4096);
      const o = i * 4;
      n.data[o] = 128 + dx * l;
      n.data[o + 1] = 128 + dy * l;
      n.data[o + 2] = 128 + 64 * l;
      n.data[o + 3] = 255;
      const v = 255 * (rough[0] + ((rough[1] - rough[0]) * src[o]) / 255);
      r.data[o] = r.data[o + 1] = r.data[o + 2] = v;
      r.data[o + 3] = 255;
    }
  }
  ng.putImageData(n, 0, 0);
  rg.putImageData(r, 0, 0);
  return { normal, rough: roughC };
}

export function texture(c: HTMLCanvasElement, colour: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}

/** A clone shares the canvas, so one upload serves every repeat. */
function laid(base: THREE.CanvasTexture, repeat: [number, number], turned: boolean) {
  const t = base.clone();
  t.repeat.set(...repeat);
  if (turned) t.rotation = Math.PI / 2;
  return t;
}

/** Draws the boards twice, as colour and as height, from the same strokes. */
function drawWood(kind: keyof typeof WOODS): Sheet {
  const { base, spread, boards, seam, size: n } = WOODS[kind];
  const k = n / 1024;
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const [colour, g] = sheet(n);
  const [height, hg] = sheet(n);
  const bw = n / boards;
  const rgb = (d: number, a = 1, warm = 0) =>
    `rgba(${Math.round(base[0] + d + warm)},${Math.round(base[1] + d)},${Math.round(base[2] + d - warm)},${a})`;
  const both = (draw: (c: CanvasRenderingContext2D) => void, ink: string, dent: string) => {
    g.fillStyle = g.strokeStyle = ink;
    draw(g);
    hg.fillStyle = hg.strokeStyle = dent;
    draw(hg);
  };
  for (let b = 0; b < boards; b++) {
    const x0 = b * bw;
    const joint = rnd() * n;
    for (const c of [g, hg]) {
      c.save();
      c.beginPath();
      c.rect(x0, 0, bw, n);
      c.clip();
    }
    // Two boards per column, meeting at the joint and wrapping at the edge.
    for (const [y, h] of [[joint, n], [joint - n, n]]) {
      const tone = (rnd() - 0.5) * 2 * spread;
      both((c) => c.fillRect(x0, y, bw, h), rgb(tone, 1, (rnd() - 0.5) * spread * 0.5), "rgb(200,200,200)");
    }
    // Broad soft bands, the growth of the tree.
    for (let i = 0; i < 40 / boards + 3; i++) {
      const x = x0 + rnd() * bw;
      const w = (10 + rnd() * 46) * k;
      const band = g.createLinearGradient(x - w, 0, x + w, 0);
      const ink = rnd() < 0.55 ? -16 : 12;
      band.addColorStop(0, rgb(ink, 0));
      band.addColorStop(0.5, rgb(ink, 0.3, 3));
      band.addColorStop(1, rgb(ink, 0));
      g.fillStyle = band;
      g.fillRect(x - w, 0, w * 2, n);
    }
    // The grain: long lines that keep to x at both ends, so the tile closes.
    for (let i = 0; i < 480 / boards; i++) {
      const x = x0 + rnd() * bw;
      const sway = (rnd() - 0.5) * 9 * k;
      const dark = rnd() < 0.66;
      const a = 0.06 + rnd() * 0.17;
      both(
        (c) => {
          c.lineWidth = (0.5 + (dark ? 1.4 : 2.4) * rnd()) * k;
          c.beginPath();
          c.moveTo(x, 0);
          c.bezierCurveTo(x + sway, n * 0.33, x - sway, n * 0.66, x, n);
          c.stroke();
        },
        rgb(dark ? -40 : 24, a, dark ? 2 : 0),
        dark ? `rgba(110,110,110,${a * 1.6})` : `rgba(235,235,235,${a})`,
      );
    }
    // Pores: short dark ticks along the grain.
    for (let i = 0; i < 2600 / boards; i++) {
      const x = x0 + rnd() * bw;
      const y = rnd() * n;
      const l = (4 + rnd() * 16) * k;
      both((c) => c.fillRect(x, y, k, l), rgb(-52, 0.1 + rnd() * 0.22), "rgba(70,70,70,0.4)");
    }
    if (seam) {
      const gap = Math.max(2, 1.6 * k);
      both((c) => {
        c.fillRect(x0, 0, gap, n);
        c.fillRect(x0, joint, bw, gap);
      }, `rgba(40,36,32,${seam})`, `rgba(0,0,0,${Math.min(1, seam * 1.8)})`);
      // The eased edge of each board beside its gap.
      both((c) => {
        c.fillRect(x0 + gap, 0, 1.5 * k, n);
        c.fillRect(x0 + bw - 1.5 * k, 0, 1.5 * k, n);
      }, rgb(-14, 0.22), "rgba(120,120,120,0.5)");
    }
    g.restore();
    hg.restore();
  }
  return { colour, ...relief(height, [1, 0.72]) };
}

/** Light wood, grain running along v, or along u when `turned`. Seeded, so the
 *  floor is the same floor on every visit. */
export function lightWood(
  kind: keyof typeof WOODS,
  repeat: [number, number],
  turned = false,
  roughness = 0.6,
): Drawn {
  const key = `${kind}:${repeat}:${turned}`;
  let hit = drawn.get(key);
  if (!hit) {
    let art = sheets.get(kind);
    if (!art) {
      const s = drawWood(kind);
      art = { colour: texture(s.colour, true), normal: texture(s.normal, false), rough: texture(s.rough, false) };
      sheets.set(kind, art);
    }
    const r = WOODS[kind].relief;
    hit = {
      map: laid(art.colour, repeat, turned),
      normalMap: laid(art.normal, repeat, turned),
      roughnessMap: laid(art.rough, repeat, turned),
      normalScale: new THREE.Vector2(r, r),
      roughness,
    };
    drawn.set(key, hit);
  }
  return { ...hit, roughness };
}

type TileSpec = {
  /** One tile, in metres. */
  w: number;
  h: number;
  base: [number, number, number];
  grout: string;
  /** Grout line, in metres. */
  joint: number;
  /** Of the glaze. The grout stays matt. */
  roughness: number;
  /** Texture width in pixels. */
  size: number;
};

const TILES = {
  /** The bathroom walls, stacked with the joints in line. */
  beigeWall: { w: 0.6, h: 0.3, base: [186, 176, 165], grout: "#d8cfc3", joint: 0.003, roughness: 0.34, size: 2048 },
  bathFloor: { w: 0.6, h: 0.3, base: [150, 146, 142], grout: "#8a8682", joint: 0.003, roughness: 0.5, size: 2048 },
  showerFloor: { w: 0.05, h: 0.05, base: [168, 160, 150], grout: "#cfc7bb", joint: 0.003, roughness: 0.45, size: 512 },
} satisfies Record<string, TileSpec>;

export type TileKind = keyof typeof TILES;

const TILE_N = 4;
/** Metres one texture repeat covers. */
export const tileSpan = (kind: TileKind): [number, number] => [TILES[kind].w * TILE_N, TILES[kind].h * TILE_N];

/** A 4 x 4 block of tiles. Meant for geometry whose UVs are in repeats of
 *  `tileSpan`, so the joints keep their size on every wall. */
export function tile(kind: TileKind): Drawn {
  const hit = drawn.get(kind);
  if (hit) return hit;
  const { w, h, base, grout, joint, roughness, size: W } = TILES[kind];
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const H = Math.round((W * h) / w);
  const [colour, g] = sheet(W, H);
  const [height, hg] = sheet(W, H);
  g.fillStyle = grout;
  g.fillRect(0, 0, W, H);
  hg.fillStyle = "#000";
  hg.fillRect(0, 0, W, H);
  const tw = W / TILE_N;
  const th = H / TILE_N;
  const j = Math.max(3, (joint / w) * tw);
  const small = tw * w < 100;
  for (let i = 0; i < TILE_N * TILE_N; i++) {
    const x = (i % TILE_N) * tw + j / 2;
    const y = Math.floor(i / TILE_N) * th + j / 2;
    const d = (rnd() - 0.5) * 7;
    const rgb = (e: number, a = 1) => `rgba(${base.map((v) => Math.round(v + d + e)).join(",")},${a})`;
    g.save();
    g.beginPath();
    g.rect(x, y, tw - j, th - j);
    g.clip();
    g.fillStyle = rgb(0);
    g.fillRect(x, y, tw, th);
    // Soft clouds and a fine speckle, as in a stoneware tile.
    for (let c = 0; c < (small ? 3 : 26); c++) {
      const cx = x + rnd() * tw;
      const cy = y + rnd() * th;
      const r = (0.1 + rnd() * 0.3) * tw;
      const cloud = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      const e = rnd() < 0.5 ? -11 : 10;
      cloud.addColorStop(0, rgb(e, 0.35));
      cloud.addColorStop(1, rgb(e, 0));
      g.fillStyle = cloud;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    for (let c = 0; c < 900; c++) {
      g.fillStyle = rgb(rnd() < 0.5 ? -20 : 18, 0.16);
      g.fillRect(x + rnd() * tw, y + rnd() * th, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    g.restore();
    // A pressed edge: the face falls away over the last few pixels.
    for (let e = 0; e < 5; e++) {
      const v = 120 + e * 27;
      hg.fillStyle = `rgb(${v},${v},${v})`;
      hg.fillRect(x + e, y + e, tw - j - e * 2, th - j - e * 2);
    }
  }
  const { normal, rough } = relief(height, [1, roughness]);
  const made: Drawn = {
    map: texture(colour, true),
    normalMap: texture(normal, false),
    roughnessMap: texture(rough, false),
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 1,
  };
  drawn.set(kind, made);
  return made;
}
