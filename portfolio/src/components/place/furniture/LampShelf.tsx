"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { cloth } from "@/components/materials/cloth";
import { lightWood } from "@/components/materials/paint";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { MyStuff } from "../Contents";
import { GlowMaterial } from "../light/Rig";
import { MERGE_STATIC, NO_MERGE } from "../StaticMerge";
import { lathe, noise, once, surface, sweep, type V3 } from "./geo";
import { fern } from "./plants";

/** The lamp that is also a shelf: four oak posts, a linen shade in the top and
 *  boards under it. Origin on the floor, front at +z. */

const S = 0.26;
const H = 1.6;
const POST = 0.024;
const BOARD = 0.012;
const SHADE = { from: 1.18, to: H - 0.03 };
/** The tops of the boards under the shade. */
const SHELVES = [0.035, 0.46, 0.85];
const OAK = "#e2dccf";
/** Where the bulb is. The room's main light stands here too. */
export const LAMP_SHELF_BULB = 1.38;

const half = S / 2 - POST / 2;
const CORNERS = [
  [-half, -half],
  [half, -half],
  [-half, half],
  [half, half],
] as const;

/** Linen with a lamp behind it: brightest round the bulb, dim at the rails. */
function shadeGlow() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 192;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 92, 12, 64, 96, 128);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#dcdcdc");
  g.addColorStop(1, "#8c8c8c");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 192);
  for (let i = 0; i < 300; i++) {
    const [r, s] = [Math.abs(Math.sin(i * 91.7)), Math.abs(Math.sin(i * 47.3))];
    x.fillStyle = `rgba(${i % 2 ? "0,0,0" : "255,255,255"},${0.03 + r * 0.06})`;
    if (i % 3) x.fillRect(0, s * 192, 128, 1);
    else x.fillRect(s * 128, 0, 1, 192);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function LampShelf() {
  const glow = useMemo(() => shadeGlow(), []);
  const post = lightWood("oakVeneer", [0.2, 1], false, 0.6);
  // The posts stand in front of the shade, and pick up its light.
  const upright = <GlowMaterial channel="lantern" strength={0.13} {...post} emissiveMap={post.map} color={OAK} metalness={0} />;
  const board = <meshStandardMaterial {...lightWood("oakVeneer", [1, 1], true, 0.6)} color={OAK} metalness={0} />;
  const tall = SHADE.to - SHADE.from;

  return (
    <>
      {/* Nothing here casts. The room's main light is inside the shade, and a
          post in front of it would stripe the walls. */}
      <group userData={MERGE_STATIC}>
        {CORNERS.map(([x, z]) => (
          <RoundedBox key={`${x}${z}`} position={[x, H / 2, z]} args={[POST, H, POST]} radius={0.002} smoothness={1} receiveShadow userData={NO_MERGE}>
            {upright}
          </RoundedBox>
        ))}
        {[-half, half].flatMap((at) => [
          <RoundedBox key={`x${at}`} position={[0, H - 0.015, at]} args={[S - POST * 2, 0.03, POST]} radius={0.002} smoothness={1}>
            {board}
          </RoundedBox>,
          <RoundedBox key={`z${at}`} position={[at, H - 0.015, 0]} rotation={[0, Math.PI / 2, 0]} args={[S - POST * 2, 0.03, POST]} radius={0.002} smoothness={1}>
            {board}
          </RoundedBox>,
        ])}
        {[...SHELVES, SHADE.from].map((y) => (
          <RoundedBox key={y} position={[0, y - BOARD / 2, 0]} args={[S - 0.004, BOARD, S - 0.004]} radius={0.002} smoothness={1} receiveShadow>
            {board}
          </RoundedBox>
        ))}
      </group>

      {([0, Math.PI / 2, Math.PI, -Math.PI / 2] as const).map((ry) => (
        <mesh key={ry} position={[Math.sin(ry) * (half + 0.0105), SHADE.from + tall / 2, Math.cos(ry) * (half + 0.0105)]} rotation={[0, ry, 0]}>
          <planeGeometry args={[S - POST * 2 + 0.002, tall]} />
          {/* Nearly black: a light base under this lamp would clip to white. */}
          <GlowMaterial channel="lantern" strength={2.5} paper color="#2a1405" roughness={0.92} side={THREE.DoubleSide} emissiveMap={glow} />
        </mesh>
      ))}
      {/* the holes in the board under the shade */}
      {[[0, 0], [-0.062, -0.05], [0.062, -0.05], [-0.062, 0.05], [0.062, 0.05]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, SHADE.from - BOARD - 0.0008, z]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.019, 20]} />
          <GlowMaterial channel="lantern" strength={1.7} paper color="#2a1405" />
        </mesh>
      ))}
    </>
  );
}

