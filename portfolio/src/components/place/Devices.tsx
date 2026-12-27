"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DEVICE, HOUSE as HOUSE_EN, type DeviceId, type HouseDevice } from "@/content/hardware";
import { HOUSE as HOUSE_NO, localDevice } from "@/content/no/hardware";
import type { Dict, Lang } from "@/lib/i18n";
import { at } from "./flat";
import type { InfoCard } from "./Hud";
import { Interactive } from "./interaction";
import { useRoomLang } from "./lang";
import { MERGE_STATIC } from "./StaticMerge";
import { Sonos } from "./Sonos";
import { Led } from "./Leds";
import { text as serverText } from "./server/text";
import { Lure, WayInContext } from "./WayIn";
import { BenchTopThings, OpalLamp } from "./furniture/BenchTop";
import { Television } from "./furniture/living";
import { Door } from "./openable";
import { lightWood } from "@/components/materials/paint";

/**
 * The real homelab, modelled from reference photos of the actual flat, behind
 * the three oak fronts of the TV bench. Dimensions are the real products in metres: relative scale does more
 * for believability than detail.
 */

const PLASTIC_WHITE = { color: "#dcdde0", roughness: 0.44, metalness: 0.04 };
const CHASSIS_BLACK = { color: "#141619", roughness: 0.58, metalness: 0.3 };
const CHASSIS_GREY = { color: "#232629", roughness: 0.52, metalness: 0.42 };

/**
 * Lenovo ThinkCentre tiny, stood on edge as they actually are: 183 x 179 x
 * 37mm, so on edge that is 37mm wide and 183mm tall. Three of these run the
 * whole Talos cluster, which is the most surprising fact in the room.
 */
export function ThinkCentre({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const W = 0.037;
  const H = 0.183;
  const D = 0.179;
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[W, H, D]} radius={0.003} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial {...CHASSIS_GREY} />
      </RoundedBox>
      <mesh position={[0, 0, D / 2 + 0.001]}>
        <planeGeometry args={[W - 0.004, H - 0.006]} />
        <meshStandardMaterial color="#111316" roughness={0.72} metalness={0.25} />
      </mesh>
      {/* the red ThinkCentre stripe */}
      <mesh position={[0, -0.028, D / 2 + 0.002]}>
        <planeGeometry args={[W - 0.008, 0.006]} />
        <meshStandardMaterial color="#b8322c" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.052, D / 2 + 0.003]}>
        <ringGeometry args={[0.0035, 0.0055, 20]} />
        <meshBasicMaterial color="#81bccf" transparent opacity={0.85} />
      </mesh>
      <Led position={[0, 0.03, D / 2 + 0.003]} color="#7fc48c" seed={2.1} size={0.0035} />
    </group>
  );
}

/** Synology 4-bay NAS: a chunky black cube, the biggest thing in the cabinet. */
export function SynologyNas({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const W = 0.199;
  const H = 0.166;
  const D = 0.223;
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[W, H, D]} radius={0.007} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial {...CHASSIS_BLACK} />
      </RoundedBox>
      <mesh position={[0, 0, D / 2 + 0.001]}>
        <planeGeometry args={[W - 0.008, H - 0.008]} />
        <meshStandardMaterial color="#0f1114" roughness={0.75} metalness={0.15} />
      </mesh>
      {/* four drive bay seams */}
      {[-0.06, -0.02, 0.02, 0.06].map((x) => (
        <mesh key={x} position={[x, 0, D / 2 + 0.002]}>
          <planeGeometry args={[0.0012, H - 0.03]} />
          <meshStandardMaterial color="#05070a" roughness={0.9} />
        </mesh>
      ))}
      {[0.052, 0.036, 0.02, 0.004].map((y, i) => (
        <Led
          key={y}
          position={[W / 2 - 0.016, y, D / 2 + 0.003]}
          color={i === 0 ? "#81bccf" : "#7fc48c"}
          seed={0.9 + i * 0.8}
          size={0.0045}
        />
      ))}
    </group>
  );
}

