"use client";

import * as THREE from "three";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { OAK } from "@/components/materials/oak";
import { cloth } from "@/components/materials/cloth";
import { useDarkOak } from "@/components/materials/darkOak";
import { PAINT, lightWood } from "@/components/materials/paint";
import type { Surface } from "@/components/materials/surface";
import { Interactive } from "../interaction";
import { MERGE_STATIC } from "../StaticMerge";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { MyStuff } from "../Contents";
import { lidBox } from "../stock/around";
import { basket } from "../stock/dry";
import { Stock } from "../stock/Stock";
import { BoundBook } from "./desktools";
import { once } from "./geo";
import { BLACK, frame, marks, plate } from "./parts";
import { Bin } from "./softgoods";

export { TaskChair, WALNUT, WoodChair } from "./Chairs";
export { WoodStove } from "./WoodStove";

/**
 * The living room, from the three pieces marked on the floor plan: the TV
 * bench on the west wall, the sofa facing it, and the desk in the south-west
 * corner (the desk lives in Room.tsx, where the monitors read its numbers).
 *
 * Everything is built at its real size in metres. Relative scale is what makes
 * a room believable; detail is not.
 */

const text: Dict<{
  remote: string;
  pickUp: string;
  pointAtTv: string;
}> = {
  en: {
    remote: "the remote",
    pickUp: "pick up",
    pointAtTv: "and point it at the TV",
  },
  no: {
    remote: "fjernkontrollen",
    pickUp: "ta opp",
    pointAtTv: "og rette den mot TV-en",
  },
};

/** Grain on a turned part: along its length, and round it. */
const TURNED_GRAIN: [number, number] = [0.4, 0.3];

/**
 * The sofa's dimensions. `length` and `depth` must match `MARKS.sofa`, and the
 * chaise's collision box in FirstPerson is built from the rest, so what you
 * walk into cannot drift from what is drawn.
 */
export const SOFA = { length: 2.1, depth: 0.9, arm: 0.13, armTop: 0.62, seatTop: 0.46, chaiseW: 0.62, chaiseExt: 0.6 };

/** Well darker than the photograph's olive: under the lamps and the filmic
 *  tone map, anything lighter renders as mustard. */
const CORD = "#3e4026";

const CORD_HI = "#45482d";

const LEG_WOOD = "#b38f62";

function Cord({ colour }: { colour: string }) {
  return (
    <meshStandardMaterial
      color={colour}
      roughness={0.95}
      metalness={0}
      {...cloth("cord")}
    />
  );
}

/**
 * The sofa, off the product photograph: olive corduroy, slim square arms,
 * three loose back cushions over one long seat cushion, and a chaise standing
 * out toward the TV at the window end, all on pale tapered legs.
 *
 * Origin on the floor at the middle of the main section. Local +z is the
 * front, and the chaise is at local -x, beside that end's arm rather than
 * under it.
 */
