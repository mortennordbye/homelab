"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { DOWNLIGHTS, FLAT, SPOTS } from "./flat";
import { GlowMaterial } from "./light/Rig";

type Place = [number, number, number];
const GROUPS: ["living" | "bedroom" | "bath", Place[]][] = [
  ["living", [...SPOTS.living, ...SPOTS.hall]],
  ["bedroom", SPOTS.bedroom],
  ["bath", SPOTS.bath],
];

/** The recessed ceiling spots: a flat white ring and the silver cup inside it.
 *  Their light is in `light.bin`, not in a lamp here: move one in `SPOTS` and
 *  the light must be baked again. */
export function Downlights() {
  const [cup, glow] = useMemo(() => [radial(CUP), radial(GLOW)], []);
  return (
    <>
      <Spots at={DOWNLIGHTS} y={0.001}>
        <cylinderGeometry args={[0.047, 0.043, 0.002, 40]} />
        <meshStandardMaterial color="#f6f4ef" roughness={0.5} />
      </Spots>
      {GROUPS.map(([channel, at]) => (
        <Spots key={channel} at={at} y={0.0025} faceDown>
          <circleGeometry args={[0.034, 40]} />
          <GlowMaterial channel={channel} strength={1.8} map={cup} emissiveMap={glow} roughness={0.4} />
        </Spots>
      ))}
    </>
  );
}

/* Colour by distance from the middle. The ceiling is one closed plane, so the
   depth of the cup is painted: dark where the wall of it turns away. */
const CUP: [number, string][] = [
  [0, "#e9e7e2"], [0.42, "#dcdad4"], [0.5, "#a9a6a0"], [0.78, "#c9c6c0"], [0.93, "#b4b1ab"], [1, "#8f8c86"],
];
const GLOW: [number, string][] = [
  [0, "#ffffff"], [0.4, "#f4f4f4"], [0.52, "#6a6a6a"], [0.8, "#3a3a3a"], [1, "#141414"],
];

function radial(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, colour]) => fill.addColorStop(at, colour));
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function Spots({ at, y, faceDown = false, children }: { at: Place[]; y: number; faceDown?: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    if (faceDown) m.makeRotationX(Math.PI / 2);
    at.forEach(([x, , z], i) => ref.current!.setMatrixAt(i, m.setPosition(x, FLAT.h - y, z)));
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [at, y, faceDown]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, at.length]}>
      {children}
    </instancedMesh>
  );
}
