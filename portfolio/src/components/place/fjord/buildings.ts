import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lerp, rng } from "./land";
import { airy, type Textures } from "./look";

/** Boxes in one of a few materials, joined to one mesh each. */
class Bag<K extends string> {
  private parts = new Map<K, THREE.BufferGeometry[]>();
  private random = rng(12);
  constructor(private scale: (k: K) => number) {}
  add(k: K, g: THREE.BufferGeometry, tint: number | THREE.Color = 1) {
    const q = g.index ? g.toNonIndexed() : g;
    const n = q.getAttribute("position").count;
    const c = typeof tint === "number" ? [tint, tint, tint] : tint.toArray();
    q.setAttribute(
      "color",
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * 3 }, (_, i) => c[i % 3]),
        3,
      ),
    );
    this.parts.set(k, [...(this.parts.get(k) ?? []), q]);
  }
  /** A box whose grain is in metres. `along` runs it upright. */
  box(
    k: K,
    [w, h, d]: [number, number, number],
    [x, y, z]: [number, number, number],
    {
      tint = 1,
      turn,
      along,
    }: { tint?: number | THREE.Color; turn?: [number, number, number]; along?: boolean } = {},
  ) {
    const g = new THREE.BoxGeometry(w, h, d);
    const u = g.getAttribute("uv"),
      n = g.getAttribute("normal"),
      p = g.getAttribute("position");
    const s = this.scale(k),
      off = this.random() * 5;
    for (let i = 0; i < u.count; i++) {
      const [a, b] =
        Math.abs(n.getY(i)) > 0.5
          ? [p.getX(i), p.getZ(i)]
          : [Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), p.getY(i)];
      if (along) u.setXY(i, b * s + off, a * s);
      else u.setXY(i, a * s + off, b * s);
    }
    if (turn) g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
    this.add(k, g.translate(x, y, z), tint);
  }
  group(materials: Record<K, THREE.Material>) {
    const out = new THREE.Group();
    for (const [k, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list)!, materials[k]);
      list.forEach((g) => g.dispose());
      m.castShadow = m.receiveShadow = true;
      out.add(m);
    }
    return out;
  }
}

const wood = (t: Textures, color: string, key = "wood") =>
  airy(
    new THREE.MeshStandardMaterial({
      color,
      map: t.plank,
      normalMap: t.plankN,
      vertexColors: true,
      roughness: 0.82,
      side: THREE.DoubleSide,
    }),
    key,
    (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <map_fragment>",
        "diffuseColor.rgb*=clamp(dot(texture2D(map,vMapUv).rgb,vec3(.33))*3.2+.2,0.,1.5);",
      );
    },
  );