/** UniFi Cloud Gateway Ultra: flat white slab with the U mark on the lid. */
export function CloudGateway({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.148, 0.03, 0.111]} radius={0.008} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <mesh position={[0, 0.0152, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.008, 0.011, 24]} />
        <meshBasicMaterial color="#9aa3ad" transparent opacity={0.75} />
      </mesh>
      <Led position={[0, -0.004, 0.0556]} color="#81b288" seed={1.1} size={0.004} />
    </group>
  );
}

/** UniFi Flex Mini: the tiny 5-port puck. */
export function UnifiFlexMini({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.099, 0.022, 0.07]} radius={0.005} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <mesh position={[0, -0.002, 0.0355]}>
        <planeGeometry args={[0.078, 0.011]} />
        <meshStandardMaterial color="#2b2d31" roughness={0.7} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <Led
          key={i}
          position={[-0.031 + i * 0.0155, 0.008, 0.0356]}
          color="#81b288"
          seed={1.2 + i * 0.7}
          size={0.003}
        />
      ))}
    </group>
  );
}

/** UniFi 8-port switch: longer and flatter, same white plastic family. */
export function UnifiSwitch8({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.206, 0.026, 0.104]} radius={0.005} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <mesh position={[0, -0.003, 0.0525]}>
        <planeGeometry args={[0.172, 0.013]} />
        <meshStandardMaterial color="#2b2d31" roughness={0.7} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <Led
          key={i}
          position={[-0.075 + i * 0.0215, 0.0095, 0.0526]}
          color={i % 3 === 0 ? "#7fc48c" : "#81b288"}
          seed={0.8 + i * 0.55}
          size={0.003}
        />
      ))}
    </group>
  );
}

/** The ISP's router: white, vented, stood on its narrow edge. */
export function IspRouter({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.052, 0.2, 0.162]} radius={0.014} smoothness={5} castShadow receiveShadow>
        <meshStandardMaterial color="#e6e6e6" roughness={0.5} metalness={0.03} />
      </RoundedBox>
      <mesh position={[0.0265, 0.03, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.12, 0.1]} />
        <meshStandardMaterial color="#dcdcdc" roughness={0.75} />
      </mesh>
      {[0.05, 0.03, 0.01, -0.01, -0.03].map((y, i) => (
        <Led
          key={y}
          position={[0.0272, y, 0.055]}
          rotation={[0, Math.PI / 2, 0]}
          color={i === 0 ? "#7fc48c" : "#9aa3ad"}
          seed={0.7 + i * 0.9}
          size={0.0035}
        />
      ))}
    </group>
  );
}

/** Fanless mini PC: the finned aluminium block. Its heatsink is the silhouette. */
export function FanlessBox({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const fins = useMemo(() => Array.from({ length: 13 }, (_, i) => -0.058 + i * 0.0097), []);
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.132, 0.038, 0.126]} radius={0.004} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color="#17191b" roughness={0.44} metalness={0.68} />
      </RoundedBox>
      {fins.map((x) => (
        <mesh key={x} position={[x, 0.026, 0]} castShadow>
          <boxGeometry args={[0.0042, 0.014, 0.118]} />
          <meshStandardMaterial color="#1c1e21" roughness={0.4} metalness={0.72} />
        </mesh>
      ))}
      <mesh position={[0, -0.004, 0.0632]}>
        <planeGeometry args={[0.11, 0.016]} />
        <meshStandardMaterial color="#0c0e10" roughness={0.8} />
      </mesh>
      <Led position={[-0.046, 0.008, 0.0633]} color="#5aa9e0" seed={1.9} size={0.0032} />
    </group>
  );
}

/** Small smart-home hub puck. */
export function HubPuck({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.037, 0.037, 0.024, 28]} />
        <meshStandardMaterial color="#1b1d20" roughness={0.55} metalness={0.2} />
      </mesh>
      <Led
        position={[0, 0.0125, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        color="#81b288"
        seed={1.5}
        size={0.006}
      />
    </group>
  );
}

