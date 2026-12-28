"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Door, Drawer, OpenBox } from "../openable";
import { Interactive } from "../interaction";
import { LiveMirror } from "../Mirror";
import { CUPBOARD, MERGE_STATIC } from "../StaticMerge";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { HAND_SOAP, SHOWER_SHELF } from "../stock/around";
import { MIRROR_CABINET, VANITY_LOW, VANITY_TOP } from "../stock/cupboards";
import { Stock } from "../stock/Stock";
import { lathe, loft, once, rrect, smooth, sweep, type V3 } from "./geo";
import { BLACK, CHROME, DARK, PORCELAIN, SATIN, bar, bend, disc } from "./sanitary";
import { Water } from "./shared";
import { Tiled } from "./tiles";

export { Toilet } from "./toilet";
export { WashingMachine } from "./washer";
export { BathMat, Towels } from "./terry";

/** The bathroom: the vanity, the mirror cabinet and the shower. The pieces with
 *  files of their own are passed on from here. */

const text: Dict<{
  drawer: string;
  basinTap: string;
  turnOff: string;
  runTap: string;
  turnOn: string;
  mirrorCabinet: string;
  showerDoor: string;
  shower: string;
}> = {
  en: {
    drawer: "the drawer",
    basinTap: "the basin tap",
    turnOff: "turn it off",
    runTap: "run the tap",
    turnOn: "turn it on",
    mirrorCabinet: "the mirror cabinet",
    showerDoor: "the shower door",
    shower: "the shower",
  },
  no: {
    drawer: "skuffen",
    basinTap: "servantkranen",
    turnOff: "skru av",
    runTap: "skru på vannet",
    turnOn: "skru på",
    mirrorCabinet: "speilskapet",
    showerDoor: "dusjdøra",
    shower: "dusjen",
  },
};

/** Height of the countertop basin. */
const BOWL = 0.12;

/** The basin, one skin from the waste up over a thin rim and down outside.
 *  Origin at the middle of its foot. */
const basinGeometry = () =>
  loft(
    (
      [
        [0.02, 0.02, 0.02, 0.0158],
        [0.045, 0.04, 0.036, 0.0166],
        [0.15, 0.07, 0.05, 0.021],
        [0.176, 0.089, 0.054, 0.0255],
        [0.188, 0.098, 0.055, 0.034],
        [0.194, 0.103, 0.056, 0.048],
        [0.198, 0.107, 0.057, 0.08],
        [0.2, 0.109, 0.057, BOWL - 0.004],
        [0.2015, 0.1105, 0.057, BOWL - 0.001],
        [0.204, 0.113, 0.058, BOWL],
        [0.2075, 0.1165, 0.06, BOWL - 0.0008],
        [0.2095, 0.1185, 0.06, BOWL - 0.0035],
        [0.21, 0.119, 0.06, BOWL - 0.009],
        [0.205, 0.114, 0.057, 0.05],
        [0.198, 0.107, 0.052, 0.012],
        [0.194, 0.103, 0.05, 0.003],
        [0.19, 0.099, 0.048, 0.0004],
      ] as const
    ).map(([hw, hd, r, y]) => rrect(hw, hd, r, y, 0, 0, 8)),
  );

/**
 * The vanity: a run of drawers and a countertop basin. The mirror over it is
 * `WallCabinet`, which carries the glass on its own doors. Origin at the wall
 * face, local +z into the room, so it is placed the same way the duct and the
 * wall units are.
 */
