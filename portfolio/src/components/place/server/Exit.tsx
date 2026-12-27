"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { useItem } from "./aim";
import { doorway } from "./Chassis";
import { useServer } from "./facts";
import { D, EXIT, GOLD, MONO, engraved } from "./layout";

const ring = (inner: number, outer: number, depth: number) => {
  const s = new THREE.Shape(doorway(outer));
  s.holes.push(new THREE.Path(doorway(inner).reverse()));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
};

/** The way out on foot: a doorway in the grille with the living room behind it.
 *  Walking through it is enough; see `isOut`. */
export function Exit({ home }: { home: () => void }) {
  const { t } = useServer();
  const g = useMemo(() => ({ frame: ring(0.05, 0.3, 0.3), glow: ring(0, 0.05, 0.36) }), []);
  useItem({ at: [EXIT.x, 1.9, -D], reach: 11, label: t.wayOut, verb: t.goOut, use: home });
  return (
    <>
      <mesh geometry={g.frame} position={[0, 0, -D + 0.3]} castShadow receiveShadow>
        <meshStandardMaterial {...GOLD} />
      </mesh>
      <mesh geometry={g.glow} position={[0, 0, -D + 0.3]}>
        <meshBasicMaterial color={[2.6, 1.4, 0.55]} />
      </mesh>
      <RoundedBox
        args={[3.9, 0.62, 0.16]}
        radius={0.05}
        smoothness={2}
        position={[EXIT.x, EXIT.top + 0.85, -D + 0.48]}
        castShadow
      >
        <meshStandardMaterial color="#17120d" roughness={0.5} />
      </RoundedBox>
      <mesh position={[EXIT.x, EXIT.top + 0.85, -D + 0.565]}>
        <planeGeometry args={[3.7, 0.5]} />
        <meshBasicMaterial
          map={engraved(t.back, 3.7, 0.5, "#17120d", "#ffc27a", MONO)}
          color={[1.5, 1.5, 1.5]}
        />
      </mesh>
      <pointLight position={[EXIT.x, 2, -D + 1.6]} intensity={34} distance={12} decay={1.6} color="#ffb870" />
    </>
  );
}
