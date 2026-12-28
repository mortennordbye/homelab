"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { PAINT, lightWood } from "@/components/materials/paint";
import { Door, Drawer, OpenBox } from "../openable";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { COLUMN_TOP, PANS, drawerStock, underSink, wallStock } from "../stock/cupboards";
import { FREEZER_STOCK, FRIDGE_DOOR_STOCK, FRIDGE_STOCK, glassShelf } from "../stock/fridge";
import { CUPBOARD } from "../StaticMerge";
import { Stock } from "../stock/Stock";
import { OVEN } from "./Oven";
import { BLACK, STEEL, VOID, brushed, frame } from "./parts";
import { DOOR_OPEN } from "./shared";

export { Microwave } from "./Microwave";
export { Extractor, Hob, OVEN, Oven } from "./Oven";
export { SINK_HOLE, Sink } from "./Sink";

/** The kitchen's joinery: the two unit runs, the fridge column and the wall
 *  units. The appliances have files of their own. */

const text: Dict<{
  cupboard: string;
  drawer: string;
  column: Record<string, string>;
}> = {
  en: {
    cupboard: "the cupboard",
    drawer: "the drawer",
    column: { "the freezer": "the freezer", "the fridge": "the fridge", "the cupboard": "the cupboard" },
  },
  no: {
    cupboard: "skapet",
    drawer: "skuffen",
    column: { "the freezer": "fryseren", "the fridge": "kjøleskapet", "the cupboard": "skapet" },
  },
};