/** UniFi access point, lying flat on the cabinet top as it actually does. */
export function UnifiAccessPoint({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.088, 0.088, 0.021, 36]} />
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </mesh>
      <mesh position={[0, 0.0107, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.026, 0.034, 32]} />
        <meshBasicMaterial color="#c9ced4" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.0108, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.0335, 0.0365, 32]} />
        <meshBasicMaterial color="#81b288" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

type Placed = {
  position: [number, number, number];
  rotation?: [number, number, number];
};

/** Nabu Casa ZBT-2: a white upright stick on its USB lead, LED at the top. */
export function ZigbeeStick({ position, rotation = [0, 0, 0] }: Placed) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox position={[0, 0.047, 0]} args={[0.03, 0.09, 0.018]} radius={0.007} smoothness={4} castShadow>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <mesh position={[0, 0.004, 0]}>
        <boxGeometry args={[0.04, 0.008, 0.03]} />
        <meshStandardMaterial color="#cfd0d3" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.006, -0.035]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0022, 0.0022, 0.05, 8]} />
        <meshStandardMaterial color="#e2e2e2" roughness={0.6} />
      </mesh>
      <Led position={[0, 0.082, 0.0095]} color="#81bccf" steady size={0.004} />
    </group>
  );
}

/** M5Stack Atom Lite: a 24mm dark cube, its whole top a pale button. */
export function AtomLite({ position, rotation = [0, 0, 0] }: Placed) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox position={[0, 0.012, 0]} args={[0.024, 0.024, 0.01]} radius={0.002} smoothness={3}>
        <meshStandardMaterial color="#2a2d31" roughness={0.6} metalness={0.1} />
      </RoundedBox>
      <RoundedBox position={[0, 0.012, 0.005]} args={[0.019, 0.019, 0.002]} radius={0.0015} smoothness={3}>
        <meshStandardMaterial color="#d6d8da" roughness={0.45} />
      </RoundedBox>
      <Led position={[0, 0.012, 0.0062]} color="#81bccf" seed={2.6} size={0.004} />
      {/* USB-C lead, out of the bottom and back to the wall */}
      <mesh position={[0, 0.0015, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0018, 0.0018, 0.06, 8]} />
        <meshStandardMaterial color="#e2e2e2" roughness={0.6} />
      </mesh>
    </group>
  );
}

/**
 * Where the security camera looks from: its local +z is the view direction.
 * One camera in the flat, so one shared object that the camera view reads.
 */
export const CCTV_LENS = new THREE.Object3D();

/** UniFi G6 Instant: a white cube with a black glass face round the lens, on a foot. */
export function G6Instant({ position, rotation = [0, 0, 0], tilt = 0 }: Placed & {
  /** Radians about x; positive tips the lens down. */
  tilt?: number;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.006, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.024, 0.012, 24]} />
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </mesh>
      <mesh position={[0, 0.018, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.014, 12]} />
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </mesh>
      <group position={[0, 0.052, 0]} rotation={[tilt, 0, 0]}>
        <RoundedBox args={[0.054, 0.054, 0.042]} radius={0.009} smoothness={4} castShadow>
          <meshStandardMaterial {...PLASTIC_WHITE} />
        </RoundedBox>
        <RoundedBox position={[0, 0, 0.0195]} args={[0.046, 0.046, 0.004]} radius={0.007} smoothness={3}>
          <meshStandardMaterial color="#0d0f12" roughness={0.12} metalness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0.002, 0.0222]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0085, 0.0085, 0.002, 24]} />
          <meshStandardMaterial color="#1d2a33" roughness={0.05} metalness={0.8} />
        </mesh>
        <Led position={[0, -0.016, 0.0225]} color="#81bccf" steady size={0.003} />
        <primitive object={CCTV_LENS} position={[0, 0.002, 0.03]} />
      </group>
    </group>
  );
}

/** Home Assistant Voice PE: an 85mm grey square with a dial and an LED ring on top. */
export function VoicePe({ position, rotation = [0, 0, 0] }: Placed) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox position={[0, 0.0115, 0]} args={[0.085, 0.023, 0.085]} radius={0.01} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color="#3a3d42" roughness={0.62} metalness={0.05} />
      </RoundedBox>
      <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.026, 0.03, 40]} />
        <meshBasicMaterial color="#81bccf" transparent opacity={0.55} />
      </mesh>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.024, 0.024, 0.004, 32]} />
        <meshStandardMaterial color="#2b2e32" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0.03, 0.0235, 0.03]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.004, 16]} />
        <meshStandardMaterial color="#1a1c1f" roughness={0.7} />
      </mesh>
    </group>
  );
}