export function Vanity({
  position,
  rotation = [0, 0, 0],
  length,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
}) {
  const txt = text[useRoomLang()];
  /** The drawer trays are laid out in H; the carcass runs on up to the slab. */
  const H = 0.85;
  const CASE = 0.91;
  const D = 0.35;
  const PLINTH = 0.08;
  /** Counter face, and the basin standing on it. */
  const TOP = H + 0.1;
  const RIM = TOP + BOWL;
  /** Where the spout hangs, and the floor of the well under it. */
  const SPOUT = { x: 0.06, y: RIM + 0.07, z: 0.2 };
  const FLOOR = TOP + 0.016;
  const TAP_Z = 0.042;

  const satin = <meshStandardMaterial {...SATIN} />;
  const porcelain = <meshStandardMaterial {...PORCELAIN} />;
  const black = <meshStandardMaterial {...BLACK} />;
  const chrome = <meshStandardMaterial {...CHROME} />;
  const dark = <meshStandardMaterial {...DARK} />;
  const [on, setOn] = useState(false);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, PLINTH / 2 + 0.003, D / 2 - 0.02]} receiveShadow>
        <boxGeometry args={[length - 0.02, PLINTH - 0.006, D - 0.04]} />
        <meshStandardMaterial color="#3a352f" roughness={0.8} metalness={0} />
      </mesh>
      <group position={[0, PLINTH + (CASE - PLINTH) / 2, D / 2 - 0.004]}>
        <OpenBox width={length} height={CASE - PLINTH} depth={D - 0.008} material={satin} />
      </group>
      {/* the grip channels: a dark run behind the top edge of each front */}
      {[0.488, 0.898].map((y) => (
        <mesh key={y} position={[0, y, D - 0.012]}>
          <boxGeometry args={[length - 0.036, 0.026, 0.012]} />
          {dark}
        </mesh>
      ))}

      {/* two drawers with no handle, as fitted: the shadow gap is the grip */}
      <group userData={CUPBOARD}>
      {([[0.3, 0.083, 0.476], [0.72, 0.496, 0.886]] as const).map(([f, low, high]) => {
        const h = (H - PLINTH) * 0.4 - 0.012;
        const y = PLINTH + (H - PLINTH) * f;
        const trayH = Math.min(h - 0.03, 0.17);
        return (
          <Drawer key={f} label={txt.drawer} to={[0, 0, 0.22]}>
            <RoundedBox position={[0, (low + high) / 2, D + 0.003]} args={[length - 0.003, high - low, 0.018]} radius={0.003} smoothness={2} castShadow receiveShadow>
              {satin}
            </RoundedBox>
            <group position={[0, y + h / 2 - 0.012 - trayH / 2, D - 0.165]}>
              <OpenBox
                width={length - 0.05}
                height={trayH}
                depth={D - 0.06}
                face="py"
                material={<meshStandardMaterial color="#6d6656" roughness={0.8} metalness={0} />}
              />
              <group position={[0, -trayH / 2 + 0.002, 0]}>
                <Stock items={f > 0.5 ? VANITY_TOP : VANITY_LOW} />
              </group>
            </group>
          </Drawer>
        );
      })}
      </group>

      {/* the top, a slab with an eased edge over the fronts */}
      <RoundedBox position={[0, TOP - 0.0185, D / 2 + 0.001]} args={[length + 0.02, 0.037, D + 0.028]} radius={0.004} smoothness={3} castShadow receiveShadow>
        {porcelain}
      </RoundedBox>

      {/* A basin standing on the slab, not sunk into it: a vanity this narrow
          gets a countertop bowl, and its well is real. */}
      <mesh geometry={once("basin", basinGeometry)} position={[SPOUT.x, TOP, SPOUT.z]} castShadow receiveShadow>
        {porcelain}
      </mesh>
      {/* the pop-up waste: a domed plug just clear of its flange */}
      <mesh geometry={disc(0.033, 0.0025, "y", 28)} position={[SPOUT.x, FLOOR + 0.0005, SPOUT.z]}>
        {chrome}
      </mesh>
      <mesh geometry={disc(0.0275, 0.003, "y", 28)} position={[SPOUT.x, FLOOR + 0.002, SPOUT.z]}>
        {dark}
      </mesh>
      <mesh
        geometry={once("waste", () => lathe([[0, 0.0085], [0.012, 0.0082], [0.02, 0.0072], [0.0245, 0.0052], [0.0255, 0.0035], [0.0245, 0.002]], 28))}
        position={[SPOUT.x, FLOOR + 0.004, SPOUT.z]}
      >
        {chrome}
      </mesh>
      {/* the overflow, high on the back of the well */}
      <mesh geometry={once("overflow", () => lathe([[0.0065, 0], [0.0072, 0.0028], [0.0095, 0.0034], [0.0118, 0.0024], [0.0125, 0]], 24, "z"))} position={[SPOUT.x, RIM - 0.034, SPOUT.z - 0.109]}>
        {chrome}
      </mesh>
      <mesh geometry={disc(0.007, 0.001, "z", 18)} position={[SPOUT.x, RIM - 0.034, SPOUT.z - 0.109]}>
        {dark}
      </mesh>

      <group position={[-0.28, TOP, 0.16]}>
        <Stock items={HAND_SOAP} />
      </group>

      {/* The mixer: one bent tube from a flange on the slab to the aerator over
          the waste, with its lever on a side valve. */}
      <Interactive
        label={txt.basinTap}
        verb={on ? txt.turnOff : txt.runTap}
        onActivate={() => setOn((o) => !o)}
      >
        <group userData={MERGE_STATIC}>
          <mesh geometry={disc(0.026, 0.006, "y", 32)} position={[SPOUT.x, TOP, TAP_Z]}>
            {black}
          </mesh>
          <mesh
            geometry={once("basin-tap", () => {
              const r = (SPOUT.z - TAP_Z) / 2;
              const y = SPOUT.y + 0.03;
              return sweep(
                [
                  [0, TOP + 0.002, TAP_Z],
                  [0, TOP + 0.1, TAP_Z],
                  [0, y - 0.05, TAP_Z],
                  ...bend(0, y, TAP_Z + r, r, Math.PI, 0, 22),
                  [0, SPOUT.y + 0.012, SPOUT.z],
                ],
                (t) => 0.0145 - 0.002 * smooth(0.1, 0.9, t),
                18,
              );
            })}
            position={[SPOUT.x, 0, 0]}
            castShadow
          >
            {black}
          </mesh>
          <mesh
            geometry={once("basin-nozzle", () => lathe([[0.0125, 0.026], [0.0152, 0.0245], [0.0155, 0.022], [0.0155, 0.002], [0.0145, 0], [0.011, 0]], 24))}
            position={[SPOUT.x, SPOUT.y - 0.008, SPOUT.z]}
          >
            {black}
          </mesh>
          <mesh position={[SPOUT.x, SPOUT.y - 0.006, SPOUT.z]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.0118, 18]} />
            {chrome}
          </mesh>
          {/* the valve body, out of the side of the column */}
          <mesh geometry={bar([0.008, 0, 0], [0.042, 0, 0], 0.0135, 20)} position={[SPOUT.x, TOP + 0.105, TAP_Z]} castShadow={false}>
            {black}
          </mesh>
        </group>
        <mesh
          geometry={once("basin-lever", () =>
            sweep([[0, 0.004, 0], [0.001, 0.03, 0.001], [0.004, 0.056, 0.003], [0.01, 0.08, 0.006]], (t) => 0.0058 - 0.0018 * t, 12),
          )}
          position={[SPOUT.x + 0.034, TOP + 0.112, TAP_Z]}
          rotation={[on ? 0.75 : 0.12, 0, 0]}
        >
          {black}
        </mesh>
      </Interactive>

      {on && (
        <group position={[SPOUT.x, SPOUT.y - 0.008, SPOUT.z]}>
          <Water radius={0.008} height={SPOUT.y - 0.008 - FLOOR - 0.012} />
        </group>
      )}
    </group>
  );
}

