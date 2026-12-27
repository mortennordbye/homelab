"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sheet, texture } from "@/components/materials/paint";
import type { V3 } from "../furniture/geo";
import { useServer } from "./facts";

const MONO = "ui-monospace, Menlo, monospace";
function plate(kicker: string, title: string, sub: string) {
  const [c, g] = sheet(1024, 340);
  g.clearRect(0, 0, 1024, 340);
  g.fillStyle = "rgba(6,10,8,0.72)";
  g.fillRect(0, 0, 1024, 340);
  g.fillStyle = "#ffb45c";
  g.fillRect(0, 0, 8, 340);
  g.font = `500 38px ${MONO}`;
  g.fillText(kicker.toUpperCase().split("").join("\u200a"), 48, 74);
  const fit = (words: string, weight: number, size: number, y: number) => {
    do g.font = `${weight} ${size--}px ${MONO}`;
    while (g.measureText(words).width > 930);
    g.fillText(words, 47, y);
  };
  g.fillStyle = "#fff6e4";
  fit(title, 600, 92, 188);
  g.fillStyle = "#a9bcae";
  fit(sub, 400, 46, 276);
  const t = texture(c, true);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** A label on a thin line up from the part it names. It turns to the visitor. */
function Callout({
  foot,
  at,
  kicker,
  title,
  sub,
  width = 4,
}: {
  foot: V3;
  at: V3;
  kicker: string;
  title: string;
  sub: string;
  width?: number;
}) {
  const map = useMemo(() => plate(kicker, title, sub), [kicker, title, sub]);
  const board = useRef<THREE.Group>(null),
    ink = useRef<THREE.MeshBasicMaterial>(null),
    line = useRef<THREE.MeshBasicMaterial>(null);
  const h = (width * 340) / 1024;
  const stem = useMemo(() => {
    const a = new THREE.Vector3(...foot),
      b = new THREE.Vector3(at[0], at[1] - h / 2, at[2]),
      d = b.clone().sub(a);
    return {
      mid: a.clone().lerp(b, 0.5),
      len: d.length(),
      turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
  }, [foot, at, h]);
  useFrame(({ camera }) => {
    const b = board.current!;
    b.rotation.y = Math.atan2(camera.position.x - at[0], camera.position.z - at[2]);
    const d = Math.hypot(camera.position.x - at[0], camera.position.z - at[2]);
    const o = THREE.MathUtils.smoothstep(d, 1.6, 3.2) * (1 - THREE.MathUtils.smoothstep(d, 27, 34));
    ink.current!.opacity = o;
    line.current!.opacity = o * 0.8;
    b.visible = o > 0.01;
  });
  return (
    <>
      <mesh position={stem.mid} quaternion={stem.turn}>
        <cylinderGeometry args={[0.014, 0.014, stem.len, 6]} />
        <meshBasicMaterial ref={line} color={[1.9, 1.05, 0.42]} transparent />
      </mesh>
      <mesh position={foot}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial color={[2.6, 1.4, 0.55]} />
      </mesh>
      <group ref={board} position={at}>
        <mesh>
          <planeGeometry args={[width, h]} />
          <meshBasicMaterial
            ref={ink}
            map={map}
            color={[1.35, 1.35, 1.35]}
            transparent
            depthWrite={false}
            fog={false}
          />
        </mesh>
      </group>
    </>
  );
}

/** The parts by their real names. */
export function Callouts() {
  const { t, spec } = useServer();
  return (
    <>
      <Callout
        foot={CPU.foot}
        at={CPU.at}
        kicker={t.processor}
        title={spec.model}
        sub={`${spec.cores}, ${spec.clock}`}
        width={4.6}
      />
      <Callout
        foot={RAM.foot}
        at={RAM.at}
        kicker={t.memory}
        title={spec.ram}
        sub={t.labelMemory}
        width={3.6}
      />
      <Callout
        foot={DISK.foot}
        at={DISK.at}
        kicker={t.storage}
        title={spec.disk}
        sub={t.labelStorage}
        width={4.2}
      />
      <Callout
        foot={PORT.foot}
        at={PORT.at}
        kicker={t.network}
        title={t.wayIn}
        sub={t.labelNetwork}
        width={4.2}
      />
    </>
  );
}
// Constant arrays, so that a label is drawn once.
type Spot = { foot: V3; at: V3 };
const CPU: Spot = { foot: [-1.6, 2.3, -30.2], at: [-3.4, 5.3, -29.6] };
const RAM: Spot = { foot: [-4.1, 6.1, -14.5], at: [-2.4, 7.3, -14.5] };
const DISK: Spot = { foot: [-12, 1.5, -40.6], at: [-11.4, 4.6, -40] };
const PORT: Spot = { foot: [-19, 4.75, -30], at: [-17.6, 6.6, -30] };
