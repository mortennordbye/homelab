"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { MyStuff } from "../Contents";
import { GlowMaterial } from "../light/Rig";
import { MERGE_STATIC, NO_MERGE } from "../StaticMerge";
import { lathe, once, sweep, type V3 } from "./geo";
import { RibbedPot } from "./LampShelf";
import { spider } from "./plants";

/** The things on top of the TV bench. All in the bench's own frame, with y = 0
 *  on its top. */

const glass = (key: string, r: number, h: number) =>
  once(key, () => lathe([[0, 0.008], [r * 0.86, 0.008], [r * 0.93, h - 0.002], [r, h], [r * 0.99, h * 0.5], [r * 0.9, 0.004], [r * 0.85, 0], [0, 0]], 32));

const Ball = ({ at, r, scale = [1, 1, 1], colour }: { at: V3; r: number; scale?: V3; colour: string }) => (
  <mesh position={at} scale={scale}>
    <sphereGeometry args={[r, 16, 12]} />
    <meshStandardMaterial color={colour} roughness={0.55} metalness={0} />
  </mesh>
);

/** Blooms of the brick orchid: where each one is and which way it turns. */
const BLOOMS: [V3, number][] = [
  [[-0.035, 0.155, 0.03], -0.3],
  [[0.02, 0.15, 0.04], 0.3],
  [[-0.002, 0.2, 0.025], 0],
  [[0.075, 0.215, 0.015], 0.5],
  [[0.105, 0.228, 0.0], 0.8],
];

function Orchid({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh geometry={once("orchid-pot", () => lathe([[0.03, 0.06], [0.036, 0.062], [0.042, 0.045], [0.04, 0.028], [0.028, 0.016], [0.034, 0.012], [0.034, 0], [0, 0]], 24))}>
        <meshStandardMaterial color="#b9693c" roughness={0.45} />
      </mesh>
      <mesh geometry={once("orchid-stem", () => sweep([[0, 0.055, 0], [-0.012, 0.13, 0.01], [0.0, 0.2, 0.012], [0.05, 0.225, 0.008], [0.12, 0.232, 0]] as V3[], 0.003, 6))}>
        <meshStandardMaterial color="#2f4a33" roughness={0.5} />
      </mesh>
      {[-1, -0.3, 0.5, 1.2].map((a, i) => (
        <mesh key={a} position={[Math.sin(a) * 0.026, 0.085 + i * 0.006, Math.cos(a) * 0.02]} rotation={[0.3, a, Math.sin(a) * -0.9]} scale={[0.35, 1, 0.12]}>
          <sphereGeometry args={[0.038, 10, 8]} />
          <meshStandardMaterial color="#1f4a38" roughness={0.45} />
        </mesh>
      ))}
      {BLOOMS.map(([at, turn], b) => (
        <group key={b} position={at} rotation={[-0.15, turn, 0]}>
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
            return (
              <mesh key={k} position={[Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0]} rotation={[0, 0, a]} scale={[1, 0.62, 0.22]}>
                <sphereGeometry args={[0.014, 10, 8]} />
                <meshStandardMaterial color="#f0b9a8" roughness={0.45} />
              </mesh>
            );
          })}
          <Ball at={[0, 0, 0.006]} r={0.006} colour="#b3264a" />
        </group>
      ))}
    </group>
  );
}

