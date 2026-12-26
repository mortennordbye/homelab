"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Door, Drawer, OpenBox } from "../openable";
import { Interactive } from "../interaction";
import { LiveMirror } from "../Mirror";
import { MERGE_STATIC, NO_MERGE } from "../StaticMerge";
import { DancingCat } from "../Cat";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { Items, MyStuff, MIRROR_CABINET, VANITY_LOW, VANITY_TOP } from "../Contents";
import { TAP, Water } from "./shared";
import { Tiled } from "./tiles";

/** The bathroom: sanitaryware, the shower, the wall cabinet and the washing machine. */

const text: Dict<{
  drawer: string;
  basinTap: string;
  turnOff: string;
  runTap: string;
  turnOn: string;
  flushPlate: string;
  flush: string;
  toiletLid: string;
  mirrorCabinet: string;
  showerDoor: string;
  shower: string;
  washingMachine: string;
}> = {
  en: {
    drawer: "the drawer",
    basinTap: "the basin tap",
    turnOff: "turn it off",
    runTap: "run the tap",
    turnOn: "turn it on",
    flushPlate: "the flush plate",
    flush: "flush",
    toiletLid: "the toilet lid",
    mirrorCabinet: "the mirror cabinet",
    showerDoor: "the shower door",
    shower: "the shower",
    washingMachine: "the washing machine",
  },
  no: {
    drawer: "skuffen",
    basinTap: "servantkranen",
    turnOff: "skru av",
    runTap: "skru på vannet",
    turnOn: "skru på",
    flushPlate: "spyleknappen",
    flush: "skylle ned",
    toiletLid: "toalettlokket",
    mirrorCabinet: "speilskapet",
    showerDoor: "dusjdøra",
    shower: "dusjen",
    washingMachine: "vaskemaskinen",
  },
};

/** Sanitaryware. Porcelain is the one place white belongs in the flat, and it
 *  is kept warm rather than pure so it does not read as a light leak. */
const PORCELAIN = { color: "#ddd8cd", roughness: 0.28, metalness: 0.04 };

