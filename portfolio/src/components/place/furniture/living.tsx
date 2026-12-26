"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { OAK } from "@/components/materials/oak";
import { PAINT, lightWood } from "@/components/materials/paint";
import type { Surface } from "@/components/materials/surface";
import { Interactive } from "../interaction";
import { MERGE_STATIC } from "../StaticMerge";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { MyStuff } from "../Contents";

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
  stove: string;
  putOut: string;
  light: string;
}> = {
  en: {
    remote: "the remote",
    pickUp: "pick up",
    pointAtTv: "and point it at the TV",
    stove: "the wood stove",
    putOut: "put it out",
    light: "light it",
  },
  no: {
    remote: "fjernkontrollen",
    pickUp: "ta opp",
    pointAtTv: "og rette den mot TV-en",
    stove: "vedovnen",
    putOut: "slukke den",
    light: "tenne opp",
  },
};

/** The darker of the two chairs at the small table. The flat has one oak and
 *  one walnut and they do not match, which is most of why they read as chairs
 *  somebody owns rather than a set that was bought for the render. */
export const WALNUT = "#4a3527";

/** Wool, the fourth thing in a room after wood, brass and paper. Kept a warm
 *  grey-green so it sits between the oak and the ground without becoming a
 *  fifth material. */
const WOOL = "#3d423a";

/**
 * The sofa's dimensions. `length` and `depth` must match `MARKS.sofa`, and the
 * chaise's collision box in FirstPerson is built from the rest, so what you
 * walk into cannot drift from what is drawn.
 */
export const SOFA = { length: 2.1, depth: 0.9, arm: 0.13, armTop: 0.62, chaiseW: 0.62, chaiseExt: 0.6 };

/** Well darker than the photograph's olive: under the lamps and the filmic
 *  tone map, anything lighter renders as mustard. */
const CORD = "#33341f";

const CORD_HI = "#393b25";

const LEG_WOOD = "#b38f62";

let wales: THREE.CanvasTexture | null = null;

/**
 * Corduroy wales as a bump map, eight to a tile. RoundedBox takes its UVs in
 * metres, so one repeat every 0.1m gives the same 12.5mm wale on every part.
 */
function waleTexture(): THREE.CanvasTexture {
  if (wales) return wales;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 4;
  const x = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) {
    const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0);
    g.addColorStop(0, "#000");
    g.addColorStop(0.5, "#fff");
    g.addColorStop(1, "#000");
    x.fillStyle = g;
    x.fillRect(i * 8, 0, 8, 4);
  }
  wales = new THREE.CanvasTexture(c);
  wales.wrapS = THREE.RepeatWrapping;
  wales.wrapT = THREE.RepeatWrapping;
  wales.repeat.set(10, 10);
  return wales;
}

