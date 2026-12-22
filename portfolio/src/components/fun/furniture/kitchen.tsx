"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { OAK } from "@/components/materials/oak";
import type { Surface } from "@/components/materials/surface";
import { Door, Drawer, OpenBox } from "../openable";
import { Interactive } from "../interaction";
import { MERGE_STATIC } from "../StaticMerge";
import { MicroTown } from "../MicroTown";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import {
  COLUMN_STOCK,
  FRIDGE_DOOR,
  Items,
  MyStuff,
  PANS,
  UNDER_SINK,
  drawerStock,
  wallStock,
} from "../Contents";
import { DOOR_OPEN, TAP, Water } from "./shared";

/** The kitchen: the two unit runs, the appliances, the sink and the hob. */

const text: Dict<{
  cupboard: string;
  drawer: string;
  column: Record<string, string>;
  oven: string;
  microwave: string;
  kitchenTap: string;
  turnOff: string;
  runTap: string;
}> = {
  en: {
    cupboard: "the cupboard",
    drawer: "the drawer",
    column: { "the freezer": "the freezer", "the fridge": "the fridge", "the cupboard": "the cupboard" },
    oven: "the oven",
    microwave: "the microwave",
    kitchenTap: "the kitchen tap",
    turnOff: "turn it off",
    runTap: "run the tap",
  },
  no: {
    cupboard: "skapet",
    drawer: "skuffen",
    column: { "the freezer": "fryseren", "the fridge": "kjøleskapet", "the cupboard": "skapet" },
    oven: "stekeovnen",
    microwave: "mikrobølgeovnen",
    kitchenTap: "kjøkkenkranen",
    turnOff: "skru av",
    runTap: "skru på vannet",
  },
};

/**
 * One piece of a cut worktop, carrying its share of the whole top's UVs.
 *
 * A box is mapped 0..1 on every face whatever its size, so four of them butted
 * together tile the veneer four times at four different scales and every cut
 * shows as a change of grain. Remapped, the four read as one board with a hole
 * in it.
 */
function TopSlice({
  x,
  z,
  w,
  d,
  y,
  thickness,
  span,
  oak,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  thickness: number;
  /** The uncut top this piece was taken out of: centre z, and both extents. */
  span: { z: number; w: number; d: number };
  oak: Surface;
}) {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(w, thickness, d);
    const uv = g.attributes.uv;
    const u0 = (x - w / 2 + span.w / 2) / span.w;
    const v0 = (z - d / 2 - span.z + span.d / 2) / span.d;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (w / span.w), v0 + uv.getY(i) * (d / span.d));
    }
    return g;
  }, [x, z, w, d, thickness, span.z, span.w, span.d]);
  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo} position={[x, y, z]} receiveShadow>
      <meshStandardMaterial {...oak} color={OAK.case} roughness={0.5} metalness={0} />
    </mesh>
  );
}

/**
 * A run's worktop: one slab, or the four pieces a sink cutout leaves. The
 * pieces butt rather than overlap — two tops sharing a plane flicker, which is
 * the same trap `topDrop` exists for.
 */
function Worktop({
  y,
  z,
  w,
  d,
  thickness,
  cutout,
  oak,
}: {
  y: number;
  z: number;
  w: number;
  d: number;
  thickness: number;
  cutout?: { x: number; w: number; d: number };
  oak: Surface;
}) {
  if (!cutout) {
    return (
      <RoundedBox
        position={[0, y, z]}
        args={[w, thickness, d]}
        radius={0.005}
        smoothness={3}
        castShadow={false}
        receiveShadow
      >
        <meshStandardMaterial {...oak} color={OAK.case} roughness={0.5} metalness={0} />
      </RoundedBox>
    );
  }

  const span = { z, w, d };
  const [x0, x1] = [cutout.x - cutout.w / 2, cutout.x + cutout.w / 2];
  const [z0, z1] = [-cutout.d / 2, cutout.d / 2];
  const [back, front] = [z - d / 2, z + d / 2];
  const slice = { y, thickness, span, oak };

  return (
    <>
      <TopSlice {...slice} x={(-w / 2 + x0) / 2} w={x0 + w / 2} z={z} d={d} />
      <TopSlice {...slice} x={(x1 + w / 2) / 2} w={w / 2 - x1} z={z} d={d} />
      {/* the rails the tap stands on and the front lip you lean against */}
      <TopSlice {...slice} x={cutout.x} w={cutout.w} z={(back + z0) / 2} d={z0 - back} />
      <TopSlice {...slice} x={cutout.x} w={cutout.w} z={(z1 + front) / 2} d={front - z1} />
    </>
  );
}

