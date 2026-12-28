"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lerp, rng, ss } from "./land";

const WOOL = ["#3d2a20", "#2b3a34", "#7a5c3a", "#26303f", "#5a2a2a", "#4b4a48", "#8a765a", "#1f2322"];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A coat on a hanger, seen from the front, the rail at y 0. `trim` marks what is not cloth. */
export function coat(seed: number) {
  const r = rng(seed),
    ph = r() * 6,
    long = 1.02 + r() * 0.2;
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, trim: number) => {
    const n = g.getAttribute("position").count;
    g.setAttribute("trim", new THREE.BufferAttribute(new Float32Array(n).fill(trim), 1));
    g.deleteAttribute("uv");
    parts.push(g.index ? g.toNonIndexed() : g);
  };
  const depth = (v: number) => 0.022 + ss(v, 0, 0.13) * 0.026 + v * 0.045;
  const body = new THREE.PlaneGeometry(1, 1, 40, 18);
  const p = body.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI * 2,
      v = 0.5 - p.getY(i),
      s = ss(v, 0, 0.13);
    const fold = 1 + Math.sin(a * 7 + ph + v * 1.4) * 0.16 * v + Math.sin(a * 3 + ph * 2) * 0.08;
    p.setXYZ(
      i,
      Math.sin(a) * (0.05 + s * 0.17 + v * 0.03) * (1 + (fold - 1) * 0.35),
      -0.07 - s * 0.05 - v * long,
      Math.cos(a) * depth(v) * fold * 1.15,
    );
  }
  body.computeVertexNormals();
  add(body, 0);
  for (const side of [-1, 1]) {
    // A sleeve, a little bent at the elbow, with its cuff.
    const line = new THREE.CatmullRomCurve3([
      V(side * 0.17, -0.12, 0),
      V(side * 0.245, -0.24, 0.005),
      V(side * (0.27 + r() * 0.02), -0.48, 0.012),
      V(side * (0.255 + r() * 0.02), -0.74, 0.04),
    ]);
    const sleeve = new THREE.TubeGeometry(line, 12, 1, 9);
    const q = sleeve.getAttribute("position"),
      m = V(0, 0, 0);
    for (let i = 0; i <= 12; i++) {
      line.getPointAt(i / 12, m);
      const w = lerp(0.062, 0.05, i / 12) * (1 + Math.sin(i * 2.1 + ph) * 0.07);
      for (let j = 0; j <= 9; j++) {
        const k = i * 10 + j;
        q.setXYZ(
          k,
          m.x + (q.getX(k) - m.x) * w,
          m.y + (q.getY(k) - m.y) * w,
          m.z + (q.getZ(k) - m.z) * w * 0.72,
        );
      }
    }
    sleeve.computeVertexNormals();
    add(sleeve, 0);
    add(
      new THREE.CylinderGeometry(0.054, 0.056, 0.045, 10, 1, true)
        .scale(1, 1, 0.75)
        .translate(side * 0.262, -0.73, 0.038),
      0.5,
    );
    // Lapel, and a pocket with its flap.
    const lapel = new THREE.Shape([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(side * 0.075, -0.02),
      new THREE.Vector2(side * 0.1, -0.12),
      new THREE.Vector2(side * 0.006, -0.36),
    ]);
    add(
      new THREE.ExtrudeGeometry(lapel, { depth: 0.008, bevelEnabled: false })
        .rotateX(-0.09)
        .translate(0, -0.1, depth(0.05) * 1.25),
      0.5,
    );
    add(new THREE.BoxGeometry(0.1, 0.028, 0.012).translate(side * 0.12, -0.72, depth(0.6) * 1.12), 0.5);
  }
  add(
    new THREE.TorusGeometry(0.062, 0.019, 6, 16)
      .rotateX(Math.PI / 2 - 0.35)
      .scale(1, 1.2, 0.8)
      .translate(0, -0.085, 0.006),
    0.5,
  );
  for (let k = 0; k < 4; k++)
    add(
      new THREE.CylinderGeometry(0.0135, 0.0135, 0.009, 10)
        .rotateX(Math.PI / 2)
        .translate(0.014, -0.5 - k * 0.14, depth(0.4 + k * 0.13) * 1.2 + 0.008),
      1,
    );
  // The hanger and its hook.
  add(new THREE.TorusGeometry(0.02, 0.0028, 5, 12, Math.PI * 1.5).translate(0, 0.004, 0), 1);
  add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.07, 5).translate(0, -0.045, 0), 1);
  const g = mergeGeometries(parts)!;
  parts.forEach((q) => q.dispose());
  return g;
}

/** The coat in the wardrobe: wool, darker at the collar and the cuffs, horn buttons. */
function hung(seed: number, colour: string) {
  const g = coat(seed);
  const trim = g.getAttribute("trim");
  const cloth = new THREE.Color(colour),
    horn = new THREE.Color("#2a1d14");
  const c = new Float32Array(trim.count * 3);
  for (let i = 0; i < trim.count; i++) {
    const t = trim.getX(i),
      k = t > 0.7 ? horn : cloth,
      f = t > 0.2 && t < 0.7 ? 0.72 : 1;
    c.set([k.r * f, k.g * f, k.b * f], i * 3);
  }
  g.deleteAttribute("trim");
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  // Seen edge on, and narrow enough for the depth of the wardrobe.
  return g.scale(0.84, 1, 1).rotateY(Math.PI / 2);
}

/** Coats on a rail at `y`, as one mesh. `x` places each one. */
export function Coats({ x, y, seed }: { x: readonly number[]; y: number; seed: number }) {
  const geo = useMemo(() => {
    const parts = x.map((at, i) =>
      hung(seed * 31 + i * 7, WOOL[(i * 3 + seed) % WOOL.length])
        .rotateY(Math.sin(i * 5.1 + seed) * 0.12)
        .translate(at, y, 0),
    );
    const whole = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    return whole;
  }, [x, y, seed]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.96} side={THREE.DoubleSide} />
    </mesh>
  );
}