export function Sofa({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const { length: L, depth: D, arm: ARM, armTop: ARM_TOP, chaiseW: CW, chaiseExt: CE } = SOFA;
  const LEG = 0.14;
  /** Top of the frame the cushions sit on. */
  const BASE = 0.34;
  const CUSH = 0.12;
  const BACK_TOP = 0.6;
  /** The front face of the back cushions, which is where the seat cushions start. */
  const SEAT_Z0 = -D / 2 + 0.26;
  const inner0 = -L / 2 + ARM;
  const inner1 = L / 2 - ARM;
  const chaise1 = inner0 + CW;
  const backW = (inner1 - inner0) / 3;

  const legs: [number, number][] = [
    [-L / 2 + 0.06, -D / 2 + 0.07],
    [L / 2 - 0.06, -D / 2 + 0.07],
    [L / 2 - 0.06, D / 2 - 0.07],
    [-L / 2 + 0.06, D / 2 - 0.07],
    [inner0 + 0.06, D / 2 + CE - 0.07],
    [chaise1 - 0.06, D / 2 + CE - 0.07],
  ];

  return (
    <group position={position} rotation={rotation}>
      {/* frame under the main seat, and the chaise's, run 20mm into it */}
      <RoundedBox
        position={[0, LEG + (BASE - LEG) / 2, 0]}
        args={[L, BASE - LEG, D]}
        radius={0.02}
        smoothness={3}
        castShadow={false}
        receiveShadow
      >
        <Cord colour={CORD} />
      </RoundedBox>
      <RoundedBox
        position={[inner0 + CW / 2, LEG + (BASE - LEG) / 2, D / 2 + CE / 2 - 0.01]}
        args={[CW, BASE - LEG, CE + 0.02]}
        radius={0.02}
        smoothness={3}
        castShadow={false}
        receiveShadow
      >
        <Cord colour={CORD} />
      </RoundedBox>

      {/* slim square arms */}
      {[-1, 1].map((s) => (
        <RoundedBox
          key={s}
          position={[s * (L / 2 - ARM / 2), LEG + (ARM_TOP - LEG) / 2, 0]}
          args={[ARM, ARM_TOP - LEG, D]}
          radius={0.03}
          smoothness={4}
          castShadow={false}
          receiveShadow
        >
          <Cord colour={CORD} />
        </RoundedBox>
      ))}

      {/* the back frame the cushions lean on */}
      <RoundedBox
        position={[0, BASE + (BACK_TOP - BASE) / 2, -D / 2 + 0.07]}
        args={[inner1 - inner0 + 0.02, BACK_TOP - BASE, 0.14]}
        radius={0.02}
        smoothness={3}
        castShadow={false}
        receiveShadow
      >
        <Cord colour={CORD} />
      </RoundedBox>

      {/* three loose back cushions, leaning back */}
      {[0, 1, 2].map((i) => (
        <RoundedBox
          key={i}
          position={[inner0 + backW * (i + 0.5), BASE + CUSH + 0.21, SEAT_Z0 - 0.1]}
          rotation={[-0.1, 0, 0]}
          args={[backW - 0.012, 0.42, 0.2]}
          radius={0.06}
          smoothness={4}
          castShadow={false}
          receiveShadow
        >
          <Cord colour={CORD_HI} />
        </RoundedBox>
      ))}

      {/* the long seat cushion, and the chaise's, with a seam between */}
      <RoundedBox
        position={[(chaise1 + inner1) / 2 + 0.005, BASE + CUSH / 2, (SEAT_Z0 + D / 2) / 2]}
        args={[inner1 - chaise1 - 0.01, CUSH, D / 2 - SEAT_Z0]}
        radius={0.03}
        smoothness={4}
        castShadow={false}
        receiveShadow
      >
        <Cord colour={CORD_HI} />
      </RoundedBox>
      <RoundedBox
        position={[inner0 + CW / 2, BASE + CUSH / 2, (SEAT_Z0 + D / 2 + CE) / 2]}
        args={[CW - 0.01, CUSH, D / 2 + CE - SEAT_Z0]}
        radius={0.03}
        smoothness={4}
        castShadow={false}
        receiveShadow
      >
        <Cord colour={CORD_HI} />
      </RoundedBox>

      {/* pale tapered legs */}
      {legs.map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, LEG / 2, z]}>
          <cylinderGeometry args={[0.022, 0.015, LEG, 12]} />
          <meshStandardMaterial color={LEG_WOOD} roughness={0.6} metalness={0} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * The television. Its screen is off: a dark panel takes the room's own light
 * and reads as glass, where an emissive one would be a second lit rectangle
 * competing with the lamps.
 *
 * It stands on the homelab cabinet rather than on a bench of its own — in the
 * flat those are the same piece of furniture.
 */
/**
 * Where the glass sits inside the television, so the live dashboard can be put
 * on the panel instead of carrying a second set of numbers that has to agree
 * with this one. `z` is the front face of the glass, in the set's own frame.
 */
export const TV_PANEL = { y: 0.036 + 0.307, w: 1.07, h: 0.614, z: 0.019 };

/** The glass inside the bezel. The dashboard is authored at this ratio, so it
 *  fills the glass edge to edge. */
export const TV_GLASS = { w: TV_PANEL.w - 0.016, h: TV_PANEL.h - 0.018 };

export function Television({ position }: { position: [number, number, number] }) {
  const black = <meshStandardMaterial {...BLACK} />;
  return (
    <group position={position}>
      {/* The foot: one wide slab that slopes up from the front edge to the
          panel, so the set stands low and shows no neck. */}
      <mesh
        geometry={once("tv-foot", () => {
          const side = new THREE.Shape([
            new THREE.Vector2(-0.138, 0),
            new THREE.Vector2(-0.138, 0.005),
            new THREE.Vector2(-0.012, 0.035),
            new THREE.Vector2(0.07, 0.035),
            new THREE.Vector2(0.085, 0),
          ]);
          return new THREE.ExtrudeGeometry(side, { depth: 0.446, bevelSize: 0.0015, bevelThickness: 0.002, bevelSegments: 2 }).rotateY(Math.PI / 2).translate(-0.223, 0.0015, 0);
        })}
        castShadow={false}
        receiveShadow
      >
        <meshStandardMaterial color="#7c7f8a" roughness={0.42} metalness={0.55} />
      </mesh>
      {/* LG OLED C4, 48": 1.07 x 0.61, a thin sheet with the housing low on its back */}
      <group position={[0, TV_PANEL.y, 0]}>
        <RoundedBox position={[0, 0, 0.012]} args={[TV_PANEL.w, TV_PANEL.h, 0.011]} radius={0.003} smoothness={2} castShadow={false}>
          {black}
        </RoundedBox>
        <RoundedBox position={[0, -0.13, -0.014]} args={[0.98, 0.33, 0.042]} radius={0.01} smoothness={2} castShadow={false}>
          {black}
        </RoundedBox>
        {/* the metal bezel, clear of the glass so it never crosses the picture */}
        <mesh geometry={frame(TV_PANEL.w + 0.002, TV_PANEL.h + 0.002, 0.005, 0.0105, 0.0205, 0.001)}>
          {black}
        </mesh>
        {/* the sensor's lip under the middle of the bezel */}
        <mesh geometry={plate(0.05, 0.008, 0.003, 0.012, 0.001)} position={[0, -TV_PANEL.h / 2 - 0.004, 0.004]}>
          {black}
        </mesh>
        <mesh geometry={marks([[0, 0, 0.003]])} position={[0.014, -TV_PANEL.h / 2 - 0.004, 0.0172]}>
          <meshStandardMaterial color="#140303" emissive="#ff3a22" emissiveIntensity={0.7} />
        </mesh>
        {/* the glass, a hair proud of the panel so it catches the lamp */}
        <mesh position={[0, 0, TV_PANEL.z]}>
          <planeGeometry args={[TV_GLASS.w, TV_GLASS.h]} />
          <meshStandardMaterial
            color="#0a0c0e"
            roughness={0.12}
            metalness={0.65}
            envMapIntensity={1.6}
          />
        </mesh>
      </group>
    </group>
  );
}

/** The remote's body and buttons, origin on the surface it lies on, long axis
 *  along local z. Shared by the one on the sofa and the one in hand. */
export function RemoteModel({ hovered = false }: { hovered?: boolean }) {
  const W = 0.048;
  const T = 0.018;
  const L = 0.18;
  return (
    <>
      <RoundedBox position={[0, T / 2, 0]} args={[W, T, L]} radius={0.008} smoothness={3}>
        <meshStandardMaterial
          color="#1b1c1f"
          roughness={0.55}
          metalness={0.1}
          emissive={hovered ? "#ffd9a6" : "#000000"}
          emissiveIntensity={hovered ? 0.25 : 0}
        />
      </RoundedBox>
      {/* power, then the pad */}
      <mesh position={[0, T + 0.0005, -L / 2 + 0.025]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.0055, 20]} />
        <meshStandardMaterial color="#7d2a24" roughness={0.5} metalness={0} />
      </mesh>
      {[-0.012, 0, 0.012].flatMap((x) =>
        [-0.02, 0, 0.02, 0.04].map((z) => (
          <mesh key={`${x},${z}`} position={[x, T + 0.0005, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.0038, 16]} />
            <meshStandardMaterial color="#3a3c40" roughness={0.6} metalness={0} />
          </mesh>
        )),
      )}
    </>
  );
}

/**
 * The TV remote, left on the sofa arm. Picking it up hands it to `HeldRemote`;
 * with it in hand, the television itself is what changes channel.
 *
 * Origin on the surface it lies on, long axis along local z.
 */
export function TvRemote({
  position,
  rotation = [0, 0, 0],
  held,
  onPickUp,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  held: boolean;
  onPickUp: () => void;
}) {
  const txt = text[useRoomLang()];
  if (held) return null;
  return (
    <Interactive label={txt.remote} verb={txt.pickUp} detail={txt.pointAtTv} onActivate={onPickUp}>
      {(hovered) => (
        <group position={position} rotation={rotation}>
          <RemoteModel hovered={hovered} />
        </group>
      )}
    </Interactive>
  );
}

/**
 * The small table against the west wall between the chimney breast and the
 * desk, on tapered legs. 0.86 out from the wall by 0.55 across it — end to
 * the wall, not side to it, so the chairs get a long edge to sit at. Sized off
 * `WoodChair` rather than off the gap it stands in, because a table narrower
 * than about twice a chair reads as a chair crowding a shelf. See `TABLE` in
 * Room.tsx.
 */
export function DiningTable({
  position,
  rotation = [0, 0, 0],
  oak,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  oak: Surface;
}) {
  const W = 0.86;
  const D = 0.55;
  const H = 0.745;
  const T = 0.034;
  const grain = useDarkOak(TURNED_GRAIN, true);

  return (
    <group position={position} rotation={rotation}>
      <RoundedBox
        position={[0, H - T / 2, 0]}
        args={[W, T, D]}
        radius={0.012}
        smoothness={3}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...oak} color={OAK.case} roughness={0.6} metalness={0} />
      </RoundedBox>

      {/* Rails rather than a solid apron: the shadow line under the top is
          most of what tells a table from a slab on legs. */}
      {[-1, 1].map((s) => (
        <mesh key={`l${s}`} position={[0, H - T - 0.03, s * (D / 2 - 0.075)]} castShadow>
          <boxGeometry args={[W - 0.16, 0.055, 0.026]} />
          <meshStandardMaterial color={OAK.carcass} roughness={0.66} metalness={0} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[s * (W / 2 - 0.075), H - T - 0.03, 0]} castShadow>
          <boxGeometry args={[0.026, 0.055, D - 0.19]} />
          <meshStandardMaterial color={OAK.carcass} roughness={0.66} metalness={0} />
        </mesh>
      ))}

      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * (W / 2 - 0.075), (H - T) / 2, sz * (D / 2 - 0.075)]}
            castShadow
          >
            <cylinderGeometry args={[0.026, 0.018, H - T, 12]} />
            <meshStandardMaterial {...grain} color={OAK.case} roughness={0.62} metalness={0} />
          </mesh>
        )),
      )}

    </group>
  );
}

