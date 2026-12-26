"use client";

import * as THREE from "three";
import { MyStuff } from "../Contents";
import { MERGE_STATIC } from "../StaticMerge";
import { noise, once, smooth, surface, sweep, type V3 } from "./geo";
import { CHROME, bar, disc } from "./sanitary";

/** Towels and the bath mat: one looped cloth, its dye in the vertex colours so
 *  every piece shares the material and merges. */

const SPAN = 0.075;
const N = 256;
let maps: { map: THREE.Texture; normalMap: THREE.Texture } | null = null;

/** Loops as overlapping bumps on a jittered grid that wraps. */
function terry() {
  if (maps) return maps;
  const h = new Float32Array(N * N);
  const cells = 32;
  const step = N / cells;
  const rnd = (i: number, k: number) => {
    const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let c = 0; c < cells * cells; c++) {
    const cx = ((c % cells) + 0.5 + (rnd(c, 1) - 0.5) * 0.9) * step;
    const cy = (Math.floor(c / cells) + 0.5 + (rnd(c, 2) - 0.5) * 0.9) * step;
    const r = step * (0.62 + rnd(c, 3) * 0.3);
    const tall = 0.6 + rnd(c, 4) * 0.4;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
        if (d >= 1) continue;
        const i = ((y + N) % N) * N + ((x + N) % N);
        h[i] = Math.max(h[i], tall * Math.sqrt(1 - d));
      }
    }
  }
  const paint = (pixel: (x: number, y: number) => [number, number, number]) => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const g = c.getContext("2d")!;
    const img = g.createImageData(N, N);
    for (let i = 0; i < N * N; i++) img.data.set([...pixel(i % N, Math.floor(i / N)), 255], i * 4);
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.repeat.set(1 / SPAN, 1 / SPAN);
    return t;
  };
  const at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  const map = paint((x, y) => {
    const v = 186 + 69 * at(x, y);
    return [v, v, v];
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = paint((x, y) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * 0.9;
    const dy = (at(x, y + 1) - at(x, y - 1)) * 0.9;
    const k = 127.5 / Math.hypot(dx, dy, 1);
    return [127.5 + dx * k, 127.5 + dy * k, 127.5 + k];
  });
  return (maps = { map, normalMap });
}

function Terry() {
  return <meshStandardMaterial {...terry()} vertexColors roughness={0.98} metalness={0} />;
}

