"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { NO_MERGE } from "../StaticMerge";
import { lathe, sweep } from "../furniture/geo";
import { useItem } from "./aim";
import { live, partCard, useServer } from "./facts";
import { AMBER, CHIP, D, GOLD, MONO, TIN, engraved } from "./layout";

/** The network port and the disk. */
export function Ports({ home }: { home: () => void }) {
  const d = useServer(),
    { t, spec } = d;
  const shell = useMemo(() => {
    const s = new THREE.Shape(
      [
        [-2.6, 0],
        [2.6, 0],
        [2.6, 4.7],
        [-2.6, 4.7],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    s.holes.push(
      new THREE.Path(
        [
          [-1.9, 0.25],
          [1.9, 0.25],
          [1.9, 3],
          [1.1, 3],
          [1.1, 3.6],
          [0.6, 3.6],
          [0.6, 4.1],
          [-0.6, 4.1],
          [-0.6, 3.6],
          [-1.1, 3.6],
          [-1.1, 3],
          [-1.9, 3],
        ]
          .map(([x, y]) => new THREE.Vector2(x, y))
          .reverse(),
      ),
    );
    return new THREE.ExtrudeGeometry(s, {
      depth: 5.4,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
    });
  }, []);
  const contacts = useMemo(
    () =>
      mergeGeometries(
        Array.from({ length: 8 }, (_, i) =>
          sweep(
            [
              [-1.4 + i * 0.4, 0.4, 0.2],
              [-1.4 + i * 0.4, 0.5, 2.4],
              [-1.4 + i * 0.4, 1.25, 4.4],
              [-1.4 + i * 0.4, 1.4, 4.7],
            ],
            0.07,
            8,
          ),
        ),
      )!,
    [],
  );
  useItem({
    at: [-18.4, 1.7, -30],
    reach: 9,
    label: t.network,
    verb: t.read,
    use: () => partCard(d, { title: t.wayIn, body: t.networkBody, rows: live.network(d) }),
  });
  useItem({
    at: [-3.5, 1.3, -41],
    reach: 6.5,
    label: t.diskTitle(spec.disk),
    verb: t.read,
    use: () => partCard(d, { title: t.diskTitle(spec.disk), body: t.diskBody, rows: live.disk(d) }),
  });
  useItem({ at: [2, 3.2, -D], reach: 11, label: t.grille, verb: t.goOut, use: home });
  return (
    <>
      <group position={[-23.6, 0, -30]} rotation-y={Math.PI / 2}>
        <mesh geometry={shell} castShadow receiveShadow>
          <meshStandardMaterial {...TIN} color="#8f9393" roughness={0.36} />
        </mesh>
        <mesh position={[0, 2, 0.1]}>
          <planeGeometry args={[4, 4.2]} />
          <meshBasicMaterial color={[1.6, 0.85, 0.32]} />
        </mesh>
        <mesh geometry={contacts}>
          <meshStandardMaterial {...GOLD} />
        </mesh>
        <pointLight position={[0, 1.9, 4.4]} intensity={26} distance={13} decay={1.6} color="#ff9d45" />
        {[-2.2, 2.2].map((x) => (
          <mesh key={x} position={[x, 4.1, 5.46]}>
            <boxGeometry args={[0.5, 0.42, 0.06]} />
            <meshStandardMaterial color="#000" emissive={AMBER} emissiveIntensity={2.4} />
          </mesh>
        ))}
      </group>
      <group position={[-12.6, 0, -42]}>
        <pointLight position={[-4, 3.6, 3.4]} intensity={26} distance={15} decay={1.6} color="#cfe0ff" />
        <pointLight position={[6.5, 3.2, 3.2]} intensity={22} distance={13} decay={1.6} color="#ffd2a0" />
        {[...Array(9)].map((_, i) => (
          <Blink key={i} x={-8.9 + i * 2.1} seed={i * 1.7 + 1} />
        ))}
        <RoundedBox
          args={[21, 0.24, 5.6]}
          radius={0.04}
          smoothness={2}
          position={[0, 0.82, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#14202c" roughness={0.36} envMapIntensity={1.6} />
        </RoundedBox>
        <RoundedBox
          args={[1.6, 1.3, 6.4]}
          radius={0.08}
          smoothness={2}
          position={[-10.4, 0.65, 0]}
          castShadow
        >
          <meshStandardMaterial color="#1b1d1e" roughness={0.5} />
        </RoundedBox>
        {[
          [-6.4, 3.4],
          [-0.6, 4.6],
          [5.2, 4.6],
        ].map(([x, w], i) => (
          <group key={x} position={[x, 1.2, 0]}>
            <RoundedBox args={[w, 0.5, 4.4]} radius={0.05} smoothness={2} castShadow receiveShadow>
              <meshStandardMaterial {...CHIP} />
            </RoundedBox>
            <mesh position={[0, 0.255, 0]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[w * 0.8, 0.7]} />
              <meshStandardMaterial
                map={engraved(
                  ["controller", "flash 0", "flash 1"][i],
                  w * 0.8,
                  0.7,
                  "#17191a",
                  "#aab0aa",
                  MONO,
                )}
                roughness={0.55}
              />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

function Blink({ x, seed }: { x: number; seed: number }) {
  const m = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    m.current!.emissiveIntensity =
      Math.sin(clock.elapsedTime * (3 + seed)) + Math.sin(clock.elapsedTime * 1.3 * seed) > 0.5 ? 3 : 0.15;
  });
  return (
    <mesh userData={NO_MERGE} position={[x, 1.02, 2.5]}>
      <boxGeometry args={[0.34, 0.16, 0.2]} />
      <meshStandardMaterial ref={m} color="#0b0c0c" emissive="#5fb4ff" />
    </mesh>
  );
}

const LENS = lathe(
  [
    [0, 0.34],
    [0.14, 0.32],
    [0.28, 0.25],
    [0.38, 0.13],
    [0.42, 0],
  ],
  32,
  "z",
);
function Lamp({ name, awake, x }: { name: string; awake: boolean; x: number }) {
  const m = useRef<THREE.MeshStandardMaterial>(null);
  const d = useServer(),
    { t } = d;
  useItem({
    at: [x, 1.25, -33.9],
    reach: 4.2,
    label: name,
    verb: t.read,
    use: () => partCard(d, { kicker: "Kubernetes", title: name, body: t.appBody, rows: live.app(d, name) }),
  });
  useFrame(({ clock }, dt) => {
    const k = awake ? 1.9 + Math.sin(clock.elapsedTime * 1.4 + x) * 0.18 : 0.02;
    m.current!.emissiveIntensity += (k - m.current!.emissiveIntensity) * Math.min(1, dt * 3);
  });
  return (
    <group position={[x, 0, -34.4]}>
      <RoundedBox
        args={[1.3, 2.05, 0.8]}
        radius={0.05}
        smoothness={2}
        position={[0, 1.04, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#cfcabc" roughness={0.42} />
      </RoundedBox>
      {[-0.68, 0.68].map((e) => (
        <RoundedBox
          key={e}
          args={[0.12, 0.5, 0.84]}
          radius={0.03}
          smoothness={2}
          position={[e, 0.27, 0]}
          castShadow
        >
          <meshStandardMaterial {...TIN} />
        </RoundedBox>
      ))}
      <mesh position={[0, 1.38, 0.402]}>
        <circleGeometry args={[0.5, 32]} />
        <meshStandardMaterial color="#2a2c2b" roughness={0.3} />
      </mesh>
      <mesh geometry={LENS} position={[0, 1.38, 0.4]}>
        <meshStandardMaterial
          ref={m}
          color={awake ? "#6b3c10" : "#3a3a36"}
          emissive="#ffa53a"
          emissiveIntensity={0}
          roughness={0.12}
          envMapIntensity={2.4}
        />
      </mesh>
      <mesh position={[0, 0.62, 0.405]}>
        <planeGeometry args={[1.2, 0.24]} />
        <meshStandardMaterial map={engraved(name, 1.2, 0.24, "#cfcabc", "#1d211f", MONO)} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** One lamp for each app that KEDA may put to sleep. */
export function Sleepers() {
  const tiles = useServer().status?.apps?.tiles ?? [];
  return (
    <>
      {tiles.slice(0, 7).map((a, i) => (
        <Lamp key={a.name} name={a.name} awake={a.state === "awake"} x={-7.4 - i * 1.62} />
      ))}
      {[-9, -14].map((x) => (
        <pointLight key={x} position={[x, 2, -32.4]} intensity={9} distance={7} decay={1.6} color="#ffc080" />
      ))}
    </>
  );
}
