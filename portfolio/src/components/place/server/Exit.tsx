"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { useItem } from "./aim";
import { doorway } from "./Chassis";
import { useServer } from "./facts";
import { DOOR, EXITS, GOLD, MONO, engraved } from "./layout";

const ring = (inner: number, outer: number, depth: number) => {
  const s = new THREE.Shape(doorway(outer));
  s.holes.push(new THREE.Path(doorway(inner).reverse()));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
};

const SIGN = DOOR.top + 0.85;

/** A way out on foot: a lit doorway with the living room behind it. Walking
 *  through it is enough; see `isOut`. */
export function Exit({ at, home }: { at: keyof typeof EXITS; home: () => void }) {
  const { t } = useServer();
  const { x, z } = EXITS[at];
  const g = useMemo(() => ({ frame: ring(0.05, 0.3, 0.3), glow: ring(-0.03, 0.05, 0.36) }), []);
  useItem({ at: [x, 1.9, z], reach: at === "far" ? 11 : 6, label: t.wayOut, verb: t.goOut, use: home });
  return (
    <group position={[x, 0, at === "far" ? z + 0.3 : z + 0.1]} rotation-y={at === "far" ? 0 : Math.PI}>
      <mesh geometry={g.frame} castShadow receiveShadow>
        <meshStandardMaterial {...GOLD} />
      </mesh>
      <mesh geometry={g.glow}>
        <meshBasicMaterial color={[2.6, 1.4, 0.55]} />
      </mesh>
      <RoundedBox args={[3.9, 0.62, 0.16]} radius={0.05} smoothness={2} position={[0, SIGN, 0.18]} castShadow>
        <meshStandardMaterial color="#17120d" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, SIGN, 0.265]}>
        <planeGeometry args={[3.7, 0.5]} />
        <meshBasicMaterial
          map={engraved(t.back, 3.7, 0.5, "#17120d", "#ffc27a", MONO)}
          color={[1.5, 1.5, 1.5]}
        />
      </mesh>
      <pointLight position={[0, 2, 1.3]} intensity={34} distance={12} decay={1.6} color="#ffb870" />
    </group>
  );
}