/** Aqara T1 climate sensor: a 36mm white square, stuck to the wall. Front is +z. */
export function AqaraClimate({ position, rotation = [0, 0, 0] }: Placed) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.036, 0.036, 0.0095]} radius={0.004} smoothness={3}>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <mesh position={[0, -0.011, 0.0049]}>
        <planeGeometry args={[0.01, 0.0025]} />
        <meshStandardMaterial color="#b9bcc0" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Aqara vibration sensor T1: a small white tablet, upright. Front is +z. */
export function AqaraVibration({ position, rotation = [0, 0, 0] }: Placed) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.03, 0.046, 0.012]} radius={0.005} smoothness={3}>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <Led position={[0, 0.016, 0.0062]} color="#81bccf" seed={3.3} size={0.0025} />
    </group>
  );
}

/** Aqara T1 contact sensor: the sensor on the frame and its magnet on the leaf beside it. */
export function AqaraContact({ position, rotation = [0, 0, 0], gap = 0.03, step = 0 }: Placed & {
  /** Centre to centre, along local x, from the sensor to the magnet. */
  gap?: number;
  /** How far the magnet sits forward (+z) of the sensor, for a leaf proud of its frame. */
  step?: number;
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.022, 0.041, 0.011]} radius={0.004} smoothness={3}>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
      <RoundedBox position={[gap, 0, step]} args={[0.012, 0.03, 0.011]} radius={0.003} smoothness={3}>
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </RoundedBox>
    </group>
  );
}

/** Aqara T1 leak sensor: a 50mm white puck on its probes, a drop on the lid. */
export function AqaraLeak({ position, rotation = [0, 0, 0] }: Placed) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.011, 0]}>
        <cylinderGeometry args={[0.025, 0.026, 0.018, 32]} />
        <meshStandardMaterial {...PLASTIC_WHITE} />
      </mesh>
      <mesh position={[0, 0.0202, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.005, 16]} />
        <meshStandardMaterial color="#9aa3ad" roughness={0.6} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos(i * 2.1) * 0.017, 0.001, Math.sin(i * 2.1) * 0.017]}>
          <cylinderGeometry args={[0.002, 0.002, 0.002, 8]} />
          <meshStandardMaterial color="#b9bcc0" roughness={0.3} metalness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/** What the room needs to name and card a device. */
export type Inspected = HouseDevice;

type Where =
  | "left"
  | "middle"
  | "right"
  | "benchTop"
  | "peninsula"
  | "sill"
  | "bedroomDoor"
  | "overBed"
  | "bathroom"
  | "glazingBar"
  | "frontDoor"
  | "sink";

const text: Dict<{ location: string; inspect: string; lookThrough: string; bench: string; opal: string; turnOn: string; turnOff: string; where: Record<Where, string> }> = {
  en: {
    location: "location",
    inspect: "inspect",
    lookThrough: "look through",
    bench: "the homelab",
    opal: "the table lamp",
    turnOn: "turn on",
    turnOff: "turn off",
    where: {
      left: "Living room, TV bench, left bay",
      middle: "Living room, TV bench, middle bay",
      right: "Living room, TV bench, right bay",
      benchTop: "Living room, on top of the TV bench",
      peninsula: "Kitchen, on the peninsula",
      sill: "Bedroom, on the window sill",
      bedroomDoor: "Living room, by the bedroom door",
      overBed: "Bedroom, over the bed",
      bathroom: "Bathroom, on the north wall",
      glazingBar: "Living room, on the window's glazing bar",
      frontDoor: "Entré, on the front door",
      sink: "Kitchen, under the sink",
    },
  },
  no: {
    location: "sted",
    inspect: "undersøke",
    lookThrough: "se gjennom",
    bench: "homelaben",
    opal: "bordlampa",
    turnOn: "slå på",
    turnOff: "slå av",
    where: {
      left: "Stua, TV-benken, venstre del",
      middle: "Stua, TV-benken, midtre del",
      right: "Stua, TV-benken, høyre del",
      benchTop: "Stua, oppå TV-benken",
      peninsula: "Kjøkkenet, på kjøkkenøya",
      sill: "Soverommet, i vinduskarmen",
      bedroomDoor: "Stua, ved døra til soverommet",
      overBed: "Soverommet, over senga",
      bathroom: "Badet, på nordveggen",
      glazingBar: "Stua, på sprossen i vinduet",
      frontDoor: "Gangen, på inngangsdøra",
      sink: "Kjøkkenet, under vasken",
    },
  },
};

