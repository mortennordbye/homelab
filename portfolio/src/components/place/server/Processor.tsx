"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sheet, texture } from "@/components/materials/paint";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { NO_MERGE } from "../StaticMerge";
import { lathe, surface, sweep, type V3 } from "../furniture/geo";
import { useItem } from "./aim";
import { HOST, cpuShare, live, partCard, useServer } from "./facts";
import { ALU, COPPER, DOWN, GOLD, H, READY, TIN, engraved } from "./layout";

const PX: V3 = [0, 0, -32];
export function Processor() {
  const d = useServer(),
    { t, spec } = d;
  const nodes = d.fresh ? d.status?.nodes?.list : undefined;
  const g = useMemo(() => {
    const fins = Array.from({ length: 24 }, (_, i) =>
      new THREE.BoxGeometry(0.09, 6.2, 9).translate(12.2 + i * 0.4, 4.1, -38.4),
    );
    const pipes = [-1.5, -0.5, 0.5, 1.5].map((k) => {
      const c = new THREE.CatmullRomCurve3(
        [
          [-3, 1.72, -32 + k * 1.5],
          [2.6, 1.72, -32 + k * 1.5],
          [4.4, 2.2, -32.4 + k * 1.4],
          [6.4, 4 + k * 0.1, -34 + k * 1.2],
          [9.4, 4.6 + k * 0.75, -36.6 + k * 1.1],
          [12, 4.6 + k * 0.9, -38.4 + k * 1.2],
          [22, 4.6 + k * 0.9, -38.4 + k * 1.2],
        ].map((v) => new THREE.Vector3(...v)),
        false,
        "centripetal",
      );
      return sweep(
        c.getPoints(70).map((p) => p.toArray() as V3),
        0.36,
        18,
      );
    });
    const lands = Array.from({ length: 34 }, (_, i) =>
      [-1, 1].flatMap((s) => [
        new THREE.BoxGeometry(0.14, 0.06, 0.3).translate(-4.4 + i * 0.267, 0.36, s * 4.75),
        new THREE.BoxGeometry(0.3, 0.06, 0.14).translate(s * 4.75, 0.36, -4.4 + i * 0.267),
      ]),
    ).flat();
    const screw = lathe(
      [
        [0, 1.0],
        [0.42, 1.0],
        [0.5, 0.92],
        [0.5, 0.7],
        [0.2, 0.68],
        [0.2, 0],
        [0, 0],
      ],
      28,
    );
    return {
      fins: mergeGeometries(fins)!,
      pipes: mergeGeometries(pipes)!,
      lands: mergeGeometries(lands)!,
      screw,
    };
  }, []);
  useItem({
    at: [0, 1.4, -28.3],
    reach: 6.5,
    label: spec.cpu,
    verb: t.read,
    use: () =>
      partCard(d, {
        title: spec.cpu,
        body: t.cpuBody(HOST.host),
        fixed: [
          { k: t.cores, v: spec.cores },
          { k: t.clock, v: spec.clock },
        ],
        rows: live.genesis(d),
      }),
  });
  return (
    <>
      <group position={PX}>
        <RoundedBox
          args={[10, 0.34, 10]}
          radius={0.04}
          smoothness={2}
          position={[0, 0.17, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#1c4a33" roughness={0.36} envMapIntensity={1.6} />
        </RoundedBox>
        <mesh geometry={g.lands}>
          <meshStandardMaterial {...GOLD} />
        </mesh>
        <RoundedBox
          args={[7.6, 1.0, 7.6]}
          radius={0.12}
          smoothness={3}
          position={[0, 0.8, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial {...COPPER} />
        </RoundedBox>
        <mesh position={[0, 0.84, 3.812]}>
          <planeGeometry args={[4.2, 0.62]} />
          <meshStandardMaterial
            map={engraved("Genesis", 4.2, 0.62, "#1a120d", "#f0b46a")}
            roughness={0.35}
            metalness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.355, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[5.45, 5.62, 4, 1, Math.PI / 4]} />
          <meshBasicMaterial color={[2.6, 1.3, 0.45]} />
        </mesh>
        <group userData={NO_MERGE}>
          {Array.from({ length: 6 }, (_, i) => {
            const ready = nodes?.[i]?.ready;
            return (
              <mesh key={i} position={[(i - 2.5) * 0.95, 0.42, 4.25]}>
                <boxGeometry args={[0.6, 0.16, 0.26]} />
                <meshStandardMaterial
                  color="#0b0c0c"
                  emissive={ready === false ? DOWN : READY}
                  emissiveIntensity={ready === undefined ? 0 : 2.6}
                />
              </mesh>
            );
          })}
        </group>
        {[-1, 1].flatMap((a) =>
          [-1, 1].map((b) => (
            <mesh key={`${a}${b}`} geometry={g.screw} position={[a * 4.3, 0.34, b * 4.3]} castShadow>
              <meshStandardMaterial {...TIN} />
            </mesh>
          )),
        )}
        <RoundedBox
          args={[6.4, 0.3, 6]}
          radius={0.1}
          smoothness={2}
          position={[0, 2.12, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial {...ALU} />
        </RoundedBox>
      </group>
      <mesh geometry={g.pipes} castShadow receiveShadow>
        <meshStandardMaterial {...COPPER} />
      </mesh>
      <mesh geometry={g.fins} castShadow receiveShadow>
        <meshStandardMaterial {...ALU} />
      </mesh>
      <pointLight position={[0, 3.2, -26.4]} intensity={22} distance={13} decay={1.6} color="#ffb060" />
    </>
  );
}

/** The fan over the processor, and the light that it chops. */
export function Fan() {
  const load = cpuShare(useServer().status);
  const turn = useRef(0),
    blades = useRef<THREE.Group>(null),
    light = useRef<THREE.SpotLight>(null);
  const t = useMemo(() => new THREE.Object3D(), []);
  const g = useMemo(() => {
    const R = 5.6;
    const b = Array.from({ length: 9 }, (_, k) =>
      surface(10, 8, (i, j) => {
        const u = i / 10,
          v = j / 8,
          r = 1.5 + u * (R - 1.75),
          a = (k / 9) * Math.PI * 2 + v * 0.56 + u * 0.3;
        return [
          Math.cos(a) * r,
          0.75 - v * 1.35 * (1 - u * 0.3) + Math.sin(v * Math.PI) * 0.14,
          Math.sin(a) * r,
        ];
      }),
    );
    const ring = lathe(
      [
        [R, 0.9],
        [R + 0.5, 0.9],
        [R + 0.5, -0.9],
        [R, -0.9],
        [R, 0.9],
      ],
      72,
    );
    const struts = Array.from({ length: 4 }, (_, k) =>
      new THREE.BoxGeometry(R, 0.16, 0.4).translate(R / 2, 0.85, 0).rotateY((k / 4) * Math.PI * 2 + 0.4),
    );
    return {
      blades: mergeGeometries(b)!,
      hub: lathe(
        [
          [0, -0.72],
          [1.35, -0.72],
          [1.55, -0.55],
          [1.55, 0.7],
          [0, 0.7],
        ]
          .map(([r, y]) => [r, -y])
          .reverse() as [number, number][],
        48,
      ),
      ring,
      struts: mergeGeometries(struts)!,
    };
  }, []);
  const cookie = useMemo(() => {
    const [c, q] = sheet(512);
    q.fillStyle = "#000";
    q.fillRect(0, 0, 512, 512);
    q.translate(256, 256);
    q.filter = "blur(4px)";
    q.fillStyle = "#fff";
    for (let k = 0; k < 9; k++) {
      q.beginPath();
      q.arc(0, 0, 236, (k / 9) * 6.283, (k / 9) * 6.283 + 0.42);
      q.arc(0, 0, 66, (k / 9) * 6.283 + 0.3, (k / 9) * 6.283, true);
      q.fill();
    }
    return texture(c, true);
  }, []);
  useFrame((_, dt) => {
    turn.current += Math.min(dt, 0.05) * (0.5 + load * 7);
    const a = turn.current;
    blades.current!.rotation.y = a;
    light.current!.shadow.camera.up.set(Math.cos(a), 0, -Math.sin(a));
  });
  return (
    <group position={[-1, H - 1, -30]}>
      <mesh geometry={g.ring} castShadow>
        <meshStandardMaterial color="#1a1c1d" roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.struts}>
        <meshStandardMaterial color="#1a1c1d" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.96, 0]} rotation-x={Math.PI / 2}>
        <circleGeometry args={[5.6, 48]} />
        <meshBasicMaterial color="#5d7489" />
      </mesh>
      <group ref={blades}>
        <mesh geometry={g.blades}>
          <meshStandardMaterial color="#25292b" roughness={0.38} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={g.hub}>
          <meshStandardMaterial color="#1f2224" roughness={0.42} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <primitive object={t} position={[0, -12, 0.01]} />
      <spotLight
        ref={light}
        position={[0, 4, 0]}
        target={t}
        map={cookie}
        angle={0.72}
        penumbra={0.4}
        intensity={620}
        distance={26}
        decay={1.6}
        color="#a9c6e4"
      />
    </group>
  );
}