/** Drawer heights as fractions of the carcass, and the centre of each as a
 *  fraction from the bottom. One shallow drawer over one deep one, which is
 *  what the run is: cutlery on top, pans under it. */
const DRAWERS: [number, number][] = [
  [0.78, 0.39],
  [0.22, 0.89],
];

/**
 * A run of kitchen units: plinth, carcass, drawer fronts and an oak worktop.
 * Built as one component because the flat has two runs of it at right angles
 * and they have to be the same kitchen.
 *
 * Handleless, because the real one is: the fronts are separated by shadow gaps
 * and nothing else, and a rail of pulls across them reads as a different
 * kitchen entirely. `doors` counts bays, each of which is a stack of drawers.
 */
export function KitchenRun({
  position,
  rotation = [0, 0, 0],
  length,
  oak,
  doors = 3,
  bays = {},
  cutout,
  topDrop = 0,
  children,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
  oak: Surface;
  doors?: number;
  /** Bays that are not a stack of drawers. "oven" is the bay the oven is built
   *  into: the oven is its front, with a strip of joinery above and below, so
   *  the door opens onto the cavity rather than onto a panel. "door" is a
   *  single hinged door. */
  bays?: Record<number, "oven" | "door">;
  /**
   * A hole through the worktop for an inset bowl, in the run's own x and
   * centred on its z. A hob sits on the top and needs nothing; a sink goes
   * through it, and painting the bowl on the oak is what made this one read as
   * a tray somebody had left out.
   */
  cutout?: { x: number; w: number; d: number };
  /**
   * Drops the worktop by this much, for a run whose top butts into another
   * one's.
   *
   * Two tops at the same height that overlap in plan share their top and
   * bottom planes, and a shared plane flickers — which is what the join
   * between these two runs was doing. A couple of millimetres is a joint line,
   * which is what a real pair of worktops meeting at a corner has anyway.
   */
  topDrop?: number;
  children?: React.ReactNode;
}) {
  const txt = text[useRoomLang()];
  const H = 0.9;
  const D = 0.6;
  const TOP = 0.04;
  const PLINTH = 0.1;
  const bodyH = H - PLINTH - TOP;
  const w = length / doors;

  return (
    <group position={position} rotation={rotation}>
      {/* plinth, set back so the units read as standing off the floor */}
      <mesh position={[0, PLINTH / 2, -0.03]} receiveShadow>
        <boxGeometry args={[length, PLINTH, D - 0.06]} />
        <meshStandardMaterial color={OAK.back} roughness={0.8} metalness={0} />
      </mesh>

      {/* carcass */}
      <group position={[0, PLINTH + bodyH / 2, 0]}>
        {/* No lid where a bowl hangs through the worktop, or the carcass top
            is what you see down the plughole. It is under the top everywhere
            else, so nothing else notices it has gone. */}
        <OpenBox
          width={length}
          height={bodyH}
          depth={D}
          openTop={!!cutout}
          material={<meshStandardMaterial {...oak} color={OAK.back} roughness={0.7} metalness={0} />}
        />
      </group>
      {/* A partition at every bay boundary, as each unit is its own box.
          Without them an open door looks straight along the inside of the run. */}
      {Array.from({ length: doors - 1 }, (_, k) => (
        <mesh key={k} position={[-length / 2 + w * (k + 1), PLINTH + bodyH / 2, -0.01]} receiveShadow>
          <boxGeometry args={[0.018, bodyH - 0.004, D - 0.02]} />
          <meshStandardMaterial {...oak} color={OAK.back} roughness={0.7} metalness={0} />
        </mesh>
      ))}

      {Array.from({ length: doors }, (_, i) => {
        const x = -length / 2 + w * (i + 0.5);
        const kind = bays[i];

        if (kind === "oven") {
          const strips: [number, number][] = [
            [PLINTH + 0.006, OVEN.y - 0.006],
            [OVEN.y + OVEN.h + 0.006, PLINTH + bodyH - 0.006],
          ];
          return (
            <group key={i}>
              {strips.map(([y0, y1]) => (
                <mesh key={y0} position={[x, (y0 + y1) / 2, D / 2 + 0.004]} castShadow>
                  <boxGeometry args={[w - 0.016, y1 - y0, 0.018]} />
                  <meshStandardMaterial {...oak} color={OAK.carcass} roughness={0.62} metalness={0} />
                </mesh>
              ))}
            </group>
          );
        }

        if (kind) {
          /* A full-height front. Drawn as one panel rather than a stack of
             dummy drawer fronts: reveals promising drawers that cannot open
             are what made the tank bay read as broken. */
          const slab = (
            <mesh position={[x, PLINTH + bodyH / 2, D / 2 + 0.004]} castShadow>
              <boxGeometry args={[w - 0.016, bodyH - 0.012, 0.018]} />
              <meshStandardMaterial {...oak} color={OAK.carcass} roughness={0.62} metalness={0} />
            </mesh>
          );
          const underSink = !!cutout && Math.abs(cutout.x - x) < w / 2;
          return (
            <group key={i}>
              <Door
                label={txt.cupboard}
                pivot={[x + (w - 0.016) / 2, PLINTH + bodyH / 2, D / 2]}
                angle={DOOR_OPEN}
              >
                {slab}
              </Door>
              <group position={[x, PLINTH, 0]}>
                <Items items={underSink ? UNDER_SINK : PANS} />
              </group>
            </group>
          );
        }

        return DRAWERS.map(([frac, at], j) => {
          const h = bodyH * frac - 0.012;
          const y = PLINTH + bodyH * at;
          /* The box is a shallow tray hung behind the top of its front, not a
             well the height of it: a deep drawer whose sides run the full front
             has a floor too far down to catch any light, and reads bottomless. */
          const trayH = Math.min(h - 0.03, 0.17);
          const front = (
            <mesh position={[x, y, D / 2 + 0.004]} castShadow>
              <boxGeometry args={[w - 0.016, h, 0.018]} />
              <meshStandardMaterial {...oak} color={OAK.carcass} roughness={0.62} metalness={0} />
            </mesh>
          );
          return (
            <Drawer key={`${i}-${j}`} label={txt.drawer} to={[0, 0, 0.42]}>
              {front}
              <group position={[x, y + h / 2 - 0.012 - trayH / 2, 0.035]}>
                <OpenBox
                  width={w - 0.05}
                  height={trayH}
                  depth={D - 0.08}
                  face="py"
                  material={<meshStandardMaterial color={OAK.back} roughness={0.85} metalness={0} />}
                />
                <group position={[0, -trayH / 2 + 0.002, 0]}>
                  <Items items={drawerStock(i, j)} />
                </group>
              </group>
            </Drawer>
          );
        });
      })}

      {/* Worktop in oak, proud of the carcass so it casts its own line. The
          light top over dark fronts is the one thing that makes this read as
          the real kitchen rather than as a row of cupboards. */}
      <Worktop
        y={H - TOP / 2 - topDrop}
        z={0.012}
        w={length + 0.02}
        d={D + 0.024}
        thickness={TOP}
        cutout={cutout}
        oak={oak}
      />

      {children}
    </group>
  );
}