/** The eased edge on every front, which is what catches the light at a gap. */
const EASED = { radius: 0.0022, smoothness: 2 } as const;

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
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  thickness: number;
  /** The uncut top this piece was taken out of: centre z, and both extents. */
  span: { z: number; w: number; d: number };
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
      <meshStandardMaterial {...lightWood("lightOak", [1, 2], false, 0.5)} metalness={0} />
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
}: {
  y: number;
  z: number;
  w: number;
  d: number;
  thickness: number;
  cutout?: { x: number; w: number; d: number };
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
        <meshStandardMaterial {...lightWood("lightOak", [1, 2], false, 0.5)} metalness={0} />
      </RoundedBox>
    );
  }

  const span = { z, w, d };
  const [x0, x1] = [cutout.x - cutout.w / 2, cutout.x + cutout.w / 2];
  const [z0, z1] = [-cutout.d / 2, cutout.d / 2];
  const [back, front] = [z - d / 2, z + d / 2];
  const slice = { y, thickness, span };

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
  doors = 3,
  bays = {},
  cutout,
  topDrop = 0,
  children,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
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
    <group position={position} rotation={rotation} userData={CUPBOARD}>
      {/* plinth, set back so the units read as standing off the floor */}
      <mesh position={[0, PLINTH / 2, -0.03]} receiveShadow>
        <boxGeometry args={[length, PLINTH, D - 0.06]} />
        <meshStandardMaterial color={PAINT.kitchen} roughness={0.8} metalness={0} />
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
          material={<meshStandardMaterial color={PAINT.kitchen} roughness={0.7} metalness={0} />}
        />
      </group>
      {/* A partition at every bay boundary, as each unit is its own box.
          Without them an open door looks straight along the inside of the run. */}
      {Array.from({ length: doors - 1 }, (_, k) => (
        <mesh key={k} position={[-length / 2 + w * (k + 1), PLINTH + bodyH / 2, -0.01]} receiveShadow>
          <boxGeometry args={[0.018, bodyH - 0.004, D - 0.02]} />
          <meshStandardMaterial color={PAINT.kitchen} roughness={0.7} metalness={0} />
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
                <RoundedBox key={y0} position={[x, (y0 + y1) / 2, D / 2 + 0.004]} castShadow args={[w - 0.016, y1 - y0, 0.018]} {...EASED}>
                  <meshStandardMaterial color={PAINT.kitchen} roughness={0.62} metalness={0} />
                </RoundedBox>
              ))}
            </group>
          );
        }

        if (kind) {
          /* A full-height front. Drawn as one panel rather than a stack of
             dummy drawer fronts: reveals promising drawers that cannot open
             are what made the tank bay read as broken. */
          const slab = (
            <RoundedBox position={[x, PLINTH + bodyH / 2, D / 2 + 0.004]} castShadow args={[w - 0.016, bodyH - 0.012, 0.018]} {...EASED}>
              <meshStandardMaterial color={PAINT.kitchen} roughness={0.62} metalness={0} />
            </RoundedBox>
          );
          const outlet = cutout && cutout.x - x;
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
                <Stock items={outlet !== undefined && Math.abs(outlet) < w / 2 ? underSink(outlet) : PANS} />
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
            <RoundedBox position={[x, y, D / 2 + 0.004]} castShadow args={[w - 0.016, h, 0.018]} {...EASED}>
              <meshStandardMaterial color={PAINT.kitchen} roughness={0.62} metalness={0} />
            </RoundedBox>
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
                  material={<meshStandardMaterial color={PAINT.kitchen} roughness={0.85} metalness={0} />}
                />
                <group position={[0, -trayH / 2 + 0.002, 0]}>
                  <Stock items={drawerStock(i, j)} />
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
  door,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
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
    { y0: PLINTH, h: 0.66, label: "the freezer", shelves: [0.33], stock: FREEZER_STOCK },
    { y0: 0.78, h: 1.28, label: "the fridge", shelves: [0.42, 0.86], stock: FRIDGE_STOCK },
    { y0: 2.08, h: 0.34, label: "the cupboard", shelves: [], stock: COLUMN_TOP },
  ];

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, PLINTH / 2, 0]} receiveShadow>
        <boxGeometry args={[W, PLINTH, D]} />
        <meshStandardMaterial color={PAINT.kitchen} roughness={0.72} metalness={0} />
      </mesh>

      {BAYS.map(({ y0, h, label, shelves, stock }) => (
        <group key={y0} position={[0, y0, 0]} userData={CUPBOARD}>
          <group position={[0, h / 2, 0]}>
            <OpenBox
              width={W}
              height={h}
              depth={D}
              material={<meshStandardMaterial color={PAINT.kitchen} roughness={0.72} metalness={0} />}
            />
          </group>
          {/* Short of the door, or the fridge door's bins close through them. */}
          <Stock items={[...stock, ...shelves.map((y) => ({ model: glassShelf(), at: [0, y, -0.065] as [number, number, number] }))]} />
          {/* All three hinge the same side, as one appliance does. */}
          <Door label={txt.column[label]} pivot={[-W / 2, h / 2, D / 2]} angle={-DOOR_OPEN}>
            <RoundedBox position={[0, h / 2, D / 2 + 0.005]} castShadow args={[W - 0.016, h - 0.014, 0.018]} {...EASED}>
              <meshStandardMaterial color={PAINT.kitchen} roughness={0.6} metalness={0} />
            </RoundedBox>
            {/* the magnetic seal, just behind the front and inside its edge */}
            <mesh geometry={frame(W - 0.042, h - 0.04, 0.006, 0.014, 0.008, 0.003)} position={[0, h / 2, D / 2 - 0.003]} rotation={[0, Math.PI, 0]}>
              <meshStandardMaterial color="#8d8c87" roughness={0.8} metalness={0} />
            </mesh>
            {/* the bins on its inside face, which swing out with it */}
            {label === "the fridge" && <Stock items={FRIDGE_DOOR_STOCK} />}
            {/* Only the fridge door carries anything: the freezer under it is
                too low to read and the cupboard over it too high. */}
            {door && label === "the fridge" && (
              <group position={[0, h / 2, D / 2 + 0.0145]}>{door}</group>
            )}
          </Door>
        </group>
      ))}

      {/* the compressor grille at the plinth, the one vent on the whole run */}
      <group position={[0, PLINTH / 2, D / 2 + 0.002]}>
        <mesh>
          <planeGeometry args={[W - 0.12, PLINTH - 0.04]} />
          <meshStandardMaterial {...VOID} />
        </mesh>
        <mesh geometry={frame(W - 0.108, PLINTH - 0.028, 0.004, 0.008, 0.006, 0.0015)}>
          <meshStandardMaterial {...BLACK} />
        </mesh>
        {[-2, -1, 0, 1, 2].map((i) => (
          <mesh key={i} position={[0, i * 0.0105, 0.003]} rotation={[0.6, 0, 0]}>
            <boxGeometry args={[W - 0.122, 0.0015, 0.006]} />
            <meshStandardMaterial {...BLACK} />
          </mesh>
        ))}
      </group>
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
  doors = 3,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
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
    <group position={position} rotation={rotation} userData={CUPBOARD}>
      <group position={[0, BOTTOM + H / 2, 0]}>
        <OpenBox
          width={length}
          height={H}
          depth={D}
          material={<meshStandardMaterial color={PAINT.kitchen} roughness={0.72} metalness={0} />}
        />
      </group>

      {/* one shelf, which is what a 0.35m wall unit holds */}
      <mesh position={[0, BOTTOM + H / 2, -0.008]} receiveShadow>
        <boxGeometry args={[length - 0.04, 0.016, D - 0.05]} />
        <meshStandardMaterial color={PAINT.kitchen} roughness={0.8} metalness={0} />
      </mesh>
      {/* a partition between each pair of doors, for the reason KitchenRun has them */}
      {Array.from({ length: doors - 1 }, (_, k) => (
        <mesh key={k} position={[-length / 2 + (length / doors) * (k + 1), BOTTOM + H / 2, -0.01]} receiveShadow>
          <boxGeometry args={[0.016, H - 0.004, D - 0.02]} />
          <meshStandardMaterial color={PAINT.kitchen} roughness={0.72} metalness={0} />
        </mesh>
      ))}
      <Stock items={stock} />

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
            <RoundedBox position={[cx, BOTTOM + H / 2, D / 2 + 0.005]} castShadow args={[w - 0.016, H - 0.016, 0.018]} {...EASED}>
              <meshStandardMaterial color={PAINT.kitchen} roughness={0.6} metalness={0} />
            </RoundedBox>
          </Door>
        );
      })}
      {/* the aluminium channel the strip is let into */}
      <mesh geometry={frame(length - 0.06, 0.034, 0.002, 0.006, 0.008, 0.001)} position={[0, BOTTOM - 0.001, D / 2 - 0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial {...STEEL} map={brushed()} />
      </mesh>
      {/* the strip itself, tucked behind the front edge so you see the light
          on the worktop and not the diode */}
      <mesh position={[0, BOTTOM - 0.006, D / 2 - 0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[length - 0.08, 0.02]} />
        <meshBasicMaterial color="#ffd9a0" />
      </mesh>
    </group>
  );
}