/** The room climate display: 25.1 degrees, 47 percent. */
function climateFace() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#3c423e";
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = "#0c0f0d";
  x.textAlign = "right";
  x.font = "600 44px ui-monospace, monospace";
  x.fillText("25.1", 118, 54);
  x.fillText("47", 104, 108);
  x.font = "600 20px ui-monospace, monospace";
  x.fillText("%", 120, 108);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function BenchTopThings() {
  const face = useMemo(() => climateFace(), []);
  return (
    <MyStuff>
      <group userData={MERGE_STATIC}>
        <Orchid position={[-0.79, 0, 0.0]} />
        {/* The clear bowl with candle wax in it. Glass is drawn by itself. */}
        <mesh position={[-0.7, 0, 0.11]} geometry={once("bowl", () => lathe([[0.056, 0.004], [0.06, 0.068], [0.064, 0.07], [0.063, 0.03], [0.058, 0], [0, 0]], 36))} userData={NO_MERGE}>
          <meshStandardMaterial color="#d8dcd6" roughness={0.08} metalness={0.1} transparent opacity={0.3} depthWrite={false} />
        </mesh>
        <mesh position={[-0.7, 0.016, 0.11]}>
          <cylinderGeometry args={[0.054, 0.053, 0.03, 32]} />
          <meshStandardMaterial color="#e6e0d2" roughness={0.6} />
        </mesh>
        <mesh position={[-0.57, 0, 0.13]} geometry={glass("glass-w", 0.04, 0.078)}>
          <meshStandardMaterial color="#e8e2d8" roughness={0.22} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[-0.505, 0, 0.035]} geometry={glass("glass-r", 0.046, 0.088)}>
          <meshStandardMaterial color="#7c2a18" roughness={0.18} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[-0.468, 0, 0.12]} geometry={glass("glass-m", 0.039, 0.084)}>
          <meshStandardMaterial color="#c9a684" roughness={0.2} side={THREE.DoubleSide} />
        </mesh>
        <group position={[0.6, 0, 0.07]}>
          <mesh geometry={once("goose", () => lathe([[0, 0.104], [0.013, 0.1], [0.0165, 0.09], [0.0155, 0.078], [0.0145, 0.066], [0.02, 0.045], [0.023, 0.022], [0.02, 0.002], [0, 0]], 24))}>
            <meshStandardMaterial color="#dfd8ca" roughness={0.5} />
          </mesh>
          <Ball at={[0, 0.087, 0.018]} r={0.0075} scale={[1, 0.6, 1.6]} colour="#d9812c" />
          {[-1, 1].map((s) => (
            <Ball key={s} at={[s * 0.0105, 0.094, 0.0125]} r={0.0018} colour="#0d0d0d" />
          ))}
        </group>
        <group position={[0.815, 0, 0.0]}>
          <RibbedPot r={0.063} h={0.115} colour="#b9ac97" />
          <mesh geometry={spider(true)} position={[0, 0.095, 0]}>
            <meshStandardMaterial color="#cfd6a4" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={spider(false)} position={[0, 0.095, 0]}>
            <meshStandardMaterial color="#6f9a48" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <group position={[0.785, 0.033, 0.135]} rotation={[-0.12, -0.08, 0]}>
          <RoundedBox args={[0.084, 0.066, 0.02]} radius={0.008} smoothness={3}>
            <meshStandardMaterial color="#e9e7e2" roughness={0.5} />
          </RoundedBox>
          <mesh position={[-0.011, 0, 0.0103]}>
            <planeGeometry args={[0.052, 0.056]} />
            <meshStandardMaterial map={face} roughness={0.25} />
          </mesh>
          {[-0.019, 0, 0.019].map((y) => (
            <RoundedBox key={y} position={[0.029, y, 0.0095]} args={[0.017, 0.0165, 0.003]} radius={0.001} smoothness={1}>
              <meshStandardMaterial color="#dbd9d3" roughness={0.55} />
            </RoundedBox>
          ))}
        </group>
      </group>
    </MyStuff>
  );
}

/** The opal lamp: a wide glass dome on a glass foot, both lit from inside. */
export function OpalLamp() {
  return (
    <>
      <mesh geometry={once("opal-foot", () => lathe([[0.054, 0.14], [0.055, 0.1], [0.058, 0.02], [0.058, 0], [0, 0]], 32))}>
        <GlowMaterial channel="lantern" strength={0.4} paper={2.9} color="#5a3c24" roughness={0.3} />
      </mesh>
      <mesh
        geometry={once("opal-dome", () =>
          lathe([[0, 0.262], [0.03, 0.264], [0.075, 0.262], [0.108, 0.248], [0.124, 0.222], [0.126, 0.194], [0.116, 0.162], [0.092, 0.142], [0.055, 0.135], [0, 0.135]], 40),
        )}
      >
        <GlowMaterial channel="lantern" strength={0.95} paper={2.9} color="#3a2410" roughness={0.3} />
      </mesh>
    </>
  );
}
