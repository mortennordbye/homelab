"use client";

import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { Coats } from "./coats";
import { WARDROBE } from "./layout";

const { w: W, h: H, d: D, z: Z } = WARDROBE;
const LEFT = [-0.47, -0.39, -0.32],
  RIGHT = [0.31, 0.39, 0.47];

/** The wardrobe from behind, standing in the snow with the bedroom light in it. */
export function WayBack() {
  const view = useTexture("/place/bedroom-view.webp", (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
  });
  const oak = <meshStandardMaterial color="#5b4028" roughness={0.7} />;
  return (
    <group position={[0, 0.02, Z]} rotation-y={Math.PI}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[(s * W) / 2, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.03, H, D]} />
            {oak}
          </mesh>
          {/* the two doors, open wide */}
          <group position={[(s * W) / 2, 0, D / 2]} rotation-y={s * 1.95}>
            <mesh position={[(-s * W) / 4, H / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[W / 2, H, 0.028]} />
              {oak}
            </mesh>
            {[0.3, 0.72].map((y) => (
              <mesh key={y} position={[(-s * W) / 4, H * (y === 0.3 ? 0.27 : 0.73), 0]}>
                <boxGeometry args={[W / 2 - 0.15, H * 0.38, 0.04]} />
                <meshStandardMaterial color="#6b4c30" roughness={0.66} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
      {[0.02, H].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[W + (y > 1 ? 0.12 : 0), 0.04, D + (y > 1 ? 0.08 : 0)]} />
          {oak}
        </mesh>
      ))}
      <mesh position={[0, H + 0.02, 0]} scale={[1, 0.17, 0.56]} castShadow>
        <sphereGeometry args={[0.62, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e9f0fa" roughness={0.9} />
      </mesh>
      <mesh position={[0, H / 2, -D / 2]}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial map={view} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, H - 0.3, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.012, 0.012, W, 10]} />
        <meshStandardMaterial color="#9a9da0" metalness={0.85} roughness={0.3} />
      </mesh>
      <Coats x={LEFT} y={H - 0.3} seed={2} />
      <Coats x={RIGHT} y={H - 0.3} seed={5} />
      <pointLight position={[0, 1.5, 0.35]} color="#ffb877" intensity={5} distance={7} decay={1.8} />
    </group>
  );
}