/** A stave church: tarred wood, roofs over each other, dragons on the gables. */
export function staveChurch(t: Textures) {
  const bag = new Bag<"tar" | "stone">(() => 0.4);
  const WALL = new THREE.Color("#8a6648"),
    ROOF = new THREE.Color("#5d4a3d"),
    TRIM = new THREE.Color("#6e4c33"),
    GOLD = new THREE.Color("#c7a24a");
  /** One storey with its roof. */
  const tier = (w: number, d: number, y: number, wall: number, rise: number, over: number, crest = 0) => {
    bag.box("tar", [w, wall, d], [0, y + wall / 2, 0], { tint: WALL });
    const posts = (long: number, put: (at: number, s: number) => [number, number, number]) => {
      const n = Math.round(long / 0.8);
      for (let i = 0; i <= n; i++)
        for (const s of [-1, 1])
          bag.box("tar", [0.16, wall, 0.16], put(-long / 2 + (i * long) / n, s), { tint: TRIM });
    };
    posts(w, (at, s) => [at, y + wall / 2, (s * d) / 2]);
    posts(d, (at, s) => [(s * w) / 2, y + wall / 2, at]);
    const half = w / 2 + over,
      slope = Math.hypot(half, rise),
      a = Math.atan2(rise, half),
      top = y + wall + rise - over * 0.35;
    for (const s of [-1, 1]) {
      const rows = Math.max(4, Math.round(slope / 0.32));
      for (let k = 0; k < rows; k++) {
        const f = (k + 0.5) / rows;
        bag.box(
          "tar",
          [slope / rows + 0.1, 0.07, d + over * 2],
          [s * half * (1 - f), y + wall + rise * f - over * 0.35, 0],
          { tint: ROOF, turn: [0, 0, -s * (a - 0.1)] },
        );
      }
      const gable = new THREE.Shape([
        new THREE.Vector2(-w / 2, 0),
        new THREE.Vector2(w / 2, 0),
        new THREE.Vector2(0, (rise * w) / 2 / half),
      ]);
      bag.add(
        "tar",
        new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false }).translate(
          0,
          y + wall,
          (s * d) / 2 - 0.05,
        ),
        WALL,
      );
      if (!crest) continue;
      const neck = new THREE.CatmullRomCurve3(
        [
          [0, 0],
          [0.35, 0.35],
          [0.95, 0.55],
          [1.45, 0.5],
          [1.6, 0.85],
          [1.45, 1.15],
        ].map(([h, out]) => new THREE.Vector3(0, h * crest, s * out * crest)),
      );
      const end = s * (d / 2 + over * 0.8);
      bag.add("tar", new THREE.TubeGeometry(neck, 14, 0.075 * crest, 6).translate(0, top, end), TRIM);
      bag.add(
        "tar",
        new THREE.ConeGeometry(0.1 * crest, 0.4 * crest, 5)
          .rotateX(s * 1.9)
          .translate(0, top + 1.42 * crest, end + s * 1.28 * crest),
        TRIM,
      );
    }
  };
  bag.box("stone", [8.8, 0.7, 12.6], [0, 0.1, 0]);
  tier(8.2, 12, 0.4, 1.9, 1.9, 0.6);
  tier(5.6, 9.2, 2.7, 2.6, 2, 0.55);
  tier(3.9, 7.4, 5.7, 2.2, 3.6, 0.5, 1);
  tier(2.3, 2.6, 10.1, 1.3, 1.6, 0.35, 0.55);
  tier(1.45, 1.6, 12.3, 1, 1.3, 0.25);
  bag.add("tar", new THREE.ConeGeometry(0.62, 4.2, 4).rotateY(Math.PI / 4).translate(0, 15.9, 0), ROOF);
  bag.add("tar", new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6).translate(0, 18.5, 0), GOLD);
  bag.box("tar", [0.5, 0.06, 0.06], [0, 18.8, 0], { tint: GOLD });
  // The porch at each end, and the door that faces the path.
  for (const s of [-1, 1]) {
    bag.box("tar", [3, 2.4, 2.2], [0, 1.6, s * 6.6], { tint: WALL });
    for (const q of [-1, 1])
      for (let k = 0; k < 6; k++) {
        const f = (k + 0.5) / 6;
        bag.box("tar", [0.5, 0.07, 2.9], [q * 1.95 * (1 - f), 2.6 + 2.1 * f, s * 6.7], {
          tint: ROOF,
          turn: [0, 0, -q * 0.86],
        });
      }
  }
  bag.box("tar", [1.2, 2, 0.1], [0, 1.5, 7.74], { tint: new THREE.Color("#33231a"), along: true });
  for (const q of [-1, 1])
    bag.box("tar", [0.22, 2.4, 0.16], [q * 0.74, 1.65, 7.76], { tint: new THREE.Color("#9a7550") });
  return bag.group({
    tar: wood(t, "#ffffff"),
    stone: airy(
      new THREE.MeshStandardMaterial({ map: t.stone, vertexColors: true, roughness: 0.95 }),
      "stone",
    ),
  });
}