/**
 * The wall-hung WC and the duct it hangs on, as one piece: in the real bathroom
 * the cistern is buried in the boxing and the only thing on the wall is the
 * flush plate, so a separate exposed cistern would be modelling a different
 * toilet.
 *
 * The pan is an open tapered tube rather than a rounded box with a ring drawn
 * on it. A box cannot have a bowl: its top face is exactly where the water
 * should be and everything under it is buried, which is the same trap the two
 * sinks were in. A tube is double-sided, so the one surface is the porcelain
 * you see from outside and the bowl you see from above.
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
  /** Boxing height, 4mm short of the ceiling so the two never share a plane,
   *  and the plate on it. The plate has to clear a raised lid:
   *  standing up, the lid reaches 1.0, and a plate at the old 0.92 was behind
   *  it — you could open the toilet or flush it, never both. */
  const DUCT_H = 2.496;
  const PLATE_Y = 1.09;

  /** Pan: rim height, how far it stands off the wall, and the squash that
   *  turns the tube's circle into the ellipse a pan actually is. */
  const RIM = 0.5;
  const PAN_Z = 0.245;
  const OVAL = 1.3;
  const R_TOP = 0.175;
  const R_LOW = 0.112;
  const PAN_H = 0.24;
  /** Resting water line, a little under half way down the bowl. */
  const WATER = 0.395;

  const porcelain = <meshStandardMaterial {...PORCELAIN} />;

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

      {/* Flush plate: a plate and the two buttons on it, which is the pair
          every cistern buried in a wall here has. */}
      <Interactive
        label={txt.flushPlate}
        verb={txt.flush}
        onActivate={() => {
          phase.current = 0;
        }}
      >
        <mesh position={[0, PLATE_Y, 0.007]}>
          <boxGeometry args={[0.2, 0.14, 0.012]} />
          <meshStandardMaterial {...PORCELAIN} roughness={0.34} />
        </mesh>
        {([[-0.045, 0.05], [0.045, 0.036]] as const).map(([x, w]) => (
          <mesh key={x} position={[x, PLATE_Y, 0.013]}>
            <boxGeometry args={[w, 0.09, 0.006]} />
            <meshStandardMaterial color="#c9c3b7" roughness={0.42} metalness={0.1} />
          </mesh>
        ))}
      </Interactive>

      {/* The collar between the duct and the pan, which is what makes it read
          as hung off the wall rather than standing clear of it. */}
      <RoundedBox
        position={[0, RIM - 0.075, 0.055]}
        args={[0.25, 0.16, 0.14]}
        radius={0.05}
        smoothness={3}
        castShadow
      >
        {porcelain}
      </RoundedBox>

      <group position={[0, 0, PAN_Z]} scale={[1, 1, OVAL]}>
        {/* the pan itself: outside and bowl in one double-sided surface */}
        <mesh position={[0, RIM - PAN_H / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[R_TOP, R_LOW, PAN_H, 26, 1, true]} />
          <meshStandardMaterial {...PORCELAIN} side={THREE.DoubleSide} />
        </mesh>
        {/* the rim, capping an edge that is otherwise a paper thickness */}
        <mesh position={[0, RIM, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R_TOP, 0.009, 8, 26]} />
          {porcelain}
        </mesh>
        {/* the trap under it, closed off */}
        <mesh position={[0, RIM - PAN_H, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[R_LOW, 20]} />
          <meshStandardMaterial color="#8f897c" roughness={0.5} />
        </mesh>

        <mesh ref={water} position={[0, WATER, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={NO_MERGE}>
          <circleGeometry args={[0.146, 24]} />
          <meshStandardMaterial
            color="#7f8f96"
            roughness={0.08}
            metalness={0.2}
            transparent
            opacity={0.86}
            envMapIntensity={1.6}
          />
        </mesh>
        {/* Only while it is flushing: the pull of the water going round. */}
        <mesh
          ref={swirl}
          visible={false}
          position={[0, WATER + 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.05, 0.135, 22, 1, 0, Math.PI * 1.35]} />
          <meshBasicMaterial color="#dceaf0" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>

        {/* the seat, sat on the rim */}
        <mesh position={[0, RIM + 0.023, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.148, 0.023, 8, 28]} />
          <meshStandardMaterial {...PORCELAIN} roughness={0.34} />
        </mesh>
      </group>

      {/* The lid, hinged at the back the way one is. An oval off the pan's own
          radius and squash, not a rounded box: a lid is cut to the china under
          it, and a rectangle laid over an oval pan overhangs it on all four
          corners.

          It stops a few degrees past upright — far enough to stay there,
          not so far that its top edge swings back inside the boxing. */}
      <Door label={txt.toiletLid} pivot={[0, RIM + 0.05, 0.03]} axis="x" angle={-1.62}>
        <group position={[0, RIM + 0.05, PAN_Z]} scale={[1, 1, OVAL]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[R_TOP + 0.004, R_TOP + 0.008, 0.022, 26]} />
            <meshStandardMaterial {...PORCELAIN} roughness={0.32} />
          </mesh>
        </group>
      </Door>
    </group>
  );
}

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
  const H = 0.85;
  const D = 0.35;
  const PLINTH = 0.08;
  /** Counter face, and the basin standing on it. */
  const TOP = H + 0.1;
  const BOWL = 0.12;
  const RIM = TOP + BOWL;
  /** Where the spout hangs, and the floor of the well under it. */
  const SPOUT = { x: 0.06, y: RIM + 0.07, z: 0.2 };
  const FLOOR = TOP + 0.016;

  const tap = <meshStandardMaterial {...TAP} />;
  const [on, setOn] = useState(false);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, PLINTH / 2, D / 2 - 0.02]} receiveShadow>
        <boxGeometry args={[length, PLINTH, D - 0.04]} />
        <meshStandardMaterial color="#3a352f" roughness={0.8} metalness={0} />
      </mesh>
      <group position={[0, PLINTH + (H - PLINTH) / 2, D / 2]}>
        <OpenBox
          width={length}
          height={H - PLINTH}
          depth={D}
          material={<meshStandardMaterial {...PORCELAIN} roughness={0.5} />}
        />
      </group>

      {/* two drawers, split by a shadow gap and no handle, as fitted */}
      {[0.3, 0.72].map((f) => {
        const h = (H - PLINTH) * 0.4 - 0.012;
        const y = PLINTH + (H - PLINTH) * f;
        const trayH = Math.min(h - 0.03, 0.17);
        return (
          <Drawer key={f} label={txt.drawer} to={[0, 0, 0.22]}>
            <mesh position={[0, y, D + 0.004]} castShadow>
              <boxGeometry args={[length - 0.014, h, 0.016]} />
              <meshStandardMaterial {...PORCELAIN} roughness={0.42} />
            </mesh>
            <group position={[0, y + h / 2 - 0.012 - trayH / 2, D - 0.165]}>
              <OpenBox
                width={length - 0.05}
                height={trayH}
                depth={D - 0.06}
                face="py"
                material={<meshStandardMaterial color="#6d6656" roughness={0.8} metalness={0} />}
              />
              <group position={[0, -trayH / 2 + 0.002, 0]}>
                <Items items={f > 0.5 ? VANITY_TOP : VANITY_LOW} />
              </group>
            </group>
          </Drawer>
        );
      })}

      {/* the top, with the bowl sunk into it */}
      <RoundedBox position={[0, H + 0.05, D / 2]} args={[length + 0.02, 0.1, D + 0.02]} radius={0.012} smoothness={3} receiveShadow>
        <meshStandardMaterial {...PORCELAIN} roughness={0.28} />
      </RoundedBox>
      {/* A basin standing on the slab, not sunk into it. Sunk would mean
          cutting the top into four the way the kitchen worktop is cut, and a
          vanity this narrow gets a countertop bowl anyway — which is the one
          way the well can be real rather than painted on the stone. */}
      <group position={[SPOUT.x, TOP + BOWL / 2, SPOUT.z]}>
        <OpenBox
          width={0.42}
          height={BOWL}
          depth={0.24}
          thickness={0.016}
          face="py"
          material={<meshStandardMaterial {...PORCELAIN} roughness={0.24} />}
        />
      </group>
      <mesh position={[SPOUT.x, FLOOR + 0.002, SPOUT.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.014, 0.028, 18]} />
        <meshStandardMaterial color="#6f7478" roughness={0.3} metalness={0.8} side={THREE.DoubleSide} />
      </mesh>

      {/* The mixer, built as the kitchen's is so the two read as one flat's
          fittings: column, half-round gooseneck, nozzle. The arc's two ends
          land on the column and over the waste by construction. */}
      <Interactive
        label={txt.basinTap}
        verb={on ? txt.turnOff : txt.runTap}
        onActivate={() => setOn((o) => !o)}
      >
        <group userData={MERGE_STATIC}>
          <mesh position={[SPOUT.x, (TOP + SPOUT.y + 0.04) / 2, 0.045]} castShadow>
            <cylinderGeometry args={[0.015, 0.018, SPOUT.y + 0.04 - TOP, 14]} />
            {tap}
          </mesh>
          <mesh
            position={[SPOUT.x, SPOUT.y + 0.04, (0.045 + SPOUT.z) / 2]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <torusGeometry args={[(SPOUT.z - 0.045) / 2, 0.014, 10, 26, Math.PI]} />
            {tap}
          </mesh>
          <mesh position={[SPOUT.x, SPOUT.y + 0.018, SPOUT.z]}>
            <cylinderGeometry args={[0.014, 0.014, 0.05, 12]} />
            {tap}
          </mesh>
          <mesh position={[SPOUT.x, SPOUT.y - 0.004, SPOUT.z]}>
            <cylinderGeometry args={[0.016, 0.016, 0.01, 12]} />
            <meshStandardMaterial color="#6f757a" roughness={0.5} metalness={0.7} />
          </mesh>
        </group>
        <mesh
          position={[SPOUT.x + 0.04, SPOUT.y + 0.03, 0.045]}
          rotation={[0, 0, on ? 0.5 : -0.35]}
        >
          <cylinderGeometry args={[0.007, 0.008, 0.07, 10]} />
          {tap}
        </mesh>
      </Interactive>

      {on && (
        <group position={[SPOUT.x, SPOUT.y - 0.008, SPOUT.z]}>
          <Water radius={0.008} height={SPOUT.y - 0.008 - FLOOR} />
        </group>
      )}
    </group>
  );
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

  return (
    <group position={position} rotation={rotation}>
      <group position={[0, 0, (D - BURY) / 2]}>
        <OpenBox
          width={W}
          height={H}
          depth={D + BURY}
          material={<meshStandardMaterial {...PORCELAIN} roughness={0.5} />}
        />
      </group>
      {/* two shelves, which is what is behind a door this tall */}
      {[-0.11, 0.11].map((y) => (
        <mesh key={y} position={[0, y, D / 2 - 0.008]} receiveShadow>
          <boxGeometry args={[W - 0.03, 0.012, D - 0.03]} />
          <meshStandardMaterial {...PORCELAIN} roughness={0.6} />
        </mesh>
      ))}
      <Items items={MIRROR_CABINET} />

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
            <mesh position={[0, 0, D + 0.008]} castShadow>
              <boxGeometry args={[LEAF, H - 0.014, 0.016]} />
              <meshStandardMaterial {...PORCELAIN} roughness={0.38} />
            </mesh>
            {/* the glass, laid on the front and inset so the leaf keeps an edge */}
            <LiveMirror geometry={glass} position={[0, 0, D + 0.0175]} resolution={512} />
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
  const T = 0.01;
  const BURY = 0.02;
  const TRAY = 0.05;

  const steel = <meshStandardMaterial color="#8d9298" roughness={0.3} metalness={0.85} />;
  const [on, setOn] = useState(false);
  const glass = (
    <meshPhysicalMaterial
      color="#cfe0e4"
      transparent
      opacity={0.16}
      roughness={0.06}
      metalness={0}
      side={THREE.DoubleSide}
    />
  );

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[(S - BURY) / 2, TRAY / 2, (S - BURY) / 2]} receiveShadow>
        <boxGeometry args={[S + BURY, TRAY, S + BURY]} />
        <meshStandardMaterial {...PORCELAIN} />
      </mesh>

      <Tiled
        kind="showerFloor"
        size={[S - 0.04, S - 0.04]}
        position={[(S - 0.04) / 2, TRAY + 0.003, (S - 0.04) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
      />

      {/* The upstand, on the two open sides only: it is what keeps the water
          in, so it exists exactly where there is no wall to do the job. */}
      {([
        [[(S - BURY) / 2, TRAY + 0.02, S - 0.02], [S + BURY, 0.04, 0.04]],
        [[S - 0.02, TRAY + 0.02, (S - BURY) / 2], [0.04, 0.04, S + BURY]],
      ] as const).map(([p, a]) => (
        <mesh key={String(p)} position={p as [number, number, number]} receiveShadow>
          <boxGeometry args={a as [number, number, number]} />
          <meshStandardMaterial {...PORCELAIN} />
        </mesh>
      ))}

      {/* The fixed pane, on the side the washing machine stands against. */}
      <mesh position={[(S - T - BURY) / 2, TRAY + HEIGHT / 2, S - T / 2]}>
        <boxGeometry args={[S - T + BURY, HEIGHT, T]} />
        {glass}
      </mesh>

      {/* The door, on the only side of the enclosure with room in front of it.
          Hinged on the corner post nearest the WC, so it opens back across the
          room. Stopped at 63 degrees: the pan's nearest corner is 0.79m off
          this hinge against a 0.85m leaf, so anywhere between about 66 and 82
          degrees the outer edge is inside the china. */}
      <Door label={txt.showerDoor} pivot={[S, 0, 0]} angle={1.1}>
        <mesh position={[S - T / 2, TRAY + HEIGHT / 2, (S - BURY) / 2]}>
          <boxGeometry args={[T, HEIGHT, S + BURY]} />
          {glass}
        </mesh>
        {/* handle, on the outside of the swinging edge */}
        <mesh position={[S + 0.03, TRAY + HEIGHT / 2, S - 0.14]}>
          <boxGeometry args={[0.05, 0.22, 0.018]} />
          {steel}
        </mesh>
      </Door>

      {/* Head rails over each pane and a post at each exposed corner. Three
          posts, not four: the fourth corner is the one the walls make. */}
      {([
        [[S, TRAY + HEIGHT, (S - BURY) / 2], [0.016, 0.016, S + BURY]],
        [[(S - BURY) / 2, TRAY + HEIGHT, S], [S + BURY, 0.016, 0.016]],
      ] as const).map(([p, a]) => (
        <mesh key={String(p)} position={p as [number, number, number]}>
          <boxGeometry args={a as [number, number, number]} />
          {steel}
        </mesh>
      ))}
      {([[S, S], [S, 0], [0, S]] as const).map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, TRAY + HEIGHT / 2, z]}>
          <cylinderGeometry args={[0.014, 0.014, HEIGHT, 10]} />
          {steel}
        </mesh>
      ))}

      {/* riser in the corner: a rain head on the gooseneck, a handset below */}
      <Interactive
        label={txt.shower}
        verb={on ? txt.turnOff : txt.turnOn}
        onActivate={() => setOn((o) => !o)}
      >
        <mesh position={[0.11, 1.05, 0.11]}>
          <cylinderGeometry args={[0.014, 0.014, 1.9, 12]} />
          <meshStandardMaterial color="#8d9298" roughness={0.28} metalness={0.9} />
        </mesh>
        <mesh position={[0.26, 1.98, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.085, 0.085, 0.022, 20]} />
          {steel}
        </mesh>
        <mesh position={[0.17, 1.28, 0.17]} rotation={[0.5, -Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.048, 0.03, 0.05, 16]} />
          <meshStandardMaterial color="#8d9298" roughness={0.34} metalness={0.85} />
        </mesh>
      </Interactive>

      {/* Falls the full height of the enclosure. Thinner and fainter than a
          tap's: a rain head is a lot of small streams, and drawn at a tap's
          weight the column comes out looking solid. */}
      {on && (
        <group position={[0.26, 1.967, 0.26]}>
          <Water radius={0.078} height={1.967 - TRAY} spread={1.06} opacity={0.3} />
        </group>
      )}
    </group>
  );
}