/** A ribbed stoneware pot, with soil to just under its rim. */
export function RibbedPot({ r, h, colour }: { r: number; h: number; colour: string }) {
  return (
    <>
      <mesh
        geometry={once(`pot-${r}-${h}`, () => {
          const ribs: [number, number][] = Array.from({ length: 49 }, (_, i) => {
            const t = i / 48;
            return [r * (0.97 - t * t * 0.16) + 0.0016 * Math.sin(t * Math.PI * 18), h * (1 - t)];
          });
          return lathe([[r * 0.86, h * 0.86], [r * 0.9, h], ...ribs, [0, 0]], 36);
        })}
        receiveShadow
      >
        <meshStandardMaterial color={colour} roughness={0.62} metalness={0} />
      </mesh>
      <mesh position={[0, h * 0.87, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r * 0.88, 24]} />
        <meshStandardMaterial color="#2c2118" roughness={1} />
      </mesh>
    </>
  );
}

/** Four small photo-booth prints on a mount, with nobody recognisable in them. */
function boothPrints() {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#f3eee8";
  x.fillRect(0, 0, 192, 256);
  [[40, 34], [102, 34], [40, 112], [102, 112]].forEach(([a, b], i) => {
    x.fillStyle = ["#7c4a48", "#8a5a52", "#6c3f44", "#84524a"][i];
    x.fillRect(a, b, 54, 70);
    for (const [dx, tone] of [[18, "#d8a98c"], [36, "#c9967a"]] as const) {
      x.fillStyle = "#2b1d18";
      x.beginPath();
      x.arc(a + dx, b + 36, 13, 0, 7);
      x.fill();
      x.fillStyle = tone;
      x.beginPath();
      x.arc(a + dx, b + 39, 9, 0, 7);
      x.fill();
    }
  });
  x.fillStyle = "#a52f3c";
  x.fillRect(40, 188, 116, 26);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** What stands on the boards. Not part of the lamp's switch. */
export function LampShelfThings() {
  const prints = useMemo(() => boothPrints(), []);
  const chrome = <meshStandardMaterial color="#c9c6c2" roughness={0.16} metalness={0.95} />;
  const [foot, low, high] = SHELVES;
  return (
    <MyStuff>
      <group userData={MERGE_STATIC}>
        <group position={[0.012, high, -0.015]}>
          <RibbedPot r={0.062} h={0.115} colour="#d5cdbd" />
          <mesh geometry={fern()} position={[0, 0.1, 0]}>
            <meshStandardMaterial color="#5c8a42" roughness={0.75} metalness={0} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* the photo frame, leaning on a pale print behind it */}
        <group position={[-0.03, low, -0.065]} rotation={[-0.1, 0.12, 0]}>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[0.18, 0.3, 0.004]} />
            <meshStandardMaterial color="#d9d5cd" roughness={0.9} />
          </mesh>
        </group>
        <group position={[0.022, low + 0.001, 0.045]} rotation={[-0.16, -0.05, 0]}>
          <RoundedBox position={[0, 0.092, 0]} args={[0.138, 0.184, 0.014]} radius={0.002} smoothness={1}>
            <meshStandardMaterial {...lightWood("oakVeneer", [1, 1], false, 0.6)} color="#dcb98e" metalness={0} />
          </RoundedBox>
          <mesh position={[0, 0.092, 0.0075]}>
            <planeGeometry args={[0.114, 0.16]} />
            <meshStandardMaterial map={prints} roughness={0.5} metalness={0} />
          </mesh>
        </group>

        {/* the steel watering can */}
        <group position={[0.02, foot, 0.01]} rotation={[0, 0.5, 0]}>
          <mesh geometry={once("can", () => lathe([[0.022, 0.235], [0.026, 0.24], [0.028, 0.235], [0.036, 0.16], [0.058, 0.02], [0.058, 0], [0, 0]], 32))}>{chrome}</mesh>
          <mesh geometry={once("can-spout", () => sweep([[0.05, 0.03, 0], [0.085, 0.07, 0], [0.1, 0.14, 0], [0.112, 0.21, 0]] as V3[], (t) => 0.009 - t * 0.005, 10))}>{chrome}</mesh>
        </group>
      </group>
    </MyStuff>
  );
}