/** Red boards on a stone wall, turf on the roof, small panes. `turf` gets the places of the grass on it. */
export function cabin(t: Textures, turf: (m: THREE.Matrix4[]) => THREE.Object3D) {
  const q = rng(12);
  const W = 5.6,
    D = 4.2,
    HIGH = 2.15,
    RISE = 1.55,
    B = 0.55;
  type K = "red" | "white" | "dark" | "stone" | "turf";
  const bag = new Bag<K>((k) => (k === "stone" ? 0.55 : k === "turf" ? 0.5 : 0.9));
  // The wall under it, stone by stone.
  for (let k = 0; k < 2; k++)
    for (const [long, side] of [
      [W, false],
      [D, true],
    ] as const)
      for (const e of [-1, 1])
        for (let x = -long / 2; x < long / 2;) {
          const w = Math.min(0.35 + q() * 0.5, long / 2 - x + 0.05),
            thick = 0.34 + q() * 0.08,
            y = -0.25 + k * 0.47,
            tint = 0.7 + q() * 0.5;
          if (side) bag.box("stone", [thick, 0.5, w - 0.03], [e * (W / 2 - 0.1), y, x + w / 2], { tint });
          else bag.box("stone", [w - 0.03, 0.5, thick], [x + w / 2, y, e * (D / 2 - 0.1)], { tint });
          x += w;
        }
  const bw = 0.17;
  for (const e of [-1, 1]) {
    for (let i = 0; i < W / bw - 0.5; i++)
      bag.box(
        "red",
        [bw - 0.012, HIGH, i % 2 ? 0.07 : 0.035],
        [-W / 2 + (i + 0.5) * bw, B + HIGH / 2 - 0.08, (e * D) / 2],
        { tint: 0.78 + q() * 0.4, along: true },
      );
    for (let i = 0; i < D / bw - 0.5; i++) {
      const z = -D / 2 + (i + 0.5) * bw,
        h = HIGH + RISE * (1 - Math.abs(z) / (D / 2)) - 0.1;
      bag.box("red", [i % 2 ? 0.07 : 0.035, h, bw - 0.012], [(e * W) / 2, B + h / 2 - 0.08, z], {
        tint: 0.78 + q() * 0.4,
        along: true,
      });
    }
    for (const b of [-1, 1])
      bag.box("white", [0.16, HIGH + 0.1, 0.16], [(e * W) / 2, B + HIGH / 2 - 0.08, (b * D) / 2], {
        tint: 0.95,
        along: true,
      });
  }
  const glass: THREE.BufferGeometry[] = [];
  const pane = (x: number, y: number, z: number, ry: number, w: number, h: number) => {
    const c = Math.cos(ry),
      s = Math.sin(ry);
    const bar = (size: [number, number, number], a: number, b: number, out: number, tint: number) =>
      bag.box("white", size, [x + a * c + out * s, y + b, z - a * s + out * c], { turn: [0, ry, 0], tint });
    for (const e of [-1, 1]) {
      bar([0.1, h + 0.2, 0.09], e * (w / 2 + 0.05), 0, 0.03, 0.95);
      bar([w + 0.3, 0.1, 0.11], 0, e * (h / 2 + 0.05), 0.03, 0.95);
      bar([w, 0.03, 0.04], 0, (e * h) / 6, 0.02, 0.9);
    }
    bar([0.05, h, 0.05], 0, 0, 0.02, 0.9);
    glass.push(new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x + 0.012 * s, y, z + 0.012 * c));
  };
  const EAST = Math.PI / 2;
  pane(-1.55, B + 1.15, D / 2, 0, 0.85, 0.95);
  pane(1.65, B + 1.15, D / 2, 0, 0.85, 0.95);
  pane(W / 2, B + 1.15, 0.95, EAST, 0.75, 0.95);
  pane(W / 2, B + 1.15, -0.95, EAST, 0.75, 0.95);
  pane(W / 2, B + 2.65, 0, EAST, 0.5, 0.5);
  pane(0, B + 1.15, -D / 2, Math.PI, 0.9, 0.95);
  // The door and its steps.
  for (let i = 0; i < 6; i++)
    bag.box("dark", [0.145, 1.85, 0.07], [-0.02 + (i - 2.5) * 0.15, B + 0.86, D / 2 + 0.03], {
      tint: 0.7 + q() * 0.5,
      along: true,
    });
  for (const e of [-1, 1])
    bag.box("white", [0.11, 2, 0.12], [-0.02 + e * 0.5, B + 0.92, D / 2 + 0.04], { tint: 0.95, along: true });
  bag.box("white", [1.25, 0.12, 0.14], [-0.02, B + 1.95, D / 2 + 0.05], { tint: 0.95 });
  bag.box("stone", [1.3, 0.3, 0.7], [0, 0.15, D / 2 + 0.45]);
  bag.box("stone", [1.6, 0.2, 0.6], [0, -0.05, D / 2 + 0.95], { tint: 0.9 });
  // The roof.
  const a = Math.atan2(RISE, D / 2),
    slope = Math.hypot(RISE, D / 2) + 0.5,
    top = B + HIGH + RISE,
    long = W + 0.8;
  const blades: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  for (const e of [-1, 1]) {
    const on = (down: number, up: number) =>
      [top - Math.sin(a) * down + Math.cos(a) * up, e * (Math.cos(a) * down + Math.sin(a) * up)] as const;
    const turn: [number, number, number] = [e * a, 0, 0];
    bag.box("dark", [long, 0.07, slope], [0, ...on(slope / 2, 0)], { turn, tint: 0.8 });
    bag.box("turf", [long - 0.14, 0.24, slope - 0.1], [0, ...on(slope / 2, 0.15)], { turn });
    bag.box("dark", [long + 0.1, 0.2, 0.09], [0, ...on(slope - 0.03, 0.14)], { turn, tint: 1.1 });
    for (const x of [-1, 1])
      bag.box("white", [0.06, 0.22, slope], [(x * long) / 2, ...on(slope / 2, 0.02)], { turn, tint: 0.95 });
    for (let i = 0; i < 650; i++) {
      const [y, z] = on(q() * (slope - 0.1), 0.24);
      o.position.set((q() - 0.5) * (long - 0.15), y, z);
      o.rotation.set(e * 0.25, q() * 6, 0);
      o.scale.setScalar(0.25 + q() ** 2 * 0.55);
      o.updateMatrix();
      blades.push(o.matrix.clone());
    }
  }
  for (let k = 0; k < 6; k++)
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        bag.box(
          "stone",
          [0.33 + q() * 0.05, 0.2, 0.33 + q() * 0.05],
          [1.3 + x * 0.16, top - 0.55 + k * 0.2, z * 0.16],
          { turn: [0, (q() - 0.5) * 0.12, 0], tint: 0.65 + q() * 0.5 },
        );
  bag.box("stone", [0.86, 0.09, 0.86], [1.3, top + 0.62, 0], { tint: 0.8 });
  const out = bag.group({
    red: wood(t, "#8e2014"),
    white: wood(t, "#d9d2c4"),
    dark: wood(t, "#4b3324"),
    stone: airy(
      new THREE.MeshStandardMaterial({
        color: "#c9c9cc",
        map: t.stone,
        normalMap: t.stoneN,
        vertexColors: true,
        roughness: 0.95,
      }),
      "stone",
    ),
    turf: airy(
      new THREE.MeshStandardMaterial({ color: "#7f9a4a", map: t.grass, vertexColors: true, roughness: 1 }),
      "stone",
    ),
  });
  const lit = airy(
    new THREE.MeshStandardMaterial({
      color: "#1b1712",
      roughness: 0.06,
      envMapIntensity: 1.2,
      emissive: "#ff9a3c",
      emissiveIntensity: 0.42,
    }),
    "glass",
  );
  out.add(new THREE.Mesh(mergeGeometries(glass)!, lit), turf(blades));
  glass.forEach((g) => g.dispose());
  return out;
}