/**
 * Two towels on chrome hooks.
 *
 * In the door reveal, on the left as you come in. The jamb there is the whole
 * 0.42m between the hall's built-in and the opening rather than the wall's
 * 0.10, so that side of the doorway is a deep nook — which is the only face in
 * the bathroom these belong on. They hang from one point each rather than
 * folded
 * over a rail: gathered to almost nothing at the hook and flaring as they
 * fall, which is the shape a towel on a hook actually makes and the reason a
 * rounded box does not read as one.
 *
 * Thin. A towel hanging free is a couple of centimetres front to back at the
 * top and not much more at the hem — the drape is a squashed taper, not a
 * slab.
 *
 * Origin at the wall face, local +z into the room.
 */
export function Towels({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const HOOK_Y = 1.62;
  /**
   * Across, length, hang, how far it stands off the wall, colour. Two of each,
   * because a matching pair hung dead straight reads as one towel drawn twice.
   *
   * The colours are well under the ones they read as: the wall takes the
   * hall's lamp full on, and at a true linen and mid-grey both came back cream.
   *
   * The second is stepped forward because at this spacing the hems cross, and
   * two slabs sharing a plane z-fight into stripes — the same step the coats on
   * the hall rail are given.
   */
  const TOWELS: [number, number, number, number, string][] = [
    [-0.06, 0.97, 0.035, 0, "#8f8574"],
    [0.06, 0.88, -0.028, 0.026, "#4a4d50"],
  ];
  const chrome = (
    <meshStandardMaterial color="#b7bcc0" roughness={0.16} metalness={0.9} />
  );

  return (
    <group position={position} rotation={rotation}>
        <MyStuff>
          <group userData={MERGE_STATIC}>
      {TOWELS.map(([x, len, tilt, step, colour]) => (
        <group key={x} position={[x, 0, 0]} rotation={[0, 0, tilt]}>
          {/* the rose flat to the wall, then the peg off it */}
          <mesh position={[0, HOOK_Y, 0.007]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.023, 0.023, 0.014, 16]} />
            {chrome}
          </mesh>
          {/* A straight peg, not a J. Long enough that both towels find it:
              the stepped one hangs further out along the same length. */}
          <mesh position={[0, HOOK_Y, 0.042]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.007, 0.007, 0.075, 10]} />
            {chrome}
          </mesh>

          {/* The drape. A taper squashed on z: 90mm across and 20mm deep where
              the hook has it, 300mm across and 60mm deep at the hem.

              Leaned off the wall about the hook, not about the group's origin
              — that sits on the floor, and a few degrees there swings the whole
              towel back through the wall it hangs on. */}
          <group position={[0, HOOK_Y - 0.021, 0.04 + step]} rotation={[-0.07, 0, 0]}>
            <group position={[0, -len / 2, 0]} scale={[1, 1, 0.2]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.045, 0.15, len, 8, 1]} />
                <meshStandardMaterial color={colour} roughness={0.96} metalness={0} />
              </mesh>
            </group>
          </group>
          {/* The loop it hangs by. A torus lies in xy as it comes, which is
              already the plane across the peg — turned flat it read as a ring
              lying on nothing and left the towel hanging in mid-air under it. */}
          <mesh position={[0, HOOK_Y, 0.04 + step]}>
            <torusGeometry args={[0.021, 0.0045, 6, 16]} />
            <meshStandardMaterial color={colour} roughness={0.96} metalness={0} />
          </mesh>
        </group>
      ))}
          </group>
        </MyStuff>
    </group>
  );
}