/**
 * The narrow bookcase between the bedroom door and the fridge column, off the
 * photograph: one bay wide, full height, seven fixed shelves, and what a flat
 * keeps on them. Nothing on the shelves casts, for the reason in Bookshelf.
 *
 * Origin on the floor at the middle of its back, local +z out of the wall.
 */
export function TallBookcase({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const W = 0.4;
  const H = 2.02;
  const D = 0.28;
  const T = 0.018;
  const PLINTH = 0.06;
  const PITCH = 0.28;
  /** The top face of each shelf, bottom first. */
  const boards = Array.from({ length: 7 }, (_, i) => PLINTH + i * PITCH);
  const wood = <meshStandardMaterial color={PAINT.kitchen} roughness={0.6} metalness={0} />;

  /** The bin on each shelf, bottom first: width, height, depth, colour. */
  const contents: ([number, number, number, string] | null)[] = [
    null,
    null,
    [0.3, 0.16, 0.22, "#6a655c"],
    [0.2, 0.1, 0.18, "#6f7174"],
    null,
    null,
    null,
  ];
  /** The books on the fifth shelf: width, height, colour. */
  const books: [number, number, string][] = [
    [0.035, 0.22, "#6b5344"],
    [0.05, 0.2, "#4f5f52"],
    [0.03, 0.24, "#7a6047"],
    [0.045, 0.21, "#59544d"],
    [0.04, 0.19, "#75604f"],
  ];

  return (
    <group position={position} rotation={rotation}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - T / 2), H / 2, D / 2]} castShadow receiveShadow>
          <boxGeometry args={[T, H, D]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, H - T / 2, D / 2]} castShadow receiveShadow>
        <boxGeometry args={[W, T, D]} />
        {wood}
      </mesh>
      <mesh position={[0, H / 2, 0.003]} receiveShadow>
        <boxGeometry args={[W - T * 2, H, 0.006]} />
        <meshStandardMaterial color={OAK.back} roughness={0.8} metalness={0} />
      </mesh>
      <mesh position={[0, (PLINTH - T) / 2, D - T / 2 - 0.004]}>
        <boxGeometry args={[W - T * 2, PLINTH - T, T]} />
        {wood}
      </mesh>
      <Stock
        items={[
          { model: basket(0.29, 0.15, 0.21, "#97743f", true), at: [-0.01, boards[1], D / 2] },
          { model: lidBox(0.17, 0.1, 0.2, "#5d6b6f", "#4c585c"), at: [-0.03, boards[5], D / 2], turn: [0, 0.06, 0] },
        ]}
      />
      {boards.map((y) => (
        <mesh key={y} position={[0, y - T / 2, D / 2]} receiveShadow>
          <boxGeometry args={[W - T * 2, T, D - 0.012]} />
          {wood}
        </mesh>
      ))}

      <MyStuff>
        <group userData={MERGE_STATIC}>
      {contents.map((c, i) =>
        c ? (
          <Bin key={i} position={[(i % 2 ? -1 : 1) * 0.02, boards[i], D / 2]} size={[c[0], c[1], c[2]]} colour={c[3]} />
        ) : null,
      )}
      {/* Two large books, flat on the bottom shelf. */}
      {([
        [0.028, 0.3, 0.21, "#b58c5e", 0],
        [0.021, 0.26, 0.19, "#75604f", 0.05],
      ] as const).map(([w, h, d, colour, turn], i) => (
        <group key={w} position={[0.02, boards[0] + (i ? 0.028 : 0) + w / 2, D / 2]} rotation={[0, turn, 0]}>
          <group position={[h / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <BoundBook size={[w, h, d]} colour={colour} />
          </group>
        </group>
      ))}
      {books.map(([w, h, colour], i) => {
        const x = -W / 2 + T + 0.02 + books.slice(0, i).reduce((a, b) => a + b[0] + 0.002, 0);
        // The last one leans back on the row, its top corner against the book before.
        const lean = i === books.length - 1 ? 0.18 : 0;
        return (
          <group key={i} position={[x + Math.sin(lean) * h, boards[4], D / 2 + (i % 2) * 0.006]} rotation={[0, 0, lean]}>
            <group position={[w / 2, 0, 0]}>
              <BoundBook size={[w, h, 0.17]} colour={colour} />
            </group>
          </group>
        );
      })}
        </group>
      </MyStuff>
    </group>
  );
}