function Cord({ colour }: { colour: string }) {
  return (
    <meshStandardMaterial
      color={colour}
      roughness={0.95}
      metalness={0}
      bumpMap={waleTexture()}
      bumpScale={0.4}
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
export const TV_PANEL = { y: 0.16 + 0.345, w: 1.22, h: 0.69, z: 0.019 };

/** The glass inside the bezel. The dashboard is authored at this ratio, so it
 *  fills the glass edge to edge. */
export const TV_GLASS = { w: TV_PANEL.w - 0.03, h: TV_PANEL.h - 0.025 };

export function Television({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox position={[0, 0.012, 0]} args={[0.42, 0.024, 0.2]} radius={0.006} smoothness={3}>
        <meshStandardMaterial color="#16181a" roughness={0.5} metalness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.09, 0]}>
        <boxGeometry args={[0.06, 0.14, 0.03]} />
        <meshStandardMaterial color="#16181a" roughness={0.5} metalness={0.4} />
      </mesh>
      {/* 55" panel: 1.22 x 0.69 */}
      <group position={[0, TV_PANEL.y, 0]}>
        <RoundedBox args={[TV_PANEL.w, TV_PANEL.h, 0.035]} radius={0.004} smoothness={3} castShadow={false}>
          <meshStandardMaterial color="#0e1012" roughness={0.44} metalness={0.5} />
        </RoundedBox>
        {/* the glass, a hair proud of the bezel so it catches the lamp */}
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
        <circleGeometry args={[0.0055, 12]} />
        <meshStandardMaterial color="#7d2a24" roughness={0.5} metalness={0} />
      </mesh>
      {[-0.012, 0, 0.012].flatMap((x) =>
        [-0.02, 0, 0.02, 0.04].map((z) => (
          <mesh key={`${x},${z}`} position={[x, T + 0.0005, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.0038, 10]} />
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

/** The stove's two pale materials. Both stay well under the real render's
 *  white, and under the bloom threshold with it: the lantern stands a metre
 *  away, and anything near white there blooms into the brightest thing in the
 *  flat. */
const RENDER = "#a8a59d";

const CONCRETE = "#565349";

/** Stove glazing. Transparent, not merely dark: opaque glass turns the firebox
 *  into a black rectangle with the fire sealed behind it. */
const GLASS = {
  color: "#0d0e10",
  roughness: 0.08,
  metalness: 0.3,
  envMapIntensity: 1.5,
  transparent: true,
  opacity: 0.52,
};

/**
 * The fire, as a soft blob rather than a lit rectangle. The glass is a flat
 * pane and an emissive plane behind it fills every pixel of it evenly, which
 * is the same failure as a glowing cuboid for a lamp: a shape the eye knows
 * cannot be a flame. The alpha of this map is what gives it an edge.
 */
function fireTexture() {
  const n = 128;
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const x = c.getContext("2d")!;
  x.clearRect(0, 0, n, n);
  const g = x.createRadialGradient(n / 2, n * 0.74, 2, n / 2, n * 0.74, n * 0.52);
  g.addColorStop(0, "rgba(255,236,190,1)");
  g.addColorStop(0.28, "rgba(255,150,40,0.92)");
  g.addColorStop(0.62, "rgba(226,72,8,0.4)");
  g.addColorStop(1, "rgba(120,30,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * One glazed face of the firebox: the dark inside of the stove, the fire in
 * it, and the glass over both in a steel door frame.
 *
 * All of it sits a hair in FRONT of the firebox rather than inside it. A box
 * is solid, so a fire modelled where the fire actually is renders behind the
 * box's own front face and the stove stays a black rectangle all evening. The
 * frame is what buys back the depth the recess would have given.
 */
function FireDoor({ w, h, lit }: { w: number; h: number; lit: boolean }) {
  const map = useMemo(() => fireTexture(), []);
  useEffect(() => () => map.dispose(), [map]);

  return (
    <group>
      {/* the inside of the firebox, which is sooty and nearly black */}
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#0e0a07" roughness={0.98} />
      </mesh>
      <mesh position={[0, -0.02, 0.004]}>
        <planeGeometry args={[w - 0.02, h - 0.04]} />
        <meshStandardMaterial
          color="#000000"
          emissive="#ffffff"
          emissiveMap={map}
          emissiveIntensity={lit ? 1.15 : 0}
          alphaMap={map}
          transparent
          depthWrite={false}
          roughness={0.9}
        />
      </mesh>
      {/* the ember bed: lower, smaller and hotter than the flame over it */}
      <mesh position={[0, -h / 2 + 0.055, 0.006]}>
        <planeGeometry args={[w - 0.13, 0.038]} />
        <meshStandardMaterial
          color="#170b04"
          emissive="#ff4708"
          emissiveIntensity={lit ? 1.25 : 0}
          roughness={0.95}
        />
      </mesh>
      <mesh position={[0, 0, 0.009]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial {...GLASS} />
      </mesh>
      {([
        [0, h / 2 + 0.011, w + 0.044, 0.022],
        [0, -h / 2 - 0.011, w + 0.044, 0.022],
        [-w / 2 - 0.011, 0, 0.022, h],
        [w / 2 + 0.011, 0, 0.022, h],
      ] as const).map(([x, y, bw, bh]) => (
        <mesh key={`${x},${y}`} position={[x, y, 0.008]}>
          <boxGeometry args={[bw, bh, 0.016]} />
          <meshStandardMaterial color="#15181a" roughness={0.42} metalness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * The wood stove, off a photograph of the real one: a black firebox on a
 * plastered pedestal, a cast concrete mass over it and a timber slab across
 * the top, standing against a chimney breast that runs to the ceiling.
 *
 * Origin at the wall face on the floor, local +z into the room. The breast is
 * shell rather than furniture — it is plastered to match the wall it stands
 * on — but it is built here because it is what the stove is dimensioned
 * against, and the two only read as one piece if they move together.
 *
 * Nothing here may grow toward the room: the stove and the dining table are
 * the two sides of the only route north through the flat, and 0.72 out from
 * the wall is what leaves that route walkable.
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
  const BREAST_W = 0.86;
  const BREAST_D = 0.28;
  /** Firebox centre, out from the wall. */
  const BODY_Z = BREAST_D + 0.22;
  const BOX_W = 0.52;
  const BOX_D = 0.44;
  const BOX_Y = 0.34;
  const BOX_H = 0.6;

  return (
    <Interactive
      label={txt.stove}
      verb={lit ? txt.putOut : txt.light}
      onActivate={onToggle}
    >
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

          {/* the rendered pedestal the firebox stands on */}
          <mesh position={[0, BOX_Y / 2, BODY_Z - 0.01]} castShadow receiveShadow>
            <cylinderGeometry args={[0.22, 0.25, BOX_Y, 24]} />
            <meshStandardMaterial color={RENDER} roughness={0.93} metalness={0} />
          </mesh>

          {/* firebox */}
          <RoundedBox
            position={[0, BOX_Y + BOX_H / 2, BODY_Z]}
            args={[BOX_W, BOX_H, BOX_D]}
            radius={0.012}
            smoothness={3}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#15181a" roughness={0.44} metalness={0.4} />
          </RoundedBox>
        </group>

        {/* Glazed on the front and on the north return, which is where the
            set in the flat is glazed: from the sofa you see the fire side on
            rather than a black box. */}
        <group position={[0, BOX_Y + BOX_H / 2 - 0.03, BODY_Z + BOX_D / 2]}>
          <FireDoor w={BOX_W - 0.1} h={BOX_H - 0.12} lit={lit} />
        </group>
        <group
          position={[-BOX_W / 2, BOX_Y + BOX_H / 2 - 0.03, BODY_Z]}
          rotation={[0, -Math.PI / 2, 0]}
        >
          <FireDoor w={BOX_D - 0.12} h={BOX_H - 0.12} lit={lit} />
        </group>

        <group userData={MERGE_STATIC}>
          {/* The concrete mass over the firebox — the part of the set that is
              actually heavy, and what the flue runs up inside. */}
          <RoundedBox
            position={[0, BOX_Y + BOX_H + 0.28, BODY_Z - 0.01]}
            args={[0.6, 0.56, 0.5]}
            radius={0.018}
            smoothness={3}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color={CONCRETE} roughness={0.92} metalness={0} />
          </RoundedBox>
          {/* the slab across the top, laid on rather than built in */}
          <RoundedBox
            position={[0, BOX_Y + BOX_H + 0.585, BODY_Z - 0.01]}
            args={[0.66, 0.05, 0.56]}
            radius={0.01}
            smoothness={3}
            castShadow
          >
            <meshStandardMaterial color={OAK.carcass} roughness={0.78} metalness={0} />
          </RoundedBox>
        </group>

        {/* The glass hearth plate. Flat on the floor and not a blocker: the
            route past the stove is measured off the body above it.

            0.80 x 0.60 rather than 0.92 x 0.80, which is nearer what a plate
            under a 0.6 stove actually is and, more to the point, is what keeps
            it out from under the table's leg in the corner. */}
        <mesh position={[0, 0.006, BODY_Z + 0.01]} receiveShadow>
          <boxGeometry args={[0.8, 0.012, 0.6]} />
          <meshStandardMaterial
            color="#0d0b09"
            roughness={0.12}
            metalness={0.2}
            envMapIntensity={1.4}
            transparent
            opacity={0.42}
          />
        </mesh>
      </group>
    </Interactive>
  );
}

/**
 * A spindle-back wooden chair, of the two in the flat: one light oak, one
 * walnut.
 *
 * Hand-built, against the rule that said chairs are scanned models. That rule
 * came from a chair assembled out of four boxes, and it was right about that
 * chair — a box is nothing like a chair. A Windsor is turned parts: round
 * tapered legs, round spindles, a bent crest rail. Primitives are what it is
 * actually made of, so here they land instead of approximating.
 *
 * Origin on the floor at the seat's centre, local +z out of the back — the
 * direction the sitter faces.
 */
export function WoodChair({
  position,
  rotation = [0, 0, 0],
  tone = OAK.case,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  /** Which of the two it is. The flat has one of each and they do not match. */
  tone?: string;
}) {
  const SEAT_H = 0.45;
  const W = 0.39;
  const D = 0.37;
  const BACK_H = 0.81;
  /** How far the back leans off vertical, and the crest rail's own curve. */
  const LEAN = 0.14;

  const wood = (
    <meshStandardMaterial color={tone} roughness={0.66} metalness={0} />
  );

  return (
    <group position={position} rotation={rotation}>
      {/* The seat: a fourteen-sided disc squashed to an oval, not a plank.
          A Windsor seat is a shield with no straight edge on it, and a
          rectangle there is the one part of this chair the eye would catch —
          everything else is already a turned round thing. */}
      <mesh
        position={[0, SEAT_H - 0.017, -0.012]}
        scale={[1, 1, D / W]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[W / 2, W / 2 - 0.008, 0.034, 14]} />
        {wood}
      </mesh>

      {/* Four turned legs, splayed out and back the way a stick chair's are.
          Nothing below the seat casts: the shelf taught that small meshes
          inside furniture pay for a point light's cube map six times over. */}
      {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz]) => (
        <mesh
          key={`${sx}${sz}`}
          position={[sx * (W / 2 - 0.075), (SEAT_H - 0.032) / 2, sz * (D / 2 - 0.06)]}
          rotation={[sz * 0.09, 0, -sx * 0.08]}
        >
          <cylinderGeometry args={[0.018, 0.011, SEAT_H - 0.032, 10]} />
          {wood}
        </mesh>
      ))}
      {/* one stretcher each way, low down, where a stick chair carries them */}
      {[-1, 1].map((sz) => (
        <mesh key={sz} position={[0, 0.17, sz * (D / 2 - 0.07)]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.009, 0.009, W - 0.13, 8]} />
          {wood}
        </mesh>
      ))}

      {/* The two back posts, thicker than the spindles and leaning with them. */}
      {[-1, 1].map((sx) => (
        <mesh
          key={sx}
          position={[
            sx * (W / 2 - 0.035),
            SEAT_H + (BACK_H - SEAT_H) / 2,
            -D / 2 + 0.045 - Math.sin(LEAN) * (BACK_H - SEAT_H) / 2,
          ]}
          rotation={[LEAN, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.0135, 0.016, BACK_H - SEAT_H, 10]} />
          {wood}
        </mesh>
      ))}

      {/* Five spindles between the seat and the crest, shortening toward the
          outside so they meet a rail that is curved rather than straight. */}
      {[-2, -1, 0, 1, 2].map((i) => {
        const x = i * 0.067;
        const drop = Math.abs(i) * 0.012;
        const h = BACK_H - SEAT_H - 0.04 - drop;
        return (
          <mesh
            key={i}
            position={[
              x,
              SEAT_H + 0.02 + h / 2,
              -D / 2 + 0.05 - Math.sin(LEAN) * (h / 2 + 0.02),
            ]}
            rotation={[LEAN, 0, 0]}
          >
            <cylinderGeometry args={[0.0068, 0.0072, h, 8]} />
            {wood}
          </mesh>
        );
      })}

      {/* The crest rail, as five short segments stepping round a shallow arc.
          A bow curves back at the centre and comes forward at the ends, around
          the sitter; a straight bar across the top is the tell that a chair was
          drawn rather than built. The segments overlap, so the arc costs no
          angles to get wrong. */}
      {([-2, -1, 0, 1, 2] as const).map((i) => (
        <mesh
          key={i}
          position={[
            i * 0.065,
            BACK_H - 0.012,
            -D / 2 + 0.05 - Math.sin(LEAN) * (BACK_H - SEAT_H) + (i / 2) ** 2 * 0.016,
          ]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.0135, 0.0135, 0.076, 8]} />
          {wood}
        </mesh>
      ))}
    </group>
  );
}

/**
 * The desk chair: a five-star task chair on castors, with a gas lift, a
 * shaped seat pan, a lumbar back on a single spine and loop arms.
 *
 * It replaced a scanned leather dining chair, which was a real chair and still
 * wrong — the one seat in the flat that is worked in read as one pulled over
 * from the table. A task chair is the opposite case to a Windsor: everything
 * below the seat is extruded nylon and a steel column, which is what these
 * primitives already are.
 *
 * Origin on the floor under the column, local +z the direction the sitter
 * faces. Nothing below the seat casts a shadow, for the reason `WoodChair`
 * gives.
 */
export function TaskChair({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const SEAT_H = 0.46;
  const W = 0.47;
  const D = 0.45;
  /** Top of the backrest. Higher than a dining chair and lower than a gaming
   *  one, which is the difference between the two shapes at this distance. */
  const BACK_TOP = 1.0;
  const BACK_H = BACK_TOP - 0.6;
  const LEAN = 0.16;
  /** Star radius. Wider than the seat, or the chair reads as tipping. */
  const STAR = 0.32;

  const nylon = (
    <meshStandardMaterial color="#26282b" roughness={0.55} metalness={0.15} />
  );
  const steel = (
    <meshStandardMaterial color="#4a4d52" roughness={0.4} metalness={0.6} />
  );
  const pad = (
    <meshStandardMaterial color={WOOL} roughness={0.9} metalness={0} />
  );

  return (
    <group position={position} rotation={rotation}>
      {/* Five arms and five castors. The arms taper and drop toward the floor,
          so the star sits on its rim rather than lying flat like a plate. */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 5;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0, 0.075, STAR / 2]} rotation={[0.09, 0, 0]}>
              <boxGeometry args={[0.055, 0.038, STAR]} />
              {nylon}
            </mesh>
            {/* castor: a wheel on its side, on a short stem */}
            <mesh position={[0, 0.048, STAR - 0.01]}>
              <cylinderGeometry args={[0.012, 0.012, 0.03, 8]} />
              {nylon}
            </mesh>
            <mesh
              position={[0, 0.026, STAR - 0.01]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.026, 0.026, 0.022, 12]} />
              {nylon}
            </mesh>
          </group>
        );
      })}

      {/* hub, then the column: a steel shaft inside a nylon shroud */}
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.055, 0.062, 0.075, 12]} />
        {nylon}
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.037, 0.042, 0.19, 12]} />
        {nylon}
      </mesh>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.021, 0.021, 0.13, 10]} />
        {steel}
      </mesh>

      {/* The tilt mechanism under the pan, and the paddle on its right. */}
      <RoundedBox
        position={[0, SEAT_H - 0.075, -0.01]}
        args={[0.17, 0.055, 0.24]}
        radius={0.012}
        smoothness={3}
      >
        {nylon}
      </RoundedBox>
      <mesh
        position={[0.12, SEAT_H - 0.075, 0.05]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.008, 0.008, 0.09, 8]} />
        {steel}
      </mesh>

      {/* Seat pan. Squashed on y so the rounding gives a soft edge all round
          rather than a cushion, and tipped a degree back the way a seat with
          any tension on it sits. */}
      <group position={[0, SEAT_H - 0.03, 0.01]} rotation={[0.035, 0, 0]}>
        <RoundedBox
          args={[W, 0.075, D]}
          radius={0.03}
          smoothness={4}
          castShadow
          receiveShadow
        >
          {pad}
        </RoundedBox>
        {/* the waterfall front edge, rolled under */}
        <mesh position={[0, -0.012, D / 2 - 0.015]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.033, 0.033, W - 0.06, 12]} />
          {pad}
        </mesh>
      </group>

      {/* The spine: one arm off the back of the mechanism, leaning with the
          backrest. A task chair carries its back on this and nothing else,
          which is the gap under the lumbar that gives the shape away. */}
      <mesh
        position={[0, SEAT_H + 0.06, -D / 2 + 0.02 - Math.sin(LEAN) * 0.06]}
        rotation={[LEAN, 0, 0]}
        castShadow
      >
        <boxGeometry args={[0.075, 0.24, 0.045]} />
        {nylon}
      </mesh>

      {/* Backrest, on the spine and leaning off it. The frame stands a little
          proud of the pad on all four sides, so the back reads as a shell with
          something stretched in it. */}
      <group
        position={[
          0,
          BACK_TOP - BACK_H / 2,
          -D / 2 + 0.035 - Math.sin(LEAN) * (BACK_TOP - BACK_H / 2 - SEAT_H),
        ]}
        rotation={[LEAN, 0, 0]}
      >
        <RoundedBox
          args={[0.44, BACK_H, 0.05]}
          radius={0.022}
          smoothness={4}
          castShadow
          receiveShadow
        >
          {nylon}
        </RoundedBox>
        <RoundedBox
          position={[0, 0, 0.028]}
          args={[0.395, BACK_H - 0.05, 0.035]}
          radius={0.016}
          smoothness={4}
          castShadow
        >
          {pad}
        </RoundedBox>
        {/* lumbar swell, low on the back where one belongs */}
        <mesh position={[0, -BACK_H / 2 + 0.1, 0.035]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.038, 0.038, 0.36, 12]} />
          {pad}
        </mesh>
      </group>

      {/* Loop arms: an upright off the seat, a curve forward, a pad along the
          top. Kept below the desk's 0.755 apron so the chair can be pushed in
          without a rest standing on the desk. */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (W / 2 - 0.005), 0, 0]}>
          <mesh position={[0, SEAT_H + 0.09, -0.09]} castShadow>
            <boxGeometry args={[0.026, 0.19, 0.05]} />
            {nylon}
          </mesh>
          <RoundedBox
            position={[0, SEAT_H + 0.195, 0.02]}
            args={[0.05, 0.028, 0.23]}
            radius={0.012}
            smoothness={3}
            castShadow
          >
            {nylon}
          </RoundedBox>
        </group>
      ))}
    </group>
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
        <meshStandardMaterial {...oak} color={OAK.case} roughness={0.6} metalness={0} normalScale={[0.45, 0.45]} />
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
            <meshStandardMaterial color={OAK.case} roughness={0.62} metalness={0} />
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

  /** What stands on each shelf, bottom first: width, height, depth, colour. */
  const contents: ([number, number, number, string] | null)[] = [
    [0.3, 0.05, 0.2, "#b58c5e"],
    [0.28, 0.15, 0.2, "#8a6a45"],
    [0.3, 0.16, 0.22, "#1d1c1a"],
    [0.2, 0.1, 0.18, "#2a2a2c"],
    null,
    [0.14, 0.09, 0.16, "#5d6b6f"],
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
          <mesh key={i} position={[(i % 2 ? -1 : 1) * 0.02, boards[i] + c[1] / 2, D / 2]}>
            <boxGeometry args={[c[0], c[1], c[2]]} />
            <meshStandardMaterial color={c[3]} roughness={0.88} metalness={0} />
          </mesh>
        ) : null,
      )}
      {books.map(([w, h, colour], i) => {
        const x = -W / 2 + T + 0.02 + books.slice(0, i).reduce((a, b) => a + b[0] + 0.004, 0) + w / 2;
        return (
          <mesh key={i} position={[x, boards[4] + h / 2, D / 2]} rotation={[0, 0, i === 4 ? -0.18 : 0]}>
            <boxGeometry args={[w, h, 0.17]} />
            <meshStandardMaterial color={colour} roughness={0.8} metalness={0} />
          </mesh>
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
        <meshStandardMaterial map={lightWood("oakVeneer", [1, 1], true)} roughness={0.55} metalness={0} />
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