/**
 * The fridge-freezer column that ends the run at the window end. Full height,
 * and deeper than the base units, which is why it reads as the bookend it is
 * rather than as more of the same run.
 */
export function FridgeColumn({
  position,
  rotation = [0, 0, 0],
  oak,
  door,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  oak: Surface;
  /** Whatever is stuck to the fridge door, in a frame whose origin is the
   *  centre of the door's outer face with local +z out of it. It hangs inside
   *  the door so it swings with it; left outside, it would stay in mid-air the
   *  moment somebody opened the fridge. */
  door?: React.ReactNode;
}) {
  const txt = text[useRoomLang()];
  const W = 0.6;
  const D = 0.65;
  const PLINTH = 0.1;

  /* Three compartments, bottom up, each its own box so the reveals between the
     fronts are the ends of real carcasses rather than lines drawn on one. */
  const BAYS = [
    { y0: PLINTH, h: 0.66, label: "the freezer", shelves: [0.33] },
    { y0: 0.78, h: 1.28, label: "the fridge", shelves: [0.42, 0.86] },
    { y0: 2.08, h: 0.34, label: "the cupboard", shelves: [] as number[] },
  ];

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, PLINTH / 2, 0]} receiveShadow>
        <boxGeometry args={[W, PLINTH, D]} />
        <meshStandardMaterial {...oak} color={OAK.back} roughness={0.72} metalness={0} />
      </mesh>

      {BAYS.map(({ y0, h, label, shelves }) => (
        <group key={y0} position={[0, y0, 0]}>
          <group position={[0, h / 2, 0]}>
            <OpenBox
              width={W}
              height={h}
              depth={D}
              material={<meshStandardMaterial {...oak} color={OAK.back} roughness={0.72} metalness={0} />}
            />
          </group>
          {/* Short of the door, or the fridge door's bins close through them. */}
          {shelves.map((y) => (
            <mesh key={y} position={[0, y, -0.065]} receiveShadow>
              <boxGeometry args={[W - 0.04, 0.014, D - 0.16]} />
              <meshStandardMaterial color="#767a7d" roughness={0.35} metalness={0.1} />
            </mesh>
          ))}
          <Items items={COLUMN_STOCK[label]} />
          {/* All three hinge the same side, as one appliance does. */}
          <Door label={txt.column[label]} pivot={[-W / 2, h / 2, D / 2]} angle={-DOOR_OPEN}>
            <mesh position={[0, h / 2, D / 2 + 0.005]} castShadow>
              <boxGeometry args={[W - 0.016, h - 0.014, 0.018]} />
              <meshStandardMaterial {...oak} color={OAK.carcass} roughness={0.6} metalness={0} />
            </mesh>
            {/* the bins on its inside face, which swing out with it */}
            {label === "the fridge" && <Items items={FRIDGE_DOOR} />}
            {/* Only the fridge door carries anything: the freezer under it is
                too low to read and the cupboard over it too high. */}
            {door && label === "the fridge" && (
              <group position={[0, h / 2, D / 2 + 0.0145]}>{door}</group>
            )}
          </Door>
        </group>
      ))}

      {/* the compressor grille at the plinth, the one vent on the whole run */}
      <mesh position={[0, PLINTH / 2, D / 2 + 0.006]}>
        <planeGeometry args={[W - 0.12, PLINTH - 0.04]} />
        <meshStandardMaterial color="#1b1712" roughness={0.9} metalness={0} />
      </mesh>
    </group>
  );
}