/** `shade` darkens the dye per vertex, for a border or a trodden middle. */
function dyed(g: THREE.BufferGeometry, colour: string, shade: (i: number) => number) {
  const c = new THREE.Color(colour);
  const a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length / 3; i++) {
    const s = shade(i);
    a.set([c.r * s, c.g * s, c.b * s], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

/** Gathered to almost nothing at the loop, opening into folds as it falls.
 *  A flat tube: the front of the cloth, round the edge, and the back. Origin
 *  at the hook, hanging down -y. */
function towelGeometry(len: number, colour: string, seed: number) {
  const K = 22;
  const NV = 36;
  // Closer rows at the gather and round the hem.
  const rows = Array.from({ length: NV + 1 }, (_, j) => (j / NV) ** 1.15);
  const point = (i: number, j: number): V3 => {
    const back = i > K;
    const s = back ? 2 - i / K : i / K;
    const hem = j === NV ? 0 : 1;
    const t = Math.min(rows[j] * 1.004, 1);
    const u = s * 2 - 1;
    const width = 0.014 + 0.068 * smooth(-0.03, 0.17, t) + 0.058 * smooth(0.05, 1, t);
    const swing = 0.4 * noise(t * 2.2, seed, 3);
    const depth = (0.018 + 0.008 * smooth(0, 0.3, t)) * (1 - 0.25 * smooth(0.5, 1, t));
    const fold =
      Math.sin((u * 1.55 + swing) * Math.PI + seed * 1.9) * depth +
      Math.sin((u * 3.4 - swing * 1.6) * Math.PI + seed) * depth * 0.32;
    // The last centimetres are a woven band, thinner than the loops.
    const band = smooth(0.875, 0.885, t) * (1 - smooth(0.925, 0.935, t));
    const thick = (0.0075 - 0.003 * band) * Math.sqrt(1 - u ** 6) * hem * smooth(-0.02, 0.02, t);
    const y = -t * len * (1 + 0.012 * Math.sin(u * 4 + seed)) + (hem ? 0 : -0.004);
    return [u * width + 0.012 * noise(t * 3, seed + 8, 5), y, fold + (back ? -thick : thick)];
  };
  // The front runs left to right with the drop, so columns go backwards.
  const n = 2 * K;
  const g = surface(n, NV, (i, j) => point(n - i, j), (i, j) => [((n - i) / K) * 0.27, -rows[j] * len]);
  return dyed(g, colour, (i) => {
    const t = rows[Math.floor(i / (n + 1))];
    const band = smooth(0.875, 0.885, t) * (1 - smooth(0.925, 0.935, t));
    return 1.12 - 0.36 * band;
  });
}

/**
 * Two towels on chrome hooks.
 *
 * In the door reveal, on the left as you come in: a nook deep enough for them.
 * They hang from one point each rather than folded over a rail.
 *
 * Origin at the wall face, local +z into the room.
 */
export function Towels({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const HOOK_Y = 1.62;
  /**
   * Across, length, hang, how far it stands off the wall, colour. Two of each,
   * because a matching pair hung dead straight reads as one towel drawn twice.
   *
   * The colours are well under the ones they read as: the wall takes the
   * hall's lamp full on, and at a true linen and mid-grey both came back cream.
   *
   * The second is stepped forward because at this spacing the hems cross.
   */
  const TOWELS: [number, number, number, number, string][] = [
    [-0.06, 0.97, 0.035, 0, "#8f8574"],
    [0.06, 0.88, -0.028, 0.034, "#4a4d50"],
  ];
  const chrome = <meshStandardMaterial {...CHROME} />;

  return (
    <group position={position} rotation={rotation}>
      <MyStuff>
        <group userData={MERGE_STATIC}>
          {TOWELS.map(([x, len, tilt, step, colour], k) => (
            <group key={x} position={[x, 0, 0]} rotation={[0, 0, tilt]}>
              {/* the rose flat to the wall, the peg off it and its end cap */}
              <mesh geometry={disc(0.023, 0.009, "z")} position={[0, HOOK_Y, 0.001]}>
                {chrome}
              </mesh>
              <mesh geometry={bar([0, 0, 0.004], [0, 0.004, 0.07 + step], 0.0065)} position={[0, HOOK_Y, 0]} castShadow>
                {chrome}
              </mesh>
              <mesh geometry={disc(0.0115, 0.007, "z", 18)} position={[0, HOOK_Y + 0.004, 0.066 + step]}>
                {chrome}
              </mesh>

              {/* Leaned off the wall about the hook. About the group's origin on
                  the floor, the same angle swings the towel into the wall. */}
              <group position={[0, HOOK_Y - 0.022, 0.044 + step]} rotation={[-0.055, 0, 0]}>
                <mesh geometry={once(`towel:${k}`, () => towelGeometry(len, colour, k + 1))} castShadow receiveShadow>
                  <Terry />
                </mesh>
              </group>
              {/* the loop it hangs by, across the peg */}
              <mesh
                geometry={once(`towel-loop:${k}`, () => {
                  const pts = Array.from({ length: 17 }, (_, q): V3 => {
                    const a = (q / 16) * Math.PI * 2;
                    return [Math.sin(a) * 0.012, -0.014 + Math.cos(a) * 0.022, 0];
                  });
                  return dyed(sweep(pts, 0.003, 6), colour, () => 1);
                })}
                position={[0, HOOK_Y, 0.044 + step]}
              >
                <Terry />
              </mesh>
            </group>
          ))}
        </group>
      </MyStuff>
    </group>
  );
}

const MAT = { w: 0.5, l: 0.9, h: 0.022 };

/** A tufted mat: a flat woven border, a thick field that is never quite even,
 *  and an edge that rolls to the floor. */
function matGeometry() {
  const NU = 26;
  const NV = 44;
  const line = (k: number, n: number, half: number) => {
    // two rows down the side, the rest across the top
    if (k === 0 || k === n) return [Math.sign(k - 1) * half, 0.0015];
    const t = ((k - 1) / (n - 2)) * 2 - 1;
    return [t * (half - 0.002), 1];
  };
  const shades: number[] = [];
  const g = surface(
    NU,
    NV,
    (i, j) => {
      const [x, a] = line(NU - i, NU, MAT.w / 2);
      const [z, b] = line(j, NV, MAT.l / 2);
      const edge = Math.min(MAT.w / 2 - Math.abs(x), MAT.l / 2 - Math.abs(z));
      const field = smooth(0.03, 0.05, edge);
      const y = edge < 0.0015 ? 0.0015 : 0.011 + field * (0.009 + 0.0022 * noise(x * 26, z * 26, 4) + 0.002 * noise(x * 7, z * 7, 9));
      shades.push((a === 1 && b === 1 ? 1 : 0.7) * (0.92 + field * 0.38 + 0.08 * noise(x * 9, z * 9, 2)));
      return [x + 0.0025 * noise(z * 6, 2, 1) * (1 - field), y, z];
    },
    (i, j) => [line(NU - i, NU, MAT.w / 2)[0], line(j, NV, MAT.l / 2)[0]],
  );
  return dyed(g, "#6d6252", (i) => shades[i]);
}

/** The mat on the bathroom floor, the one soft thing in a tiled room. */
export function BathMat({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={once("bathmat", matGeometry)} position={[0, 0.004, 0]} receiveShadow>
        <Terry />
      </mesh>
    </group>
  );
}