const HOUSE: Dict<typeof HOUSE_EN> = { en: HOUSE_EN, no: HOUSE_NO };

/** The device's card with where it stands in the flat as its last row. */
function located(hw: Inspected, where: Where, lang: Lang): Inspected {
  return { ...hw, facts: [...hw.facts, [text[lang].location, text[lang].where[where]]] };
}

/** A cabinet device with its prose in the room's language. */
function useDevices(): { lang: Lang; device: (id: DeviceId) => Inspected } {
  const lang = useRoomLang();
  return { lang, device: (id) => localDevice(DEVICE[id], lang) };
}

/**
 * Wraps a device so looking at it names it.
 *
 * The wrapper sits here rather than inside each device component so the models
 * stay pure geometry and every device gets identified the same way. Adding a
 * device to the sideboard and forgetting to label it should look obviously
 * wrong at the call site.
 */
function Inspectable({
  hw,
  onInspect,
  children,
}: {
  hw: Inspected;
  onInspect: (hw: Inspected) => void;
  children: React.ReactNode;
}) {
  const lang = useRoomLang();
  return (
    <Interactive
      label={hw.model}
      verb={text[lang].inspect}
      detail={hw.tag}
      onActivate={() => onInspect(hw)}
    >
      {/* Devices are pure geometry; their blinking LEDs draw in `LedField`. */}
      <group userData={MERGE_STATIC}>{children}</group>
    </Interactive>
  );
}

/**
 * Where the television stands on the cabinet top, in the cabinet's own frame.
 * Exported because the dashboard on its glass is placed from Room.tsx, which is
 * the only file that knows where the cabinet itself stands.
 */
export const SIDEBOARD_H = 0.48;
export const SIDEBOARD_TV: [number, number, number] = [0.03, SIDEBOARD_H + 0.021, 0];

/** The three fronts: where each one starts, and the edge it hangs on. */
const FRONTS = [
  // Hinged away from the entrance: the other way round, the open leaf hides the lit server from it.
  { x: -0.6, hinge: 1 },
  { x: 0, hinge: 1 },
  { x: 0.6, hinge: 1 },
] as const;

/** Runs on a key for as long as it is mounted. */
function OnKey({ code, run }: { code: string; run: () => void }) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === code && !e.repeat) latest.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [code]);
  return null;
}

