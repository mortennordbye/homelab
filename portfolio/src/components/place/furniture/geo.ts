import * as THREE from "three";

/** Smooth geometry for the moulded and woven pieces: porcelain, taps, cloth.
 *  All of it is indexed with position, normal and uv, so it merges with the
 *  RoundedBox and primitive meshes that share its material. */

export type V3 = [number, number, number];

const cache = new Map<string, THREE.BufferGeometry>();

/** Builds a geometry once per key. Shared, so never mutate or dispose. */
export function once(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}

/** Smooth normals, summed over every vertex at the same point, so a closed
 *  seam or a collapsed pole shades without a line. */
function weldNormals(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const index = g.getIndex()!;
  const slot = new Map<string, number>();
  const at = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
    let s = slot.get(k);
    if (s === undefined) slot.set(k, (s = slot.size));
    at[i] = s;
  }
  const sum = new Float32Array(slot.size * 3);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < index.count; t += 3) {
    const v = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    a.fromBufferAttribute(p, v[0]);
    b.fromBufferAttribute(p, v[1]);
    c.fromBufferAttribute(p, v[2]);
    c.sub(b).cross(a.sub(b));
    for (const i of v) {
      sum[at[i] * 3] += c.x;
      sum[at[i] * 3 + 1] += c.y;
      sum[at[i] * 3 + 2] += c.z;
    }
  }
  const n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) a.fromArray(sum, at[i] * 3).normalize().toArray(n, i * 3);
  g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
}

/** A grid of (nu + 1) by (nv + 1) points. Faces look along du x dv. */
export function surface(
  nu: number,
  nv: number,
  point: (i: number, j: number) => V3,
  uv: (i: number, j: number) => [number, number] = (i, j) => [i / nu, j / nv],
) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const st = new Float32Array((nu + 1) * (nv + 1) * 2);
  const idx = new Uint32Array(nu * nv * 6);
  for (let j = 0, k = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++, k++) {
      pos.set(point(i, j), k * 3);
      st.set(uv(i, j), k * 2);
    }
  }
  for (let j = 0, k = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++, k += 6) {
      const q = j * (nu + 1) + i;
      idx.set([q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1], k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(st, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  weldNormals(g);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Skin over closed rings of equal length. The outside faces out when the
 *  rings run over the top outwards and then down. */
export function loft(rings: V3[][]) {
  const n = rings[0].length;
  return surface(n, rings.length - 1, (i, j) => rings[j][i % n]);
}

/** A horizontal rounded rectangle, from +x towards +z. */
export function rrect(hw: number, hd: number, r: number, y: number, cx = 0, cz = 0, arc = 6, side = 1): V3[] {
  const out: V3[] = [];
  const corners = [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ];
  for (const [k, [sx, sz, q]] of corners.entries()) {
    for (let s = 0; s <= arc; s++) {
      const a = ((q + s / arc) * Math.PI) / 2;
      out.push([cx + sx * (hw - r) + Math.cos(a) * r, y, cz + sz * (hd - r) + Math.sin(a) * r]);
    }
    const [nx, nz, nq] = corners[(k + 1) % 4];
    const a = (nq * Math.PI) / 2;
    const from = out[out.length - 1];
    const to = [cx + nx * (hw - r) + Math.cos(a) * r, cz + nz * (hd - r) + Math.sin(a) * r];
    for (let s = 1; s < side; s++)
      out.push([from[0] + ((to[0] - from[0]) * s) / side, y, from[2] + ((to[1] - from[2]) * s) / side]);
  }
  return out;
}

/** A turned part. `profile` is [radius, height] from the top centre outwards
 *  and down; `axis` is where its top points. */
export function lathe(profile: [number, number][], segments = 32, axis: "x" | "y" | "z" = "y") {
  return surface(segments, profile.length - 1, (i, j) => {
    const a = ((i % segments) / segments) * Math.PI * 2;
    const [r, h] = profile[j];
    const x = r * Math.cos(a);
    const z = r * Math.sin(a);
    return axis === "y" ? [x, h, z] : axis === "z" ? [x, -z, h] : [h, -x, z];
  });
}

/** A round bar along a path, closed at both ends. */
export function sweep(path: V3[], radius: number | ((t: number) => number), segments = 12) {
  const r = typeof radius === "number" ? () => radius : radius;
  const pts = path.map((p) => new THREE.Vector3(...p));
  const last = pts.length - 1;
  const tangent = (i: number) =>
    pts[Math.min(i + 1, last)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
  const t0 = tangent(0);
  const n = new THREE.Vector3(1, 0, 0);
  if (Math.abs(t0.x) > 0.8) n.set(0, 1, 0);
  const rings: V3[][] = [];
  const ring = (c: THREE.Vector3, t: THREE.Vector3, rad: number) => {
    const b = t.clone().cross(n);
    rings.push(
      Array.from({ length: segments }, (_, k) => {
        const a = (k / segments) * Math.PI * 2;
        return c
          .clone()
          .addScaledVector(n, Math.cos(a) * rad)
          .addScaledVector(b, Math.sin(a) * rad)
          .toArray() as V3;
      }),
    );
  };
  pts.forEach((c, i) => {
    const t = tangent(i);
    n.addScaledVector(t, -n.dot(t)).normalize();
    const rad = r(i / last);
    if (i === 0) {
      ring(c, t, 0);
      ring(c, t, rad * 0.8);
    }
    ring(i === 0 ? c.clone().addScaledVector(t, rad * 0.15) : i === last ? c.clone().addScaledVector(t, -rad * 0.15) : c, t, rad);
    if (i === last) {
      ring(c, t, rad * 0.8);
      ring(c, t, 0);
    }
  });
  return loft(rings);
}

/** Seeded value noise, -1 to 1, smooth. */
export function noise(x: number, y: number, seed = 0) {
  const h = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const [u, v] = [f(x - i), f(y - j)];
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

export const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