/** The mat on the bathroom floor, the one soft thing in a tiled room. */
export function BathMat({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox position={[0, 0.011, 0]} args={[0.5, 0.022, 0.9]} radius={0.008} smoothness={3} receiveShadow>
        <meshStandardMaterial color="#6d6252" roughness={0.98} metalness={0} />
      </RoundedBox>
    </group>
  );
}

/** The washing machine the plan marks VM. */
export function WashingMachine({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const txt = text[useRoomLang()];
  /* The front, with the porthole cut out of it. A solid front and a disc drawn
     on top would leave nothing for the door to open onto. */
  const front = useMemo(() => {
    const outline = new THREE.Shape();
    outline.moveTo(-0.3, -0.42);
    outline.lineTo(0.3, -0.42);
    outline.lineTo(0.3, 0.42);
    outline.lineTo(-0.3, 0.42);
    outline.holes.push(new THREE.Path().absarc(0, 0.02, 0.19, 0, Math.PI * 2, true));
    return new THREE.ShapeGeometry(outline);
  }, []);
  const [open, setOpen] = useState(false);

  return (
    <group position={position} rotation={rotation}>
      {/* 4mm up: a base on the floor plane flickers. */}
      <group position={[0, 0.424, 0]}>
        <OpenBox
          width={0.6}
          height={0.84}
          depth={0.6}
          material={<meshStandardMaterial color="#c8c9c6" roughness={0.42} metalness={0.12} />}
        />
      </group>
      <mesh geometry={front} position={[0, 0.42, 0.302]} castShadow>
        <meshStandardMaterial color="#c8c9c6" roughness={0.42} metalness={0.12} />
      </mesh>

      {/* the drum behind the porthole */}
      <mesh position={[0, 0.44, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.185, 0.185, 0.4, 24, 1, true]} />
        <meshStandardMaterial color="#40443f" roughness={0.35} metalness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.44, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.185, 0.185, 0.01, 24]} />
        <meshStandardMaterial color="#33372f" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Opens to a right angle and no further. Hinged away from the shower,
          whose corner post stands 0.3m off the machine's other side, and
          stopped before the hall's built-in, which comes through the wall
          behind it — past 90 degrees the leaf reaches both. */}
      {/* Only seen with the door open, and only then dancing. Just above the
          drum's floor (0.44 - 0.185), so his feet clear its curve. */}
      <DancingCat position={[0, 0.27, 0.13]} dancing={open} />
      <Door label={txt.washingMachine} pivot={[-0.21, 0.44, 0.3]} angle={-1.5} onToggle={setOpen}>
        <mesh position={[0, 0.44, 0.312]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.21, 0.21, 0.02, 28]} />
          <meshStandardMaterial color="#b4b6b3" roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.44, 0.318]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.155, 0.155, 0.012, 28]} />
          <meshPhysicalMaterial color="#1b1f22" roughness={0.08} metalness={0.3} envMapIntensity={1.4} />
        </mesh>
      </Door>

      {/* fascia */}
      <mesh position={[0, 0.76, 0.303]}>
        <boxGeometry args={[0.56, 0.09, 0.006]} />
        <meshStandardMaterial color="#2c2e30" roughness={0.5} />
      </mesh>
    </group>
  );
}