/** The TV bench: an oak unit with three fronts and the homelab living in it. */
export function Sideboard({
  position,
  rotation = [0, 0, 0],
  onInspect,
  onOpenCard,
  onWatch,
  lampOn,
  onToggleLamp,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  onInspect: (hw: Inspected) => void;
  onOpenCard: (card: InfoCard) => void;
  /** Looking through the security camera. */
  onWatch: () => void;
  lampOn: boolean;
  onToggleLamp: () => void;
}) {
  const { lang, device } = useDevices();
  const house = HOUSE[lang];

  // The real cabinet, at the size /infrastructure models it: a BESTÅ at
  // 180 x 42 x 38 with three bays, on 10 cm legs. The television stands on it, because in the
  // flat the TV bench and the homelab are the same piece of furniture.
  const W = 1.8;
  const H = SIDEBOARD_H;
  const D = 0.42;
  const LEG = 0.1;
  const bodyH = H - LEG;
  const bodyY = LEG + bodyH / 2;
  const floorY = LEG + 0.02;

  // The worktop's oak, grain along the bench.
  const oak = { ...lightWood("oakVeneer", [1, 1], true, 0.6), metalness: 0 };
  const front = { ...lightWood("oakVeneer", [1, 1], false, 0.6), color: "#cfcabd", metalness: 0 };
  const t = text[lang];
  const way = useContext(WayInContext);
  const [near, setNear] = useState(false);
  const [ajar, setAjar] = useState(false);
  const comeNear = useCallback(() => {
    setNear(true);
    way.near("server");
  }, [way]);
  const server = located(device("hyper3"), "left", lang);

  return (
    <group position={position} rotation={rotation}>
      {/* Carcass built from panels, open at the front. A solid box would look
          identical closed and reveal nothing when the doors swing. */}
      {/* back */}
      <mesh position={[0, bodyY, -D / 2 - 0.012]} receiveShadow castShadow>
        <boxGeometry args={[W, bodyH, 0.018]} />
        <meshStandardMaterial {...oak} />
      </mesh>
      {/* bottom */}
      <mesh position={[0, LEG + 0.009, -0.012]} receiveShadow castShadow>
        <boxGeometry args={[W, 0.018, D]} />
        <meshStandardMaterial {...oak} />
      </mesh>
      {/* top of the cavity */}
      <mesh position={[0, H - 0.009, -0.012]} receiveShadow castShadow>
        <boxGeometry args={[W, 0.018, D]} />
        <meshStandardMaterial {...oak} />
      </mesh>
      {/* sides */}
      {[-W / 2 + 0.009, W / 2 - 0.009].map((x) => (
        <mesh key={x} position={[x, bodyY, -0.012]} receiveShadow castShadow>
          <boxGeometry args={[0.018, bodyH, D]} />
          <meshStandardMaterial {...oak} />
        </mesh>
      ))}
      {/* top slab, behind the fronts */}
      <RoundedBox
        position={[0, H + 0.008, -0.009]}
        args={[W, 0.026, D + 0.014]}
        radius={0.0015}
        smoothness={1}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...oak} />
      </RoundedBox>
      {/* legs */}
      {[-W / 2 + 0.05, 0.3, W / 2 - 0.05].map((x) =>
        [-D / 2 + 0.05, D / 2 - 0.05].map((z) => (
          <mesh key={`${x}:${z}`} position={[x, LEG / 2, z]} castShadow>
            <boxGeometry args={[0.06, LEG, 0.06]} />
            <meshStandardMaterial {...front} />
          </mesh>
        )),
      )}
      {FRONTS.map(({ x, hinge }) => (
        <Door key={x} nudge={near && x < 0} onToggle={x < 0 ? setAjar : undefined} label={t.bench} pivot={[x + hinge * 0.298, bodyY, D / 2 + 0.008]} angle={hinge * 1.85}>
          <RoundedBox position={[x, bodyY + 0.003, D / 2 + 0.009]} args={[0.597, bodyH + 0.012, 0.018]} radius={0.002} smoothness={1} castShadow receiveShadow>
            <meshStandardMaterial {...front} />
          </RoundedBox>
        </Door>
      ))}
      {/* interior floor and dividers, so the inside reads as compartments */}
      {[-0.297, 0.297].map((x) => (
        <mesh key={x} position={[x, bodyY, -0.012]} receiveShadow>
          <boxGeometry args={[0.018, bodyH - 0.06, D - 0.05]} />
          <meshStandardMaterial {...oak} />
        </mesh>
      ))}

      {/* The kit, laid out left to right as in the photos. Names and specs come
          from the README hardware tables via ./hardware — the three ThinkCentres
          are three different machines, so they are labelled individually rather
          than as "a ThinkCentre" three times. */}
      <Inspectable hw={located(device("hyper1"), "left", lang)} onInspect={onInspect}>
        <ThinkCentre position={[-0.78, floorY + 0.0915, 0.02]} />
      </Inspectable>
      <Inspectable hw={located(device("hyper2"), "left", lang)} onInspect={onInspect}>
        <ThinkCentre position={[-0.72, floorY + 0.0915, 0.02]} />
      </Inspectable>
      <Interactive
        label={server.model}
        detail={way.touch ? server.tag : `${server.tag} · ${serverText[lang].forHardware}`}
        verb={serverText[lang].goIn}
        onActivate={() => way.enter("server")}
      >
        {(hovered) => (
          <>
            {hovered && <OnKey code="KeyI" run={() => onInspect(server)} />}
            <ThinkCentre position={[-0.66, floorY + 0.0915, 0.02]} />
            {/* Wider to aim at, out to the edge of the shelf. The pick ignores `visible`. */}
            {ajar && (
              <mesh visible={false} position={[-0.6, floorY + 0.06, 0.18]}>
                <boxGeometry args={[0.17, 0.27, 0.13]} />
              </mesh>
            )}
          </>
        )}
      </Interactive>
      <group position={[-0.66, floorY + 0.0915, 0.02]}>
        <Lure depth={0.179} onNear={comeNear} />
      </group>
      <Inspectable hw={located(device("modem"), "left", lang)} onInspect={onInspect}>
        <IspRouter position={[-0.44, floorY + 0.1, 0.01]} />
      </Inspectable>

      <Inspectable hw={located(device("gateway"), "middle", lang)} onInspect={onInspect}>
        <CloudGateway position={[-0.16, floorY + 0.015, 0.03]} />
      </Inspectable>
      <Inspectable hw={located(device("ha"), "middle", lang)} onInspect={onInspect}>
        <FanlessBox position={[0.09, floorY + 0.019, -0.02]} />
      </Inspectable>
      <Inspectable hw={located(house.flexMini, "middle", lang)} onInspect={onInspect}>
        <UnifiFlexMini position={[0.16, floorY + 0.011, 0.12]} />
      </Inspectable>
      <Inspectable hw={located(device("zigbee"), "middle", lang)} onInspect={onInspect}>
        <ZigbeeStick position={[-0.045, floorY, 0.1]} />
      </Inspectable>

      <Inspectable hw={located(device("nas"), "right", lang)} onInspect={onInspect}>
        <SynologyNas position={[0.68, floorY + 0.083, -0.02]} />
      </Inspectable>
      <Inspectable hw={located(device("switch"), "right", lang)} onInspect={onInspect}>
        <UnifiSwitch8 position={[0.44, floorY + 0.013, 0.09]} />
      </Inspectable>
      {/* Clear of the 8-port switch rather than tucked in behind it. Sat at
          x 0.46 it was permanently occluded by the switch at 0.44, so the
          crosshair could never land on it and it was the one device in the
          room you could not name. Anything given a label has to be lookable
          at from where a visitor can actually stand. */}
      <Inspectable hw={located(device("hue"), "right", lang)} onInspect={onInspect}>
        <HubPuck position={[0.26, floorY + 0.012, -0.09]} />
      </Inspectable>

      {/* access point on top, flat, where a TV would sit in front of it */}
      <Inspectable hw={located(device("ap"), "benchTop", lang)} onInspect={onInspect}>
        <UnifiAccessPoint position={[-0.27, H + 0.032, -0.09]} />
      </Inspectable>

      {/* Right of the television, tipped up at whoever stands
          in front of the bench. Pressing it looks through it rather than
          opening a spec sheet. */}
      <Interactive label={house.camera.model} verb={text[lang].lookThrough} detail={house.camera.tag} onActivate={onWatch}>
        <group userData={MERGE_STATIC}>
          <G6Instant position={[0.545, H + 0.021, 0.1]} rotation={[0, -0.2, 0]} tilt={-0.22} />
        </group>
      </Interactive>

      {/* Not an <Inspectable>: it owns its label and card, because pressing it
          plays something. */}
      <Sonos position={[-0.62, H + 0.021, -0.07]} onOpen={onOpenCard} />
      <group position={[0, H + 0.021, 0]}>
        <BenchTopThings />
        <group position={[0.705, 0, -0.09]}>
          <Interactive label={t.opal} verb={lampOn ? t.turnOff : t.turnOn} onActivate={onToggleLamp}>
            <group>
              <OpalLamp />
            </group>
          </Interactive>
        </group>
      </group>

      <Television position={SIDEBOARD_TV} />
    </group>
  );
}