/**
 * The oak shelf high over the bedroom door, running from the window wall to
 * the fridge column, with what gets put up there and left: two rolls of paper
 * and a small silver figure.
 *
 * Origin at the wall face under the middle of the board, local +x along it and
 * +z out of the wall.
 */
export function HighShelf({
  position,
  rotation = [0, 0, 0],
  length,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
}) {
  const D = 0.24;
  const T = 0.028;
  const silver = <meshStandardMaterial color="#b9bcc0" roughness={0.25} metalness={0.85} />;

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, T / 2, D / 2]} castShadow receiveShadow>
        <boxGeometry args={[length, T, D]} />
        <meshStandardMaterial {...lightWood("oakVeneer", [1, 1], true, 0.55)} metalness={0} />
      </mesh>
        <MyStuff>
          <group userData={MERGE_STATIC}>
      {([
        [0.12, 0.035, 0.7, 0.09, "#8f8aa3"],
        [0.22, 0.03, 0.55, 0.17, "#5d6b76"],
      ] as const).map(([x, r, len, z, colour]) => (
        <mesh key={x} position={[x, T + r, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[r, r, len, 16]} />
          <meshStandardMaterial color={colour} roughness={0.8} metalness={0} />
        </mesh>
      ))}
      <group position={[-length / 2 + 0.45, T, 0.1]}>
        <mesh position={[0, 0.05, 0]}>
          <sphereGeometry args={[0.05, 16, 12]} />
          {silver}
        </mesh>
        <mesh position={[0, 0.125, 0]}>
          <sphereGeometry args={[0.035, 16, 12]} />
          {silver}
        </mesh>
      </group>
          </group>
        </MyStuff>
    </group>
  );
}