/**
 * The wall units over the run, and the strip under them that lights the
 * worktop. The strip is the fitting; the light it stands for is declared in
 * Room.tsx beside the run, because a lit worktop with no visible source is the
 * one thing that makes a kitchen look rendered rather than photographed.
 */
export function WallUnits({
  position,
  rotation = [0, 0, 0],
  length,
  oak,
  doors = 3,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
  oak: Surface;
  doors?: number;
}) {
  const txt = text[useRoomLang()];
  const BOTTOM = 1.45;
  const TOP = 2.44;
  const H = TOP - BOTTOM;
  const D = 0.35;
  const stock = useMemo(
    () => wallStock(length, doors, BOTTOM, BOTTOM + H / 2 + 0.008),
    [length, doors, BOTTOM, H],
  );

  return (
    <group position={position} rotation={rotation}>
      <group position={[0, BOTTOM + H / 2, 0]}>
        <OpenBox
          width={length}
          height={H}
          depth={D}
          material={<meshStandardMaterial {...oak} color={OAK.back} roughness={0.72} metalness={0} />}
        />
      </group>

      {/* one shelf, which is what a 0.35m wall unit holds */}
      <mesh position={[0, BOTTOM + H / 2, -0.008]} receiveShadow>
        <boxGeometry args={[length - 0.04, 0.016, D - 0.05]} />
        <meshStandardMaterial color={OAK.back} roughness={0.8} metalness={0} />
      </mesh>
      {/* a partition between each pair of doors, for the reason KitchenRun has them */}
      {Array.from({ length: doors - 1 }, (_, k) => (
        <mesh key={k} position={[-length / 2 + (length / doors) * (k + 1), BOTTOM + H / 2, -0.01]} receiveShadow>
          <boxGeometry args={[0.016, H - 0.004, D - 0.02]} />
          <meshStandardMaterial {...oak} color={OAK.back} roughness={0.72} metalness={0} />
        </mesh>
      ))}
      <Items items={stock} />

      {/* Doors hinged on the outer edge of the run, so a pair either side of
          the middle opens away from each other rather than into each other. */}
      {Array.from({ length: doors }, (_, i) => {
        const w = length / doors;
        const cx = -length / 2 + w * (i + 0.5);
        const hw = (w - 0.016) / 2;
        const right = cx > 0;
        return (
          <Door
            key={i}
            label={txt.cupboard}
            pivot={[cx + (right ? hw : -hw), BOTTOM + H / 2, D / 2]}
            angle={right ? DOOR_OPEN : -DOOR_OPEN}
          >
            <mesh position={[cx, BOTTOM + H / 2, D / 2 + 0.005]} castShadow>
              <boxGeometry args={[w - 0.016, H - 0.016, 0.018]} />
              <meshStandardMaterial {...oak} color={OAK.carcass} roughness={0.6} metalness={0} />
            </mesh>
          </Door>
        );
      })}
      {/* the strip itself, tucked behind the front edge so you see the light
          on the worktop and not the diode */}
      <mesh position={[0, BOTTOM - 0.006, D / 2 - 0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[length - 0.08, 0.02]} />
        <meshBasicMaterial color="#ffd9a0" />
      </mesh>
    </group>
  );
}

/** The oven, under the hob. Sits in a bay of the run, so it is placed as a
 *  child of it in the run's own frame. */
/** The oven's front, in its bay's frame. KitchenRun keeps its joinery off this
 *  much of the "oven" bay, or a panel stands in front of the cavity. */
export const OVEN = { w: 0.6, h: 0.59, y: 0.24, z: 0.3 };

let rack: THREE.CanvasTexture | null = null;

/** A wire shelf as an alpha grid: one plane per rack rather than a mesh per bar. */
function rackTexture(): THREE.CanvasTexture {
  if (rack) return rack;
  const n = 128;
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const x = c.getContext("2d")!;
  x.strokeStyle = "#fff";
  x.lineWidth = 3;
  x.strokeRect(2, 2, n - 4, n - 4);
  for (let i = 1; i < 9; i++) {
    const p = (i * n) / 9;
    x.beginPath();
    x.moveTo(p, 0);
    x.lineTo(p, n);
    x.stroke();
  }
  rack = new THREE.CanvasTexture(c);
  return rack;
}

export function Oven({ position }: { position: [number, number, number] }) {
  const txt = text[useRoomLang()];
  const { w: W, h: H, y: Y, z: Z } = OVEN;
  /** The cavity: inside the face frame, and set back so its mouth meets it. */
  const CW = W - 0.06;
  const CH = H - 0.09;
  const CD = 0.5;
  const CZ = 0.04;
  const cy = Y + H / 2;
  const lower = cy - 0.1;

  return (
    <group position={position}>
      <group position={[0, cy, CZ]}>
        <OpenBox
          width={CW}
          height={CH}
          depth={CD}
          material={<meshStandardMaterial color="#25262a" roughness={0.55} metalness={0.15} />}
        />
      </group>

      {/* the face frame round the cavity, which the door closes on */}
      {([
        [0, Y + H - 0.0225, W, 0.045],
        [0, Y + 0.0225, W, 0.045],
        [-(W - 0.03) / 2, cy, 0.03, H],
        [(W - 0.03) / 2, cy, 0.03, H],
      ] as const).map(([fx, fy, fw, fh]) => (
        <mesh key={`${fx},${fy}`} position={[fx, fy, Z - 0.008]}>
          <boxGeometry args={[fw, fh, 0.012]} />
          <meshStandardMaterial color="#141516" roughness={0.35} metalness={0.4} />
        </mesh>
      ))}

      {/* two wire racks, and a tray on the lower one */}
      {[lower, cy + 0.08].map((ry) => (
        <mesh key={ry} position={[0, ry, CZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[CW - 0.02, CD - 0.04]} />
          <meshStandardMaterial
            color="#9aa0a5"
            roughness={0.35}
            metalness={0.8}
            alphaMap={rackTexture()}
            alphaTest={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
        <MyStuff>
          <group userData={MERGE_STATIC}>
      <RoundedBox position={[0, lower + 0.012, CZ]} args={[CW - 0.08, 0.02, CD - 0.1]} radius={0.004} smoothness={3}>
        <meshStandardMaterial color="#1f2023" roughness={0.4} metalness={0.4} />
      </RoundedBox>
          </group>
        </MyStuff>

      {/* the fan cover on the back wall, and the lamp in the top corner */}
      <mesh position={[0, cy, CZ - CD / 2 + 0.003]}>
        <circleGeometry args={[0.11, 32]} />
        <meshStandardMaterial color="#44474b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0, cy, CZ - CD / 2 + 0.004]}>
        <ringGeometry args={[0.03, 0.045, 24]} />
        <meshStandardMaterial color="#16171a" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[-CW / 2 + 0.002, cy + CH / 2 - 0.06, CZ - 0.12]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.035, 0.035]} />
        <meshBasicMaterial color="#ffd9a0" />
      </mesh>

      {/* The door drops forward off its bottom edge, the way an oven does and
          nothing else in the flat. */}
      <Door label={txt.oven} pivot={[0, Y, Z]} axis="x" angle={1.5}>
        <mesh position={[0, Y + H / 2, Z + 0.008]} castShadow>
          <boxGeometry args={[W, H, 0.018]} />
          <meshStandardMaterial color="#141516" roughness={0.3} metalness={0.4} />
        </mesh>
        {/* glass, inset, so the door reads as a frame around a window */}
        <mesh position={[0, Y + H / 2 - 0.05, Z + 0.018]}>
          <planeGeometry args={[W - 0.07, H - 0.19]} />
          <meshStandardMaterial color="#0b0c0d" roughness={0.14} metalness={0.6} envMapIntensity={1.3} />
        </mesh>
        {/* the clock, the only lit thing below worktop height */}
        <mesh position={[0.03, Y + H - 0.075, Z + 0.019]}>
          <planeGeometry args={[0.11, 0.022]} />
          <meshBasicMaterial color="#c8d6cb" />
        </mesh>
        {/* handle bar across the top of the door */}
        <mesh position={[0, Y + H - 0.02, Z + 0.04]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, W - 0.04, 12]} />
          <meshStandardMaterial color="#8d9298" roughness={0.3} metalness={0.85} />
        </mesh>
      </Door>
    </group>
  );
}

/** The extractor, a slim hood slung under the wall units over the hob. */
export function Extractor({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0]} castShadow>
        <boxGeometry args={[0.6, 0.055, 0.3]} />
        <meshStandardMaterial color="#141516" roughness={0.36} metalness={0.5} />
      </mesh>
      <mesh position={[0, -0.03, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.5, 0.2]} />
        <meshStandardMaterial color="#0d0e0f" roughness={0.5} metalness={0.6} />
      </mesh>
    </group>
  );
}

/** The microwave at the far end of the worktop. */
export function Microwave({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const txt = text[useRoomLang()];
  const W = 0.46;
  const H = 0.27;
  const D = 0.34;

  /* Split at the fascia: the control section stays solid and the oven section
     is a box you can see into, which is also how the appliance is built. */
  const CAV = 0.31;
  const [open, setOpen] = useState(false);

  return (
    <group position={position} rotation={rotation}>
      <RoundedBox
        position={[W / 2 - (W - CAV) / 2, H / 2, 0]}
        args={[W - CAV, H, D]}
        radius={0.008}
        smoothness={3}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#7c7668" roughness={0.5} metalness={0.06} />
      </RoundedBox>
      <group position={[-W / 2 + CAV / 2, H / 2, 0]}>
        <OpenBox
          width={CAV}
          height={H}
          depth={D}
          material={<meshStandardMaterial color="#7c7668" roughness={0.5} metalness={0.06} />}
        />
      </group>
      {/* The turntable carries a town, turning while the door is open. */}
      <MicroTown position={[-W / 2 + CAV / 2, 0.012, 0]} running={open} />

      <Door label={txt.microwave} pivot={[-W / 2, H / 2, D / 2]} angle={-1.9} onToggle={setOpen}>
        <mesh position={[-W / 2 + CAV / 2, H / 2, D / 2 + 0.008]} castShadow>
          <boxGeometry args={[CAV, H - 0.01, 0.016]} />
          <meshStandardMaterial color="#7c7668" roughness={0.5} metalness={0.06} />
        </mesh>
        <mesh position={[-W / 2 + CAV / 2, H / 2, D / 2 + 0.017]}>
          <planeGeometry args={[CAV - 0.06, H - 0.06]} />
          <meshStandardMaterial color="#17181a" roughness={0.22} metalness={0.55} />
        </mesh>
        {/* the pull, on the door's free edge so it swings with it */}
        <mesh position={[-W / 2 + CAV - 0.025, H / 2, D / 2 + 0.03]} castShadow>
          <boxGeometry args={[0.014, H - 0.09, 0.02]} />
          <meshStandardMaterial color="#5f5a4f" roughness={0.45} metalness={0.2} />
        </mesh>
      </Door>

      {/* the feet it stands on, filling the gap down to the worktop */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 0.03), -0.002, sz * (D / 2 - 0.03)]}>
            <cylinderGeometry args={[0.008, 0.008, 0.004, 10]} />
            <meshStandardMaterial color="#1d1e20" roughness={0.8} />
          </mesh>
        )),
      )}

      {/* the control strip: a display over a pad of buttons */}
      <mesh position={[W / 2 - (W - CAV) / 2, H - 0.05, D / 2 + 0.001]}>
        <planeGeometry args={[0.1, 0.03]} />
        <meshStandardMaterial color="#0f1011" roughness={0.3} metalness={0.3} />
      </mesh>
      <mesh position={[W / 2 - (W - CAV) / 2, H - 0.05, D / 2 + 0.002]}>
        <planeGeometry args={[0.05, 0.012]} />
        <meshBasicMaterial color="#e8a23a" />
      </mesh>
      {[0, 1, 2].flatMap((r) =>
        [-1, 1].map((c) => (
          <mesh
            key={`${r}${c}`}
            position={[W / 2 - (W - CAV) / 2 + c * 0.025, H - 0.11 - r * 0.035, D / 2 + 0.002]}
          >
            <planeGeometry args={[0.035, 0.022]} />
            <meshStandardMaterial color="#5f5a4f" roughness={0.5} metalness={0.1} />
          </mesh>
        )),
      )}
    </group>
  );
}