/** A device too small to aim at, given an invisible pick box around it. */
function Spot({
  position,
  rotation = [0, 0, 0],
  hit,
  children,
}: Placed & { hit: [number, number, number]; children: React.ReactNode }) {
  return (
    <group position={position} rotation={rotation}>
      {children}
      {/* The `visible` prop keeps it out of the merge; picking ignores it. */}
      <mesh visible={false}>
        <boxGeometry args={hit} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}

const ORIGIN: [number, number, number] = [0, 0, 0];

/**
 * The README's smart-home kit, each where it stands in the flat. Placed in
 * plan metres like the furniture, against surfaces Room.tsx builds: wall
 * faces, the bedroom sill, the kitchen peninsula, the cupboard under the sink and the front door's casing.
 */
export function HouseDevices({ onInspect }: { onInspect: (hw: Inspected) => void }) {
  const lang = useRoomLang();
  const house = HOUSE[lang];
  const H = Math.PI / 2;
  return (
    <>
      <Inspectable hw={located(house.voice, "peninsula", lang)} onInspect={onInspect}>
        <Spot position={at(2.6, 0.898, 4.3)} rotation={[0, 0.3, 0]} hit={[0.1, 0.06, 0.1]}>
          <VoicePe position={ORIGIN} />
        </Spot>
      </Inspectable>
      <Inspectable hw={located(house.bleProxy, "sill", lang)} onInspect={onInspect}>
        <Spot position={at(4.55, 1.05, 0.05)} hit={[0.06, 0.06, 0.05]}>
          <AtomLite position={ORIGIN} />
        </Spot>
      </Inspectable>

      {/* Wall-mounted sensors: each faces into its room, its back on the wall face. */}
      <Inspectable hw={located(house.climate, "bedroomDoor", lang)} onInspect={onInspect}>
        <Spot position={at(3.895, 1.5, 0.15)} rotation={[0, -H, 0]} hit={[0.07, 0.07, 0.03]}>
          <AqaraClimate position={ORIGIN} />
        </Spot>
      </Inspectable>
      <Inspectable hw={located(house.climate, "overBed", lang)} onInspect={onInspect}>
        <Spot position={at(5.0, 0.9, 2.595)} rotation={[0, Math.PI, 0]} hit={[0.07, 0.07, 0.03]}>
          <AqaraClimate position={ORIGIN} />
        </Spot>
      </Inspectable>
      <Inspectable hw={located(house.climate, "bathroom", lang)} onInspect={onInspect}>
        <Spot position={at(5.3, 1.5, 2.819)} hit={[0.07, 0.07, 0.03]}>
          <AqaraClimate position={ORIGIN} />
        </Spot>
      </Inspectable>
      <Inspectable hw={located(house.vibration, "glazingBar", lang)} onInspect={onInspect}>
        <Spot position={at(2.562, 1.2, 0.0375)} hit={[0.05, 0.07, 0.03]}>
          <AqaraVibration position={ORIGIN} />
        </Spot>
      </Inspectable>
      {/* Sensor on the casing at the latch side, magnet on the leaf, which
          stands 17.5mm proud of the casing. */}
      <Inspectable hw={located(house.contact, "frontDoor", lang)} onInspect={onInspect}>
        <Spot position={at(6.165, 1.85, 6.0465)} rotation={[0, Math.PI, 0]} hit={[0.08, 0.07, 0.04]}>
          <AqaraContact position={ORIGIN} gap={0.085} step={0.0175} />
        </Spot>
      </Inspectable>
      {/* On the floor of the sink cupboard, clear of the stock in it: only
          seen with the door open. */}
      <Inspectable hw={located(house.leak, "sink", lang)} onInspect={onInspect}>
        <Spot position={at(3.45, 0.1, 2.38)} hit={[0.08, 0.05, 0.08]}>
          <AqaraLeak position={ORIGIN} />
        </Spot>
      </Inspectable>
    </>
  );
}
