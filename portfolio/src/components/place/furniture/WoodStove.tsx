"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useDarkOak } from "@/components/materials/darkOak";
import { OAK } from "@/components/materials/oak";
import { PAINT } from "@/components/materials/paint";
import type { Surface } from "@/components/materials/surface";
import { RoundedBox } from "@/components/scene/RoundedBox";
import type { Dict } from "@/lib/i18n";
import { Interactive } from "../interaction";
import { MERGE_STATIC } from "../StaticMerge";
import { useRoomLang } from "../lang";
import { Fire } from "./Fire";
import { BRIGHT, VOID, drawn, frame, plate, render, turned } from "./parts";

const text: Dict<{ stove: string; putOut: string; light: string }> = {
  en: { stove: "the wood stove", putOut: "put it out", light: "light it" },
  no: { stove: "vedovnen", putOut: "slukke den", light: "tenne opp" },
};

/** The stove's two pale materials. Both stay well under the real render's
 *  white, and under the bloom threshold with it: the lantern stands a metre
 *  away, and anything near white there blooms into the brightest thing in the
 *  flat. Lifted by what the render map takes off them. */
const RENDER = new THREE.Color("#a8a59d").multiplyScalar(1.4);
const CONCRETE = new THREE.Color("#565349").multiplyScalar(1.4);

/** Fine enough to break up the lamplight, not to read as rough stone. */
const GRAIN = new THREE.Vector2(0.28, 0.28);

const IRON = { color: "#17191b", roughness: 0.5, metalness: 0.3, envMapIntensity: 1.6 } as const;

const BREAST_W = 0.86;
const BREAST_D = 0.28;
/** Firebox centre, out from the wall. */
const BODY_Z = BREAST_D + 0.22;
const BOX_W = 0.52;
const BOX_D = 0.44;
const BOX_Y = 0.34;
const BOX_H = 0.6;
/** Door height, and its middle above the middle of the box. */
const DOOR_H = 0.5;
const DOOR_Y = 0.015;
const STILE = 0.03;
/** The floor of the fire, from the middle of the box. */
const BED = -0.215;

