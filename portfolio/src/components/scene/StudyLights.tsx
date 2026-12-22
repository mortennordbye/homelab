"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type * as THREE from "three";

/**
 * The rig the globe, the resume sheet and the work shelf share
 * (docs/apps/portfolio/brand/decisions.md §6): one warm window at the upper
 * left, a dim moss bounce so the dark side is not dead, and a rake across the
 * surface the object stands on. `surfaceY` is the height of that surface.
 */
export function StudyLights({
  surfaceY,
  ambientColor = "#31251a",
  ambient = 0.42,
  keyLight = 3,
  children,
}: {
  surfaceY: number;
  ambientColor?: string;
  ambient?: number;
  keyLight?: number;
  children?: ReactNode;
}) {
  const rakeTarget = useRef<THREE.Object3D>(null);
  const rake = useRef<THREE.SpotLight>(null);

  useEffect(() => {
    if (rake.current && rakeTarget.current) rake.current.target = rakeTarget.current;
  }, []);

  return (
    <>
      <ambientLight color={ambientColor} intensity={ambient} />
      <directionalLight
        color="#ffd49a"
        intensity={keyLight}
        position={[-5.5, 5.5, 4.5]}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={26}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0006}
        shadow-radius={3}
      />
      <directionalLight color="#6f9c72" intensity={0.5} position={[5, -0.5, 2]} />
      {children}
      <spotLight
        ref={rake}
        color="#ffca8a"
        intensity={26}
        distance={22}
        angle={0.72}
        penumbra={0.85}
        decay={1.6}
        position={[-4.5, 2.2, 5.5]}
      />
      <object3D ref={rakeTarget} position={[1.2, surfaceY, 0.5]} />
    </>
  );
}