/** How long and how wide the pier is, and how high above the water. It runs out along +x. */
export const PIER = { long: 11, half: 0.8, high: 0.62 };

/** Grey boards on posts. */
export function pier(t: Textures) {
  const q = rng(31);
  const { long, half, high } = PIER;
  const bag = new Bag<"grey">(() => 0.8);
  for (let x = 0.08; x < long; x += 0.165)
    bag.box(
      "grey",
      [0.15, 0.045, half * 2 + q() * 0.08],
      [x, high - 0.02 + q() * 0.008, (q() - 0.5) * 0.05],
      {
        tint: 0.72 + q() * 0.4,
      },
    );
  for (const s of [-1, 1]) {
    bag.box("grey", [long, 0.16, 0.1], [long / 2, high - 0.13, s * (half - 0.16)], { tint: 0.6 });
    for (let x = 1.4; x <= long; x += 2.35) {
      const up = high + (x > long - 3 ? 0.5 : 0.02) + q() * 0.06;
      bag.add(
        "grey",
        new THREE.CylinderGeometry(0.095, 0.115, up + 3, 9).translate(x, (up - 3) / 2, s * (half + 0.05)),
        0.55 + q() * 0.2,
      );
    }
  }
  return bag.group({ grey: wood(t, "#8d8379") });
}