/** A bevelled strip round a w by h pane, facing +z. */
function glassEdge(w: number, h: number) {
  const ring = (grow: number, z: number): V3[] =>
    rrect(w / 2 + grow, h / 2 + grow, 0.002, 0, 0, 0, 1)
      .map(([x, , y]): V3 => [x, y, z])
      .reverse();
  return loft([ring(-0.0008, 0.0022), ring(0.0034, 0.0022), ring(0.0042, 0.0003)]);
}

/**
 * The mirror cabinet over the basin: a carcass with two mirror-fronted doors
 * that open out like a wardrobe's.
 *
 * It is the bathroom's only mirror, which is why it hangs here rather than on
 * the wall past the WC where it used to — a cabinet you cannot see yourself in
 * while you are at the basin is a cupboard, and the flat already had one of
 * those over the toilet.
 *
 * Origin at the wall face on the cabinet's centre line, local +z into the room.
 */
export function WallCabinet({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const txt = text[useRoomLang()];
  const W = 0.7;
  const H = 0.66;
  const D = 0.16;
  /** How far the carcass runs into the wall behind it. Sat flush, its back
   *  panel shares a plane with the wall and the two dither against each other
   *  — which inside a lit cupboard came out as a chequerboard, not as the
   *  usual thin flickering line. */
  const BURY = 0.02;
  /** Gap down the middle, so the two leaves read as two and not as one pane
   *  with a line drawn on it. */
  const GAP = 0.006;
  const LEAF = (W - GAP) / 2;

  const glass = useMemo(() => new THREE.PlaneGeometry(LEAF - 0.024, H - 0.038), [LEAF]);
  useEffect(() => () => glass.dispose(), [glass]);
  const satin = <meshStandardMaterial {...SATIN} />;

  return (
    <group position={position} rotation={rotation} userData={CUPBOARD}>
      <group position={[0, 0, (D - BURY) / 2]}>
        <OpenBox
          width={W}
          height={H}
          depth={D + BURY}
          material={satin}
        />
      </group>
      {/* two shelves, which is what is behind a door this tall */}
      {[-0.11, 0.11].map((y) => (
        <mesh key={y} position={[0, y, D / 2 - 0.008]} receiveShadow>
          <boxGeometry args={[W - 0.03, 0.012, D - 0.03]} />
          {satin}
        </mesh>
      ))}
      <Stock items={MIRROR_CABINET} />
      {/* the back board, clear of the tile the carcass is let into */}
      <mesh position={[0, 0, 0.018]} receiveShadow>
        <boxGeometry args={[W - 0.03, H - 0.03, 0.004]} />
        {satin}
      </mesh>
      {/* the stile the two leaves close against */}
      <mesh position={[0, 0, D - 0.008]}>
        <boxGeometry args={[0.022, H - 0.03, 0.01]} />
        {satin}
      </mesh>

      {/* Both leaves hinge on the outer edge and swing into the room. The sign
          of the angle follows the pivot: a leaf whose free edge is at +x from
          its hinge opens on a negative one, and the mirrored leaf on a
          positive. */}
      {([-1, 1] as const).map((side) => (
        <Door
          key={side}
          label={txt.mirrorCabinet}
          pivot={[side * (W / 2), 0, D]}
          angle={side * 1.9}
        >
          <group position={[side * (LEAF + GAP) / 2, 0, 0]}>
            <RoundedBox position={[0, 0, D + 0.0085]} args={[LEAF, H + 0.004, 0.016]} radius={0.003} smoothness={2} castShadow>
              {satin}
            </RoundedBox>
            {/* the bright ground edge round the glass */}
            <mesh geometry={once("cabinet-edge", () => glassEdge(LEAF - 0.024, H - 0.038))} position={[0, 0, D + 0.0163]}>
              <meshStandardMaterial {...CHROME} />
            </mesh>
            {/* the glass, laid on the front and inset so the leaf keeps an edge */}
            <LiveMirror geometry={glass} position={[0, 0, D + 0.0178]} />
          </group>
        </Door>
      ))}
    </group>
  );
}

/**
 * The shower: a square enclosure in the corner, tiled on the two sides that
 * are wall and glazed on the two that are not.
 *
 * Not a quadrant. A curved corner unit is the cheap fitting a small bathroom
 * usually gets and it was the wrong guess: this one is a box, and the box is
 * what puts a hard vertical edge next to the washing machine instead of a
 * shape that slides away from it.
 *
 * Origin at the inner corner, growing +x and +z, which is the corner the two
 * walls meet in. Everything that lands on a wall plane runs 20mm into it
 * rather than stopping on it — flush is a shared plane, and a shared plane
 * dithers.
 */
export function Shower({
  position,
  rotation = [0, 0, 0],
  size = 0.85,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  size?: number;
}) {
  const txt = text[useRoomLang()];
  const S = size;
  const HEIGHT = 1.9;
  /** Glass, and how far anything meeting a wall is buried in it. */
  const T = 0.008;
  const BURY = 0.02;
  const TRAY = 0.05;
  const MID = TRAY + HEIGHT / 2;
  /** The mixer and riser, on the wall facing the door. */
  const Z = 0.4;
  const MIXER_Y = 1.08;
  const RISER_X = 0.075;
  const HEAD = { x: 0.34, y: 2.02 };
  /** Where the slider holds the handset. */
  const HAND_Y = 1.56;

  const black = <meshStandardMaterial {...BLACK} />;
  const chrome = <meshStandardMaterial {...CHROME} />;
  const dark = <meshStandardMaterial {...DARK} />;
  const porcelain = <meshStandardMaterial {...PORCELAIN} />;
  const [on, setOn] = useState(false);
  const glass = (
    <meshPhysicalMaterial
      color="#cfe0e4"
      transparent
      opacity={0.13}
      roughness={0.04}
      metalness={0}
      envMapIntensity={2}
      side={THREE.DoubleSide}
    />
  );
  /* The cut edge of a pane, where all its green collects. */
  const edge = <meshStandardMaterial color="#8faea2" roughness={0.18} metalness={0} envMapIntensity={2} />;
  const seal = <meshStandardMaterial color="#a9aca6" roughness={0.5} metalness={0} />;

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[(S - BURY) / 2, TRAY / 2 + 0.002, (S - BURY) / 2]} receiveShadow>
        <boxGeometry args={[S + BURY - 0.004, TRAY - 0.004, S + BURY - 0.004]} />
        {porcelain}
      </mesh>

      <Tiled
        kind="showerFloor"
        size={[S - 0.04, S - 0.04]}
        position={[(S - 0.04) / 2, TRAY + 0.003, (S - 0.04) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
      />

      {/* The drain: a frame let into the tile, and bars over a dark well. */}
      <group position={[0.4, TRAY + 0.003, 0.4]}>
        <RoundedBox position={[0, 0.001, 0]} args={[0.12, 0.004, 0.12]} radius={0.0018} smoothness={1} receiveShadow>
          {chrome}
        </RoundedBox>
        <mesh position={[0, 0.0014, 0]}>
          <boxGeometry args={[0.104, 0.004, 0.104]} />
          {dark}
        </mesh>
        {Array.from({ length: 8 }, (_, k) => (
          <RoundedBox key={k} position={[(k - 3.5) * 0.0128, 0.0024, 0]} args={[0.0072, 0.004, 0.106]} radius={0.0015} smoothness={1} castShadow={false}>
            {chrome}
          </RoundedBox>
        ))}
      </group>

      <group position={[0.5, 1.12, 0]}>
        <Stock items={SHOWER_SHELF} />
      </group>

      {/* The upstand, on the two open sides only: it is what keeps the water
          in, so it exists exactly where there is no wall to do the job. */}
      {([
        [[(S - BURY) / 2, TRAY + 0.019, S - 0.02], [S + BURY, 0.042, 0.042]],
        [[S - 0.02, TRAY + 0.0185, (S - BURY) / 2], [0.042, 0.042, S + BURY]],
      ] as const).map(([p, a]) => (
        <RoundedBox key={String(p)} position={p as [number, number, number]} args={a as [number, number, number]} radius={0.006} smoothness={2} receiveShadow>
          {porcelain}
        </RoundedBox>
      ))}

      {/* The fixed pane, on the side the washing machine stands against. */}
      <mesh position={[S / 2, MID + 0.022, S - T / 2]}>
        <boxGeometry args={[S - 0.03, HEIGHT - 0.044, T]} />
        {glass}
      </mesh>
      <mesh position={[S / 2, TRAY + 0.0455, S - T / 2]}>
        <boxGeometry args={[S - 0.034, 0.011, 0.014]} />
        {seal}
      </mesh>

      {/* The door, on the only side of the enclosure with room in front of it.
          Hinged on the corner post nearest the WC, so it opens back across the
          room. Stopped at 63 degrees: the pan's nearest corner is 0.79m off
          this hinge against a 0.85m leaf, so anywhere between about 66 and 82
          degrees the outer edge is inside the china. */}
      <Door label={txt.showerDoor} pivot={[S, 0, 0]} angle={1.1}>
        <mesh position={[S - T / 2, MID + 0.026, S / 2 + 0.008]}>
          <boxGeometry args={[T, HEIGHT - 0.06, S - 0.056]} />
          {glass}
        </mesh>
        {/* its cut edges: the free side and the top */}
        <mesh position={[S - T / 2, MID + 0.026, S - 0.0185]}>
          <boxGeometry args={[T + 0.0006, HEIGHT - 0.06, 0.0025]} />
          {edge}
        </mesh>
        <mesh position={[S - T / 2, TRAY + HEIGHT - 0.0035, S / 2 + 0.008]}>
          <boxGeometry args={[T + 0.0006, 0.0025, S - 0.056]} />
          {edge}
        </mesh>
        {/* the drip seal under it */}
        <RoundedBox position={[S - T / 2, TRAY + 0.0515, S / 2 + 0.008]} args={[0.013, 0.017, S - 0.058]} radius={0.004} smoothness={1} castShadow={false}>
          {seal}
        </RoundedBox>
        {/* two hinges, clamped on both faces */}
        {[TRAY + 0.24, TRAY + HEIGHT - 0.24].map((y) => (
          <group key={y} position={[S - T / 2, y, 0.066]}>
            <RoundedBox args={[0.026, 0.09, 0.056]} radius={0.004} smoothness={2} castShadow={false}>
              {black}
            </RoundedBox>
            {[-0.026, 0.026].map((dy) => (
              <mesh key={dy} geometry={disc(0.0065, 0.002, "x", 14)} position={[0.0128, dy, 0.006]}>
                {chrome}
              </mesh>
            ))}
          </group>
        ))}
        {/* a bar handle on two standoffs through the glass, and its knobs inside */}
        <mesh geometry={bar([S + 0.042, MID - 0.17, S - 0.1], [S + 0.042, MID + 0.17, S - 0.1], 0.0095, 16)} castShadow={false}>
          {black}
        </mesh>
        {[-0.12, 0.12].map((dy) => (
          <group key={dy} position={[S, MID + dy, S - 0.1]}>
            <mesh geometry={bar([0, 0, 0], [0.04, 0, 0], 0.0065)}>{black}</mesh>
            <mesh geometry={disc(0.0125, 0.004, "x", 20)}>{black}</mesh>
            <mesh geometry={disc(0.0125, 0.012, "x", 20)} position={[-T, 0, 0]} rotation={[0, Math.PI, 0]}>
              {black}
            </mesh>
          </group>
        ))}
      </Door>

      {/* Head rails over each pane and a profile at each exposed corner. Three
          of them, not four: the fourth corner is the one the walls make. */}
      {([
        [[S - 0.003, TRAY + HEIGHT + 0.007, S / 2], [0.022, 0.018, S + 0.012]],
        [[(S - 0.02) / 2, TRAY + HEIGHT + 0.0065, S - 0.003], [S - 0.002, 0.018, 0.022]],
        [[S - 0.003, MID + 0.008, S - 0.003], [0.024, HEIGHT - 0.022, 0.024]],
        [[S - 0.003, MID + 0.008, 0.02], [0.024, HEIGHT - 0.022, 0.022]],
        [[0.02, MID + 0.008, S - 0.003], [0.022, HEIGHT - 0.022, 0.024]],
      ] as const).map(([p, a]) => (
        <RoundedBox key={String(p)} position={p as [number, number, number]} args={a as [number, number, number]} radius={0.004} smoothness={2} castShadow={false}>
          {black}
        </RoundedBox>
      ))}

      {/* A thermostat bar on the wall, the riser off it to a rain head, and a
          handset on a slider with its hose hanging in a loop. */}
      <Interactive
        label={txt.shower}
        verb={on ? txt.turnOff : txt.turnOn}
        onActivate={() => setOn((o) => !o)}
      >
        <group userData={MERGE_STATIC}>
          {/* roses and inlets */}
          {[-0.075, 0.075].map((dz) => (
            <group key={dz} position={[0.0135, MIXER_Y, Z + dz]}>
              <mesh geometry={disc(0.032, 0.009, "x", 28)}>{black}</mesh>
              <mesh geometry={bar([0, 0, 0], [0.055, 0, 0], 0.0125)} castShadow={false}>
                {black}
              </mesh>
            </group>
          ))}
          <mesh geometry={bar([RISER_X, MIXER_Y, Z - 0.095], [RISER_X, MIXER_Y, Z + 0.095], 0.022, 24)}>
            {black}
          </mesh>
          {/* a knob at each end: the temperature and the flow */}
          {[-1, 1].map((s) => (
            <group key={s} position={[RISER_X, MIXER_Y, Z + s * 0.099]} rotation={[0, s < 0 ? Math.PI : 0, 0]}>
              <mesh geometry={disc(0.0205, 0.002, "z", 24)}>{chrome}</mesh>
              <mesh geometry={disc(0.0235, 0.042, "z", 24)} position={[0, 0, 0.002]}>
                {black}
              </mesh>
              <RoundedBox position={[0, 0.0235, 0.026]} args={[0.006, 0.009, 0.026]} radius={0.0025} smoothness={2}>
                {black}
              </RoundedBox>
            </group>
          ))}
          {/* the riser, bent out over the tray */}
          <mesh
            geometry={once("shower-riser", () => {
              const r = 0.07;
              const y = HEAD.y + 0.05;
              return sweep(
                [
                  [0, MIXER_Y, 0],
                  [0, MIXER_Y + 0.3, 0],
                  [0, y - r - 0.02, 0],
                  ...Array.from({ length: 9 }, (_, k): V3 => {
                    const a = (k / 8) * (Math.PI / 2);
                    return [r - Math.cos(a) * r, y - r + Math.sin(a) * r, 0];
                  }),
                  [HEAD.x - RISER_X - 0.03, y, 0],
                  [HEAD.x - RISER_X - 0.008, y - 0.006, 0],
                  [HEAD.x - RISER_X, y - 0.024, 0],
                  [HEAD.x - RISER_X, HEAD.y + 0.004, 0],
                ],
                0.0105,
                16,
              );
            })}
            position={[RISER_X, 0, Z]}
          >
            {black}
          </mesh>
          <mesh geometry={bar([0.0135, 1.9, Z], [RISER_X, 1.9, Z], 0.008)}>{black}</mesh>
          <mesh geometry={disc(0.02, 0.008, "x")} position={[0.0135, 1.9, Z]}>
            {black}
          </mesh>
          {/* the rain head, thin, with its face of nozzles underneath */}
          <mesh
            geometry={once("rain-head", () =>
              lathe([[0, 0.016], [0.016, 0.016], [0.02, 0.0085], [0.1, 0.007], [0.1085, 0.0055], [0.11, 0.003], [0.1085, 0], [0.104, -0.001], [0, -0.001]], 40),
            )}
            position={[HEAD.x, HEAD.y, Z]}
          >
            {black}
          </mesh>
          <mesh geometry={disc(0.099, 0.0015, "y", 40)} position={[HEAD.x, HEAD.y - 0.0008, Z]} rotation={[Math.PI, 0, 0]}>
            {seal}
          </mesh>

          {/* the slider and its cradle */}
          <mesh geometry={bar([RISER_X, HAND_Y - 0.026, Z], [RISER_X, HAND_Y + 0.026, Z], 0.0175, 20)}>{black}</mesh>
          <mesh geometry={bar([RISER_X, HAND_Y, Z], [RISER_X + 0.046, HAND_Y + 0.004, Z], 0.0125, 16)}>{black}</mesh>
          <mesh geometry={disc(0.012, 0.016, "z", 20)} position={[RISER_X, HAND_Y, Z + 0.014]}>
            {chrome}
          </mesh>
          {/* The handset, in its own frame: grip along y, face towards +x. */}
          <group position={[RISER_X + 0.05, HAND_Y, Z]} rotation={[0, 0, -0.28]}>
            <mesh
              geometry={once("handset", () =>
                sweep(
                  [[0, -0.115, 0], [0, -0.05, 0], [0.001, 0.02, 0], [0.003, 0.07, 0], [0.008, 0.115, 0]],
                  (t) => 0.0095 + 0.004 * smooth(0.35, 1, t),
                  16,
                ),
              )}
            >
              {black}
            </mesh>
            <group position={[0.0, 0.142, 0]} rotation={[0, 0, -0.18]}>
              <mesh
                geometry={once("handset-head", () =>
                  lathe([[0.041, 0.021], [0.046, 0.0215], [0.05, 0.02], [0.0525, 0.0155], [0.051, 0.008], [0.042, 0.0005], [0.026, -0.005], [0, -0.007]], 36, "x"),
                )}
              >
                {black}
              </mesh>
              <mesh geometry={disc(0.0415, 0.0205, "x", 32)}>{seal}</mesh>
              {/* the nozzles, in rings */}
              <mesh geometry={once("nozzles", nozzles)} position={[0.0206, 0, 0]}>
                {dark}
              </mesh>
            </group>
          </group>
          <mesh
            geometry={once("shower-hose", () => {
              const a = 0.28;
              const end: V3 = [RISER_X + 0.05 - 0.115 * Math.sin(a), HAND_Y - 0.115 * Math.cos(a), Z];
              const curve = new THREE.CatmullRomCurve3(
                [
                  end,
                  [end[0] - 0.012, end[1] - 0.05, Z + 0.004],
                  [0.09, 1.2, Z + 0.055],
                  [0.105, 0.86, Z + 0.085],
                  [0.1, 0.7, Z + 0.055],
                  [0.09, 0.72, Z + 0.012],
                  [0.077, 0.9, Z],
                  [RISER_X, MIXER_Y - 0.02, Z],
                ].map((p) => new THREE.Vector3(...(p as V3))),
                false,
                "catmullrom",
                0.6,
              );
              // Alternate rings step in and out: the hose's metal coil.
              const n = 150;
              const pts = curve.getSpacedPoints(n).map((p) => p.toArray() as V3);
              return sweep(pts, (t) => 0.0062 + (Math.round(t * n) % 2) * 0.0009, 7);
            })}
          >
            {chrome}
          </mesh>
          {/* a nut at each end of the hose */}
          <mesh geometry={disc(0.0105, 0.024, "y", 18)} position={[RISER_X, MIXER_Y - 0.044, Z]}>
            {black}
          </mesh>
        </group>
      </Interactive>

      {/* Falls the full height of the enclosure. Thinner and fainter than a
          tap's: a rain head is a lot of small streams, and drawn at a tap's
          weight the column comes out looking solid. */}
      {on && (
        <group position={[HEAD.x, HEAD.y - 0.003, Z]}>
          <Water radius={0.07} height={HEAD.y - 0.003 - TRAY - 0.008} spread={1.06} opacity={0.3} />
        </group>
      )}
    </group>
  );
}

/** Small raised studs in three rings, facing +x. */
function nozzles() {
  const dots: [number, number][] = [[0, 0]];
  for (const [r, n] of [[0.011, 7], [0.022, 13], [0.033, 19]])
    for (let k = 0; k < n; k++) dots.push([Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r]);
  return mergeGeometries(dots.map(([y, z]) => lathe([[0, 0.0012], [0.0013, 0.001], [0.0017, -0.0005]], 6, "x").translate(0, y, z)));
}