/** The hole the bowl needs in the worktop. The run cuts it and the sink fills
 *  it, so the two read the size from here rather than from each other. */
export const SINK_HOLE = { w: 0.42, d: 0.36 };

/**
 * A single-bowl inset sink and its mixer.
 *
 * The bowl is a real well hung through the worktop, not a dark rectangle laid
 * on it — which is what this was, and it read as a doormat. Everything else on
 * a counter sits on the top; a sink is the one thing that goes through it, and
 * nothing about it works until the hole is real.
 */
export function Sink({ position }: { position: [number, number, number] }) {
  const txt = text[useRoomLang()];
  /** The oak's top face. The steel rim sits a hair over it the way a
   *  top-mounted sink does: flush would share a plane with the wood it laps
   *  onto, and a shared plane flickers. */
  const TOP = 0.9015;
  const DEEP = 0.15;
  /** How far the rim laps onto the oak on each side. */
  const LAP = 0.012;
  const RIM = 0.022;

  const steel = (
    <meshStandardMaterial
      color="#979ea4"
      roughness={0.34}
      metalness={0.6}
      envMapIntensity={1.3}
    />
  );
  const tap = <meshStandardMaterial {...TAP} />;
  const [on, setOn] = useState(false);

  return (
    <group position={position}>
      {/* The well. `OpenBox` is a box short one face with a lip around the
          opening, which is a sink: five steel walls and a rolled rim. */}
      <group position={[0, TOP - DEEP / 2, 0]}>
        <OpenBox
          width={SINK_HOLE.w + LAP * 2}
          height={DEEP}
          depth={SINK_HOLE.d + LAP * 2}
          thickness={RIM}
          face="py"
          material={steel}
        />
      </group>

      {/* waste, off centre toward the back the way a single bowl's is */}
      <mesh position={[0, TOP - DEEP + 0.003, -0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.03, 20]} />
        <meshStandardMaterial color="#16191b" roughness={0.55} metalness={0.5} />
      </mesh>

      {/* Mixer on the back rail: a column, a half-round gooseneck and a nozzle
          over the bowl. The arc is a half torus turned into the run's z, so
          its two ends land on the column and on the nozzle without either
          having to be aimed by hand. */}
      <Interactive
        label={txt.kitchenTap}
        verb={on ? txt.turnOff : txt.runTap}
        onActivate={() => setOn((o) => !o)}
      >
        <group userData={MERGE_STATIC}>
          <mesh position={[0, 0.98, -0.24]} castShadow>
            <cylinderGeometry args={[0.019, 0.022, 0.16, 14]} />
            {tap}
          </mesh>
          <mesh position={[0, 1.06, -0.15]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.09, 0.016, 10, 28, Math.PI]} />
            {tap}
          </mesh>
          <mesh position={[0, 1.03, -0.06]}>
            <cylinderGeometry args={[0.016, 0.016, 0.06, 12]} />
            {tap}
          </mesh>
          <mesh position={[0, 0.996, -0.06]}>
            <cylinderGeometry args={[0.019, 0.019, 0.012, 12]} />
            <meshStandardMaterial color="#6f757a" roughness={0.5} metalness={0.7} />
          </mesh>
        </group>
        {/* The lever, off the side of the column. Turned down with the tap: it
            is the one part that says which way the mixer is set, and a lever
            that never moves gives the whole fitting away. */}
        <mesh position={[0.045, 1.055, -0.24]} rotation={[0, 0, on ? 0.5 : -0.35]}>
          <cylinderGeometry args={[0.008, 0.009, 0.075, 10]} />
          {tap}
        </mesh>
      </Interactive>

      {on && (
        <group position={[0, 0.99, -0.06]}>
          <Water radius={0.009} height={0.99 - (TOP - DEEP) - 0.004} />
        </group>
      )}
    </group>
  );
}

export function Hob({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.895, 0]} receiveShadow>
        <boxGeometry args={[0.58, 0.012, 0.5]} />
        <meshStandardMaterial color="#101113" roughness={0.18} metalness={0.4} envMapIntensity={1.2} />
      </mesh>
      {[
        [-0.14, -0.11],
        [0.14, -0.11],
        [-0.14, 0.12],
        [0.14, 0.12],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.902, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.065, 0.072, 32]} />
          <meshBasicMaterial color="#3a3d41" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