/** Fire bricks, sooted: pale at the edges of the fire and black up the wall. */
const bricks = () =>
  drawn("fireBricks", 256, 256, (g, rnd) => {
    g.fillStyle = "#0b0908";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 3; i++) {
        const v = 46 + rnd() * 12;
        g.fillStyle = `rgb(${v},${v * 0.93},${v * 0.84})`;
        g.beginPath();
        g.roundRect(i * 102 + (j % 2) * 51 + 1.5, j * 64 + 1.5, 99, 61, 3);
        g.fill();
      }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${rnd() < 0.6 ? "0,0,0" : "120,108,92"},${rnd() * 0.3})`;
      g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    const soot = g.createLinearGradient(0, 0, 0, 256);
    soot.addColorStop(0, "rgba(5,4,4,0.85)");
    soot.addColorStop(0.6, "rgba(5,4,4,0.3)");
    soot.addColorStop(1, "rgba(5,4,4,0.05)");
    g.fillStyle = soot;
    g.fillRect(0, 0, 256, 256);
  });

/** The glazing's tint, sooted toward the edge of the pane. Alpha only. */
const pane = () =>
  drawn("stovePane", 128, 128, (g) => {
    const d = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const e = Math.min(x, y, 127 - x, 127 - y) / 64;
        d.data.set([255, 255, 255, 255 * (0.26 + 0.5 * Math.exp(-e * 7) + (y < 40 ? (40 - y) / 260 : 0))], (y * 128 + x) * 4);
      }
    g.putImageData(d, 0, 0);
  });

const HANDLE = turned([[0, 0], [0.005, 0], [0.0075, 0.003], [0.0062, 0.05], [0.0085, 0.105], [0.0085, 0.118], [0.006, 0.122]], 4);
const HINGE = turned([[0, 0], [0.006, 0], [0.0078, 0.0015], [0.0078, 0.0215], [0.0066, 0.022], [0.0066, 0.0235], [0.0078, 0.024], [0.0078, 0.0445], [0.006, 0.046]], 3);

/** Where the fire shows in the sooted glass itself: low, and fading out. */
const paneGlow = () =>
  drawn("stovePaneGlow", 64, 64, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 64, 64);
    const f = g.createRadialGradient(32, 46, 2, 32, 42, 38);
    f.addColorStop(0, "#fff");
    f.addColorStop(1, "#000");
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 64);
  });

/** One glazed face of the box, in its own frame: +z out of the face, origin at
 *  the middle of the box's height. The cast frame, its seal and the pane. */
function GlazedFace({ w, door, lit }: { w: number; door?: boolean; lit: boolean }) {
  const iron = <meshStandardMaterial {...IRON} />;
  const bright = <meshStandardMaterial {...BRIGHT} color="#8f9293" roughness={0.3} />;
  const dw = w - 0.05;
  return (
    <>
      <group userData={MERGE_STATIC}>
        {/* the box's own front, and the door frame shut on it */}
        <mesh geometry={frame(w, BOX_H, 0.008, 0.046, 0.024, 0.004)} position={[0, 0, -0.024]} castShadow>
          {iron}
        </mesh>
        <mesh geometry={frame(dw + 0.006, DOOR_H + 0.006, 0.01, 0.01, 0.0015, 0.0005)} position={[0, DOOR_Y, 0]}>
          <meshStandardMaterial {...VOID} />
        </mesh>
        <mesh geometry={frame(dw, DOOR_H, 0.01, STILE, 0.018, 0.0045)} position={[0, DOOR_Y, 0.001]}>
          {iron}
        </mesh>
        {/* a raised bead round the pane, as a casting has */}
        <mesh geometry={frame(dw - STILE * 2 + 0.014, DOOR_H - STILE * 2 + 0.014, 0.005, 0.011, 0.005, 0.0022)} position={[0, DOOR_Y, 0.017]}>
          {iron}
        </mesh>
        {door && (
          <>
            {[-1, 1].map((s) => (
              <group key={s} position={[dw / 2 + 0.004, DOOR_Y + s * 0.165 - 0.023, 0.014]}>
                <mesh geometry={HINGE}>{iron}</mesh>
                <mesh position={[-0.014, 0.023, -0.001]}>
                  <boxGeometry args={[0.026, 0.03, 0.012]} />
                  {iron}
                </mesh>
              </group>
            ))}
            {/* the latch: a boss on the stile and a turned lever hanging off it */}
            <group position={[-dw / 2 + STILE / 2, DOOR_Y + 0.03, 0.018]}>
              <mesh geometry={turned([[0.0125, 0], [0.0118, 0.004], [0.007, 0.006], [0.007, 0.02]], 4)} rotation={[Math.PI / 2, 0, 0]}>
                {iron}
              </mesh>
              <mesh geometry={HANDLE} position={[0, 0.012, 0.0195]} rotation={[0, 0, Math.PI]}>
                {bright}
              </mesh>
            </group>
            {/* the lip that catches the ash, and the air slide under it */}
            <RoundedBox position={[0, -BOX_H / 2 + 0.054, 0.016]} args={[dw, 0.008, 0.042]} radius={0.003} smoothness={2}>
              {iron}
            </RoundedBox>
            <mesh position={[0, -BOX_H / 2 + 0.028, 0.001]}>
              <planeGeometry args={[0.17, 0.007]} />
              <meshStandardMaterial {...VOID} />
            </mesh>
            <mesh geometry={turned([[0.004, 0], [0.004, 0.008], [0.0085, 0.01], [0.0085, 0.017], [0.007, 0.019]], 4)} position={[-0.035, -BOX_H / 2 + 0.028, 0]} rotation={[Math.PI / 2, 0, 0]}>
              {bright}
            </mesh>
          </>
        )}
      </group>
      <mesh position={[0, DOOR_Y, 0.012]}>
        <planeGeometry args={[dw - STILE * 2 + 0.004, DOOR_H - STILE * 2 + 0.004]} />
        <meshStandardMaterial map={pane()} color="#0c0b0a" roughness={0.06} metalness={0} envMapIntensity={9} emissive="#ff5a14" emissiveMap={paneGlow()} emissiveIntensity={lit ? 0.32 : 0} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

/**
 * The wood stove, off a photograph of the real one: a black firebox on a
 * plastered pedestal, a cast concrete mass over it and a timber slab across
 * the top, standing against a chimney breast that runs to the ceiling.
 *
 * Origin at the wall face on the floor, local +z into the room. The breast is
 * shell rather than furniture, plastered to match the wall it stands on, but
 * it is built here because it is what the stove is dimensioned against, and
 * the two only read as one piece if they move together.
 *
 * Nothing here may grow toward the room: the stove and the dining table are
 * the two sides of the only route north through the flat, and 0.72 out from
 * the wall is what leaves that route walkable. The door's fittings stay under
 * the slab's edge.
 */
export function WoodStove({
  position,
  rotation = [0, 0, 0],
  ceiling,
  plaster,
  lit,
  onToggle,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  ceiling: number;
  plaster: Surface;
  lit: boolean;
  onToggle: () => void;
}) {
  const txt = text[useRoomLang()];
  const grain = useDarkOak([1.1, 1.1]);
  const tint = useMemo(() => new THREE.Color(OAK.carcass).multiplyScalar(2.2), []);
  const pedestal = useMemo(() => {
    const g = new THREE.LatheGeometry(
      ([[0.25, 0], [0.25, 0.004], [0.2225, 0.316], [0.2205, 0.322], [0.2155, 0.326], [0.19, 0.327]] as const).map(
        ([r, y]) => new THREE.Vector2(r, y),
      ),
      48,
    );
    // The lathe spaces v by point, which would stretch the render up the wall.
    for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setY(i, g.attributes.position.getY(i));
    return g;
  }, []);
  const iron = <meshStandardMaterial {...IRON} />;
  // The fire's lamp stands inside the box, so all in there is close to black.
  const brick = <meshStandardMaterial map={bricks()} color="#b0aaa4" roughness={0.95} metalness={0} />;
  /** The three cast courses of the mass, with an open joint between each. */
  const COURSE = 0.56 / 3;
  const MASS_Y = BOX_Y + BOX_H;

  return (
    <Interactive label={txt.stove} verb={lit ? txt.putOut : txt.light} onActivate={onToggle}>
      <group position={position} rotation={rotation}>
        <group userData={MERGE_STATIC}>
          {/* 20mm into the wall, like the kitchen run: coplanar faces flicker. */}
          <mesh position={[0, ceiling / 2, BREAST_D / 2 - 0.02]} receiveShadow>
            <boxGeometry args={[BREAST_W, ceiling, BREAST_D]} />
            <meshStandardMaterial
              {...plaster}
              map={null}
              color={PAINT.white}
              roughness={0.96}
              metalness={0}
              normalScale={[0.42, 0.42]}
            />
          </mesh>
          {/* the skirting returning around the breast, as it does in the flat */}
          <mesh position={[0, 0.05, BREAST_D / 2 - 0.014]}>
            <boxGeometry args={[BREAST_W + 0.022, 0.1, BREAST_D + 0.012]} />
            <meshStandardMaterial color={PAINT.trim} roughness={0.7} />
          </mesh>

          {/* the rendered pedestal, and the recessed collar the box sits on */}
          <mesh geometry={pedestal} position={[0, 0, BODY_Z - 0.01]} castShadow receiveShadow>
            <meshStandardMaterial {...render([3, 1.9])} normalScale={GRAIN} color={RENDER} roughness={0.93} metalness={0} />
          </mesh>
          <mesh position={[0, BOX_Y - 0.008, BODY_Z - 0.01]}>
            <cylinderGeometry args={[0.195, 0.195, 0.018, 32]} />
            <meshStandardMaterial {...VOID} />
          </mesh>
        </group>

        {/* The firebox: hollow, open behind its two glazed faces. The lamp of
            the fire stands in the middle of it (`STOVE.fire`), so the lining
            and the logs take its light. */}
        <group position={[0, BOX_Y + BOX_H / 2, BODY_Z]}>
          <group userData={MERGE_STATIC}>
            {([
              [0, BOX_H / 2 - 0.0155, 0, BOX_W - 0.002, 0.03, BOX_D - 0.002],
              [0, -BOX_H / 2 + 0.0305, 0, BOX_W - 0.002, 0.06, BOX_D - 0.002],
              [BOX_W / 2 - 0.012, 0, 0, 0.022, BOX_H - 0.002, BOX_D - 0.003],
              [0, 0, -BOX_D / 2 + 0.012, BOX_W - 0.003, BOX_H - 0.003, 0.022],
            ] as const).map(([x, y, z, w, h, d]) => (
              <RoundedBox key={`${x},${y}`} position={[x, y, z]} args={[w, h, d]} radius={0.004} smoothness={2} castShadow>
                {iron}
              </RoundedBox>
            ))}
            {/* the brick lining, and the baffle it leans under */}
            <mesh position={[-0.012, 0.01, -BOX_D / 2 + 0.034]}>
              <planeGeometry args={[BOX_W - 0.05, BOX_H - 0.1]} />
              {brick}
            </mesh>
            <mesh position={[BOX_W / 2 - 0.034, 0.01, 0.012]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[BOX_D - 0.05, BOX_H - 0.1]} />
              {brick}
            </mesh>
            <mesh position={[0, BOX_H / 2 - 0.075, 0]} rotation={[Math.PI / 2 - 0.16, 0, 0]}>
              <planeGeometry args={[BOX_W - 0.05, BOX_D - 0.05]} />
              {brick}
            </mesh>
            {/* the bar that keeps a log off the glass */}
            {([
              [0, BOX_D / 2 - 0.045, 0.42, 0],
              [-BOX_W / 2 + 0.045, 0, 0.34, Math.PI / 2],
            ] as const).map(([x, z, len, turn]) => (
              <mesh key={turn} position={[x, BED + 0.02, z]} rotation={[0, turn, 0]}>
                <boxGeometry args={[len, 0.03, 0.008]} />
                {iron}
              </mesh>
            ))}
          </group>

          <group position={[0, BED, 0]}>
            <Fire lit={lit} />
          </group>

          {/* Glazed on the front and on the return toward the table, which is
              where the set in the flat is glazed. */}
          <group position={[0, 0, BOX_D / 2]}>
            <GlazedFace w={BOX_W} door lit={lit} />
          </group>
          <group position={[-BOX_W / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <GlazedFace w={BOX_D} lit={lit} />
          </group>
        </group>

        <group userData={MERGE_STATIC}>
          {/* The concrete mass over the firebox: the part of the set that is
              actually heavy, and what the flue runs up inside. */}
          <mesh position={[0, MASS_Y + 0.28, BODY_Z - 0.01]}>
            <boxGeometry args={[0.584, 0.558, 0.484]} />
            <meshStandardMaterial {...VOID} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <RoundedBox
              key={i}
              position={[0, MASS_Y + COURSE * (i + 0.5), BODY_Z - 0.01]}
              args={[0.6, COURSE - 0.005, 0.5]}
              radius={0.007}
              smoothness={3}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial {...render([1.7, 1.7])} normalScale={GRAIN} color={CONCRETE} roughness={0.92} metalness={0} />
            </RoundedBox>
          ))}
          {/* the slab across the top, laid on rather than built in */}
          <RoundedBox
            position={[0, MASS_Y + 0.5865, BODY_Z - 0.01]}
            args={[0.66, 0.05, 0.56]}
            radius={0.008}
            smoothness={3}
            castShadow
          >
            <meshStandardMaterial {...grain} color={tint} roughness={0.78} metalness={0} />
          </RoundedBox>
        </group>

        {/* The glass hearth plate. Flat on the floor and not a blocker: the
            route past the stove is measured off the body above it. 0.80 x 0.60
            keeps it out from under the table's leg in the corner. */}
        <mesh geometry={plate(0.8, 0.6, 0.012, 0.009, 0.003, true)} position={[0, 0.002, BODY_Z + 0.01]} receiveShadow>
          <meshStandardMaterial
            color="#0d0b09"
            roughness={0.12}
            metalness={0.2}
            envMapIntensity={1.8}
            transparent
            opacity={0.42}
          />
        </mesh>
      </group>
    </Interactive>
  );
}
