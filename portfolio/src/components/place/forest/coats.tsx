"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rng } from "./spruce";

const WOOL = ["#3d2a20", "#2b3a34", "#7a5c3a", "#26303f", "#5a2a2a", "#4b4a48", "#8a765a", "#1f2322"];

function tint(g: THREE.BufferGeometry, colour: string) {
  const c = new THREE.Color(colour);
  const n = g.getAttribute("position").count;
  g.setAttribute(
    "color",
    new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3),
  );
  return g;
}

/** A coat on a hanger, seen edge on: shoulders along z, the rail at y 0. */
function coat(seed: number, long: number) {
  const r = rng(seed);
  const g = new THREE.PlaneGeometry(1, 1, 40, 14);
  const p = g.getAttribute("position");
  const ph = r() * 6;
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI * 2;
    const v = 0.5 - p.getY(i);
    const s = THREE.MathUtils.smoothstep(v, 0, 0.13);
    const deep = 0.045 + s * 0.17 + v * 0.02;
    const thick = 0.022 + s * 0.022 + v * 0.03;
    const fold = 1 + Math.sin(a * 7 + ph + v * 1.4) * 0.13 * v + Math.sin(a * 3 + ph * 2) * 0.08;
    p.setXYZ(
      i,
      Math.cos(a) * thick * fold * 1.15,
      -0.07 - s * 0.05 - v * long,
      Math.sin(a) * deep * (1 + (fold - 1) * 0.35),
    );
  }
  g.computeVertexNormals();
  return g;
}

/** Coats on a rail at `y`, as one mesh. `x` places each one. */
export function Coats({ x, y, seed }: { x: readonly number[]; y: number; seed: number }) {
  const geo = useMemo(() => {
    const parts = x.flatMap((at, i) =>
      [
        tint(coat(seed * 31 + i * 7, 0.98 + ((i * 37) % 5) * 0.07), WOOL[(i * 3 + seed) % WOOL.length]),
        tint(new THREE.CylinderGeometry(0.0025, 0.0025, 0.09, 6).translate(0, -0.03, 0), "#9a9da0"),
      ].map((g) => g.rotateY(Math.sin(i * 5.1 + seed) * 0.12).translate(at, y, 0)),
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
