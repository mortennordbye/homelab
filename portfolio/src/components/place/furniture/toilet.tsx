"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { Dict } from "@/lib/i18n";
import { Interactive } from "../interaction";
import { useRoomLang } from "../lang";
import { Door } from "../openable";
import { MERGE_STATIC, NO_MERGE } from "../StaticMerge";
import { loft, once, type V3 } from "./geo";
import { CHROME, DARK, PORCELAIN, SATIN, disc } from "./sanitary";
import { Tiled } from "./tiles";

const text: Dict<{ flushPlate: string; flush: string; toiletLid: string }> = {
  en: { flushPlate: "the flush plate", flush: "flush", toiletLid: "the toilet lid" },
  no: { flushPlate: "spyleknappen", flush: "skylle ned", toiletLid: "toalettlokket" },
};

/** The china's top, the seat and lid over it, and the resting water. */
const RIM = 0.5;
const HINGE_Y = 0.55;
const WATER = 0.395;

const SEGMENTS = 48;

/** A horizontal egg: square at the wall end, round at the front. `half` is
 *  half its width, `back` and `front` its ends along z, `mid` where it is
 *  widest. */
function egg(y: number, half: number, back: number, front: number, mid = 0.23, square = 3.4): V3[] {
  return Array.from({ length: SEGMENTS }, (_, k) => {
    const a = (k / SEGMENTS) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const n = 2 / (s < 0 ? square : 2.15);
    const x = half * Math.sign(c) * Math.pow(Math.abs(c), n);
    const z = mid + (s < 0 ? mid - back : front - mid) * Math.sign(s) * Math.pow(Math.abs(s), n);
    return [x, y, z];
  });
}

/** Bowl and pan in one skin: up the inside, over the rim, down the outside. */
const panGeometry = () =>
  loft([
    egg(0.298, 0.001, 0.229, 0.231),
    egg(0.3, 0.034, 0.19, 0.275),
    egg(0.315, 0.056, 0.165, 0.305),
    egg(0.35, 0.082, 0.138, 0.342),
    egg(0.395, 0.103, 0.118, 0.374),
    egg(0.435, 0.12, 0.103, 0.401),
    egg(0.462, 0.131, 0.094, 0.417),
    egg(0.47, 0.134, 0.091, 0.421),
    // the rim's lip, over a flushing channel
    egg(0.473, 0.128, 0.096, 0.413),
    egg(0.482, 0.126, 0.098, 0.411),
    egg(0.494, 0.127, 0.097, 0.412),
    egg(0.4985, 0.131, 0.092, 0.417),
    egg(RIM, 0.137, 0.085, 0.424),
    egg(RIM, 0.164, 0.012, 0.459),
    egg(0.498, 0.17, 0.007, 0.466),
    egg(0.492, 0.1735, 0.004, 0.4705),
    egg(0.48, 0.175, 0.003, 0.4725),
    egg(0.455, 0.1745, 0.003, 0.472),
    egg(0.42, 0.169, 0.003, 0.462),
    egg(0.385, 0.158, 0.003, 0.441),
    egg(0.35, 0.144, 0.003, 0.408),
    egg(0.315, 0.13, 0.003, 0.362),
    egg(0.285, 0.119, 0.003, 0.308, 0.17),
    egg(0.265, 0.111, 0.003, 0.26, 0.14),
    egg(0.252, 0.1, 0.003, 0.225, 0.12),
    egg(0.248, 0.085, 0.003, 0.2, 0.1),
    egg(0.247, 0.001, 0.099, 0.101, 0.1),
  ]);

const outer = (y: number, inset: number) => egg(y, 0.178 - inset, 0.052 + inset, 0.474 - inset, 0.23, 4.6);
const hole = (y: number, grow: number) => egg(y, 0.107 + grow, 0.112 - grow, 0.4 + grow, 0.235, 2.6);

const seatGeometry = () =>
  loft([
    hole(0.51, 0.001),
    hole(0.518, 0),
    hole(0.526, 0.003),
    hole(0.53, 0.012),
    outer(0.531, 0.02),
    outer(0.5295, 0.006),
    outer(0.5255, 0.0015),
    outer(0.519, 0.001),
    outer(0.5105, 0.004),
    outer(0.508, 0.01),
    hole(0.508, 0.01),
    hole(0.51, 0.001),
  ]);

/** The lid, a shallow dome over a hollow underside. */
function lidGeometry() {
  const scaled = (y: number, s: number): V3[] =>
    outer(y, 0).map(([x, , z]) => [x * s, y, 0.24 + (z - 0.24) * s]);
  return loft([
    scaled(0.5605, 0.001),
    scaled(0.56, 0.35),
    scaled(0.5585, 0.65),
    scaled(0.556, 0.86),
    scaled(0.5535, 0.95),
    scaled(0.55, 0.985),
    scaled(0.5455, 1),
    scaled(0.5385, 1.001),
    scaled(0.535, 0.993),
    scaled(0.5345, 0.965),
    scaled(0.5365, 0.945),
    scaled(0.543, 0.92),
    scaled(0.545, 0.86),
    scaled(0.5455, 0.001),
  ]);
}

/**
 * The wall-hung WC and the duct it hangs on, as one piece: in the real bathroom
 * the cistern is buried in the boxing and the only thing on the wall is the
 * flush plate, so a separate exposed cistern would be modelling a different
 * toilet.
 *
 * Origin at the front face of the duct, on the floor, with local +z pointing
 * into the room.
 */
