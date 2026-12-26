"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { PAINT } from "@/components/materials/paint";
import { DOWNLIGHTS, FLAT } from "./flat";

/** The recessed ceiling spots. Their light is in `light.bin`, not in a lamp
 *  here: move one in `DOWNLIGHTS` and the light must be baked again. */
export function Downlights({ on }: { on: boolean }) {
  return (
    <>
      <Discs r={0.048} y={0.004} h={0.008}>
        <meshStandardMaterial color={PAINT.trim} roughness={0.45} />
      </Discs>
      <Discs r={0.036} y={0.0085} h={0.001}>
        <meshStandardMaterial color="#6d6a64" roughness={0.3} metalness={0.7} />
      </Discs>
      <Discs r={0.024} y={0.0095} h={0.001}>
        <meshStandardMaterial color={on ? "#2a2118" : "#b9b6ae"} emissive="#ffe6c4" emissiveIntensity={on ? 2.4 : 0} roughness={0.3} />
      </Discs>
    </>
  );
}

function Discs({ r, y, h, children }: { r: number; y: number; h: number; children: React.ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    DOWNLIGHTS.forEach(([x, , z], i) => ref.current!.setMatrixAt(i, m.makeTranslation(x, FLAT.h - y, z)));
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [y]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, DOWNLIGHTS.length]}>
      <cylinderGeometry args={[r, r, h, 28]} />
      {children}
    </instancedMesh>
  );
}