/** Seagrass, as rows of slanted stitches. */
function weave() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#8d6b41";
  x.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    for (let i = -1; i < 9; i++) {
      const v = Math.abs(Math.sin(row * 57.1 + ((i + 8) % 8) * 31.7));
      x.strokeStyle = `hsl(${34 + v * 5} ${40 + v * 10}% ${52 + v * 16}%)`;
      x.lineWidth = 9;
      x.beginPath();
      const s = row % 2 ? 1 : -1;
      x.moveTo(i * 16 + 8 - s * 7, row * 16 + 2);
      x.lineTo(i * 16 + 8 + s * 7, row * 16 + 14);
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 5);
  t.anisotropy = 8;
  return t;
}

/** The belly basket on the floor with a wool blanket thrown in it. */
export function BlanketBasket({ position }: { position: [number, number, number] }) {
  const map = useMemo(() => weave(), []);
  const grass = <meshStandardMaterial map={map} bumpMap={map} bumpScale={1.5} roughness={0.9} metalness={0} side={THREE.DoubleSide} />;
  return (
    <MyStuff>
      <group position={position} userData={MERGE_STATIC}>
        <mesh
          geometry={once("basket", () =>
            lathe([[0.146, 0.27], [0.15, 0.3], [0.155, 0.298], [0.158, 0.26], [0.168, 0.21], [0.19, 0.17], [0.196, 0.12], [0.186, 0.06], [0.155, 0.012], [0.13, 0], [0, 0]], 44),
          )}
          castShadow
          receiveShadow
        >
          {grass}
        </mesh>
        {[0.9, 0.9 + Math.PI].map((a) => (
          <mesh key={a} rotation={[0, a, 0]} geometry={once("basket-handle", () => sweep([[0.155, 0.27, -0.05], [0.172, 0.32, -0.035], [0.178, 0.338, 0], [0.172, 0.32, 0.035], [0.155, 0.27, 0.05]] as V3[], 0.008, 8))}>
            {grass}
          </mesh>
        ))}
        <mesh
          geometry={once("blanket", () =>
            surface(48, 20, (i, j) => {
              const a = ((i % 48) / 48) * Math.PI * 2;
              const t = j / 20;
              const [cx, cz] = [Math.cos(a), Math.sin(a)];
              const fold = noise(cx * 2.3 + t * 2, cz * 2.3, 5) * 0.045 + noise(cx * 5 + t * 4, cz * 5, 8) * 0.018;
              // Over the rim on one side, tucked in on the other.
              const over = Math.max(0, Math.cos(a - 2.2)) ** 2;
              const r = t * (0.142 + over * 0.045);
              return [cx * r, 0.36 - t * t * (0.09 + over * 0.05) + fold * (0.4 + t * 0.6), cz * r];
            }),
          )}
          receiveShadow
        >
          <meshStandardMaterial {...cloth("linen", [0.6, 0.6])} color="#4d5538" roughness={1} metalness={0} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </MyStuff>
  );
}
