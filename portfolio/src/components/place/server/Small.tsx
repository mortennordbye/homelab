"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sheet, texture } from "@/components/materials/paint";
import { lathe } from "../furniture/geo";
import { ALU, AMBER, CANS, CAPS, CHIP, COILS, H, ICS, TIN, rnd } from "./layout";

const LEDS = [AMBER, "#4aa8ff", AMBER];

function Many({
  at,
  geometry,
  scale,
  children,
  shadow = true,
}: {
  at: [number, number, number][];
  geometry: THREE.BufferGeometry;
  scale?: (i: number) => number;
  children: React.ReactNode;
  shadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0);
    at.forEach(([x, z, a], i) => {
      const s = scale?.(i) ?? 1;
      ref.current!.setMatrixAt(
        i,
        m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s, s)),
      );
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [at, scale]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, at.length]} castShadow={shadow} receiveShadow>
      {children}
    </instancedMesh>
  );
}
const canSize = (i: number) => 0.75 + ((i * 7) % 5) * 0.12;
/** Everything small on the board, instanced. */
export function Small() {
  const g = useMemo(() => {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const top = (() => {
      const s = new THREE.CircleGeometry(0.86, 40).rotateX(-Math.PI / 2).translate(0, 3.0, 0);
      return s;
    })();
    return {
      base: mergeGeometries([box(2, 0.3, 2, 0, 0.15, 0)])!,
      can: lathe(
        [
          [0, 2.96],
          [0.8, 2.96],
          [0.9, 2.99],
          [0.96, 2.9],
          [0.97, 2.75],
          [0.97, 0.62],
          [0.9, 0.52],
          [0.97, 0.42],
          [0.97, 0.3],
          [0, 0.3],
        ],
        44,
      ),
      mark: mergeGeometries([top.toNonIndexed()])!,
      half: lathe(
        [
          [0, 2.985],
          [0.84, 2.985],
        ],
        40,
      ),
      vent: mergeGeometries([box(1.2, 0.012, 0.04, 0, 2.99, 0), box(0.04, 0.012, 1.2, 0, 2.99, 0)])!,
      coil: mergeGeometries([box(2.4, 1.5, 2.4, 0, 0.8, 0)])!,
      coilPad: mergeGeometries([box(2.6, 0.3, 0.9, 0, 0.15, 0)])!,
      ic: box(2.3, 0.62, 2.3, 0, 0.5, 0),
      legs: mergeGeometries(
        Array.from({ length: 12 }, (_, i) =>
          [-1, 1].flatMap((s) => [
            box(0.09, 0.05, 0.42, -1 + i * 0.18, 0.03, s * 1.36),
            box(0.09, 0.34, 0.05, -1 + i * 0.18, 0.2, s * 1.2),
            box(0.42, 0.05, 0.09, s * 1.36, 0.03, -1 + i * 0.18),
            box(0.05, 0.34, 0.09, s * 1.2, 0.2, -1 + i * 0.18),
          ]),
        ).flat(),
      )!,
      body: box(0.34, 0.3, 0.32, 0, 0.16, 0),
      ends: mergeGeometries([box(0.13, 0.32, 0.34, -0.23, 0.165, 0), box(0.13, 0.32, 0.34, 0.23, 0.165, 0)])!,
    };
  }, []);
  return (
    <>
      <Many at={CANS} geometry={g.base} scale={canSize}>
        <meshStandardMaterial {...CHIP} />
      </Many>
      <Many at={CANS} geometry={g.can} scale={canSize}>
        <meshStandardMaterial {...ALU} side={THREE.DoubleSide} />
      </Many>
      <Many at={CANS} geometry={g.vent} scale={canSize} shadow={false}>
        <meshStandardMaterial color="#4c5051" roughness={0.6} />
      </Many>
      <Many at={COILS} geometry={g.coil}>
        <meshStandardMaterial color="#4a4c4d" roughness={0.85} />
      </Many>
      <Many at={COILS} geometry={g.coilPad}>
        <meshStandardMaterial {...TIN} />
      </Many>
      <Many at={ICS} geometry={g.ic}>
        <meshStandardMaterial {...CHIP} />
      </Many>
      <Many at={ICS} geometry={g.legs}>
        <meshStandardMaterial {...TIN} />
      </Many>
      <Many at={CAPS} geometry={g.body}>
        <meshStandardMaterial color="#8a6a48" roughness={0.5} />
      </Many>
      <Many at={CAPS} geometry={g.ends}>
        <meshStandardMaterial {...TIN} />
      </Many>
      {CAPS.filter((_, i) => i % 41 === 0).map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.3, 0.16, 0.24]} />
            <meshStandardMaterial color="#000" emissive={LEDS[i % 3]} emissiveIntensity={3} />
          </mesh>
          {i < 5 && (
            <pointLight position={[0, 0.9, 0]} intensity={4} distance={5} decay={1.7} color={LEDS[i % 3]} />
          )}
        </group>
      ))}
    </>
  );
}

export function Dust() {
  const g = useMemo(() => {
    const p = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) p.set([(rnd() * 2 - 1) * 14, rnd() * H, -14 - rnd() * 36], i * 3);
    const b = new THREE.BufferGeometry();
    b.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return b;
  }, []);
  const map = useMemo(() => {
    const [c, q] = sheet(32);
    const r = q.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "#fff");
    r.addColorStop(1, "rgba(255,255,255,0)");
    q.fillStyle = r;
    q.fillRect(0, 0, 32, 32);
    return texture(c, true);
  }, []);
  const ref = useRef<THREE.Points>(null);
  useFrame(({ clock }) => {
    ref.current!.position.set(
      Math.sin(clock.elapsedTime * 0.11) * 0.8,
      Math.sin(clock.elapsedTime * 0.17) * 0.4,
      0,
    );
  });
  return (
    <points ref={ref} geometry={g}>
      <pointsMaterial
        map={map}
        size={0.07}
        color="#ffd9a4"
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