export function Toilet({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const txt = text[useRoomLang()];
  const DUCT_W = 0.55;
  const DUCT_D = 0.2;
  /** Boxing height, 4mm short of the ceiling so the two never share a plane. */
  const DUCT_H = 2.496;
  /** Above a raised lid, which reaches 0.99. */
  const PLATE_Y = 1.09;

  const porcelain = <meshStandardMaterial {...PORCELAIN} />;
  const satin = <meshStandardMaterial {...SATIN} />;
  const chrome = <meshStandardMaterial {...CHROME} />;
  const dark = <meshStandardMaterial {...DARK} />;

  /* The flush, as a single 0..1 phase. Held in a ref and advanced in the frame
     loop rather than kept in state: it runs for two seconds and touches two
     transforms, and re-rendering the bathroom sixty times to move a disc is
     the one cost this could add to a room that already draws continuously. */
  const phase = useRef(1);
  const water = useRef<THREE.Mesh>(null);
  const swirl = useRef<THREE.Mesh>(null);

  useFrame((_, dt) => {
    if (phase.current >= 1) return;
    const t = Math.min(phase.current + Math.min(dt, 0.05) / 2.4, 1);
    phase.current = t;
    /* Down fast and back up slow: a cistern empties in about a second and
       takes the next two to refill, and a level that returns as quickly as it
       left reads as a bounce. */
    const drop = t < 0.22 ? t / 0.22 : 1 - (t - 0.22) / 0.78;
    if (water.current) water.current.position.y = WATER - drop * 0.075;
    if (swirl.current) {
      swirl.current.visible = t < 1;
      swirl.current.rotation.z -= dt * 9 * drop;
      const m = swirl.current.material as THREE.MeshBasicMaterial;
      m.opacity = 0.3 * drop;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* the boxing, tiled like the wall it continues */}
      <mesh position={[0, DUCT_H / 2, -DUCT_D / 2]} receiveShadow>
        <boxGeometry args={[DUCT_W, DUCT_H, DUCT_D]} />
        <meshStandardMaterial color="#c1b3a4" roughness={0.42} metalness={0} />
      </mesh>
      <Tiled kind="beigeWall" size={[DUCT_W, DUCT_H]} position={[0, DUCT_H / 2, 0.002]} />

      {/* The flush plate: a bevelled frame, a dark well, and a long and a
          short button standing in it. */}
      <Interactive
        label={txt.flushPlate}
        verb={txt.flush}
        onActivate={() => {
          phase.current = 0;
        }}
      >
        <group position={[0, PLATE_Y, 0]} userData={MERGE_STATIC}>
          <RoundedBox position={[0, 0, 0.007]} args={[0.236, 0.156, 0.013]} radius={0.005} smoothness={3}>
            {satin}
          </RoundedBox>
          <RoundedBox position={[0, 0, 0.0125]} args={[0.202, 0.122, 0.005]} radius={0.002} smoothness={1}>
            {chrome}
          </RoundedBox>
          <mesh position={[0, 0, 0.0131]}>
            <boxGeometry args={[0.196, 0.116, 0.005]} />
            {dark}
          </mesh>
          {([[-0.0315, 0.129], [0.0655, 0.059]] as const).map(([x, w]) => (
            <RoundedBox key={x} position={[x, 0, 0.0155]} args={[w, 0.112, 0.01]} radius={0.004} smoothness={3}>
              {satin}
            </RoundedBox>
          ))}
        </group>
      </Interactive>

      <mesh geometry={once("wc:pan", panGeometry)} castShadow receiveShadow>
        {porcelain}
      </mesh>
      {/* covers over the bolts that hold it to the wall */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={disc(0.011, 0.004, "x", 16)} position={[s * 0.1335, 0.335, 0.07]} rotation={[0, s < 0 ? Math.PI : 0, 0]}>
          {chrome}
        </mesh>
      ))}

      <group position={[0, 0, 0.246]} scale={[1, 1, 1.26]}>
        <mesh ref={water} position={[0, WATER, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={NO_MERGE}>
          <circleGeometry args={[0.107, 32]} />
          <meshStandardMaterial
            color="#7f8f96"
            roughness={0.05}
            metalness={0.2}
            transparent
            opacity={0.7}
            envMapIntensity={1.8}
          />
        </mesh>
        {/* Only while it is flushing: the pull of the water going round. */}
        <mesh
          ref={swirl}
          visible={false}
          position={[0, WATER + 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.04, 0.098, 22, 1, 0, Math.PI * 1.35]} />
          <meshBasicMaterial color="#dceaf0" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* the seat, on four buffers' height over the rim */}
      <mesh geometry={once("wc:seat", seatGeometry)} castShadow receiveShadow>
        {satin}
      </mesh>
      {/* the soft-close hinge: a barrel between two chrome posts */}
      {[-0.075, 0.075].map((x) => (
        <mesh key={x} geometry={disc(0.013, 0.014, "y")} position={[x, 0.4995, 0.032]}>
          {chrome}
        </mesh>
      ))}
      <RoundedBox position={[0, 0.524, 0.034]} args={[0.215, 0.022, 0.03]} radius={0.009} smoothness={3} castShadow={false}>
        {satin}
      </RoundedBox>

      {/* The lid stops a few degrees past upright: far enough to stay there,
          not so far that its top edge swings back inside the boxing. */}
      <Door label={txt.toiletLid} pivot={[0, HINGE_Y, 0.03]} axis="x" angle={-1.62}>
        <mesh geometry={once("wc:lid", lidGeometry)} castShadow receiveShadow>
          {satin}
        </mesh>
      </Door>
    </group>
  );
}