/** A small rowing boat, clinker built, pointed at both ends. It lies along x, with the water at y 0. */
export function boat(t: Textures) {
  const bag = new Bag<"pine" | "blue">(() => 1.1);
  const L = 2.35,
    WIDE = 0.68,
    STRAKES = 4,
    N = 26;
  const at = (u: number, v: number, side: number, out: number) => {
    const e = Math.abs(u);
    const w = WIDE * (1 - e ** 2.4) * Math.sin((v ** 0.75 * Math.PI) / 2) + out;
    return new THREE.Vector3(
      u * L * lerp(0.86, 1, v),
      lerp(-0.14 + 0.3 * e ** 4, 0.36 + 0.4 * e ** 2.6, v),
      side * w,
    );
  };
  for (const side of [-1, 1])
    for (let k = 0; k < STRAKES; k++) {
      const g = new THREE.PlaneGeometry(1, 1, N, 2);
      const p = g.getAttribute("position"),
        uv = g.getAttribute("uv");
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2,
          f = p.getY(i) + 0.5;
        // The lower edge of each board lies outside the one under it.
        const q = at(u, (k + f * 1.12) / (STRAKES + 0.12), side, 0.022 * (1 - f));
        p.setXYZ(i, q.x, q.y, q.z);
        uv.setXY(i, u * 2.2, (k + f) * 0.18);
      }
      g.computeVertexNormals();
      bag.add(k === STRAKES - 1 ? "blue" : "pine", g, 0.9 + (k % 2) * 0.14);
    }
  const edge = (side: number) =>
    new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => at(i / 7 - 1, 1, side, 0.01)));
  for (const side of [-1, 1]) bag.add("pine", new THREE.TubeGeometry(edge(side), 40, 0.024, 6), 0.75);
  for (const s of [-1, 1]) {
    const stem = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * L * 0.8, -0.1, 0),
      new THREE.Vector3(s * L * 0.93, 0.25, 0),
      new THREE.Vector3(s * L * 1.02, 0.92, 0),
    ]);
    bag.add("pine", new THREE.TubeGeometry(stem, 10, 0.035, 6), 0.7);
  }
  for (const x of [-1.05, 0, 1.05])
    bag.box("pine", [0.24, 0.035, x ? 1.04 : 1.24], [x, 0.24, 0], { tint: 1.1 });
  for (let k = -2; k <= 2; k++) bag.box("pine", [3, 0.02, 0.11], [0, 0.02, k * 0.13], { tint: 0.8 });
  for (const s of [-1, 1]) {
    bag.add(
      "pine",
      new THREE.CylinderGeometry(0.021, 0.021, 2.5, 7)
        .rotateZ(Math.PI / 2 - 0.03)
        .translate(0.1, 0.3, s * 0.27),
      1.2,
    );
    bag.box("pine", [0.62, 0.02, 0.12], [1.5, 0.35, s * 0.27], { tint: 1.2 });
  }
  return bag.group({ pine: wood(t, "#a8743f"), blue: wood(t, "#2f5f86") });
}
