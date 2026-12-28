"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useFrame } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OAK } from "@/components/materials/oak";
import { cloth } from "@/components/materials/cloth";
import { PAINT } from "@/components/materials/paint";
import { ZONES, at } from "../flat";
import type { Surface } from "@/components/materials/surface";
import { Door, OpenBox, leafText, useEase } from "../openable";
import { Interactive } from "../interaction";
import { Coats } from "../forest/coats";
import { COATS } from "../forest/StepIn";
import { text as forestText } from "../forest/text";
import { CUPBOARD, MERGE_LEAF, NO_MERGE } from "../StaticMerge";
import { WayInContext } from "../WayIn";
import { LiveMirror } from "../Mirror";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { overbedStock, wardrobeStock } from "../stock/cupboards";
import { Stock } from "../stock/Stock";
import { Bedding } from "./bedding";
import { DOOR_OPEN } from "./shared";

/** The bedroom: the bed, the mirrored wardrobe and the over-bed units. */

const text: Dict<{
  cupboard: string;
  wardrobe: string;
}> = {
  en: {
    cupboard: "the cupboard",
    wardrobe: "the wardrobe",
  },
  no: {
    cupboard: "skapet",
    wardrobe: "klesskapet",
  },
};

/** The bedroom's two soft colours, off the photograph of the real room: an
 *  olive-khaki fitted sheet and a bleached linen for duvet and pillows. Kept
 *  darker than the real cotton so the bed does not become the brightest thing
 *  in a flat lit by three lamps. */
const SHEET = "#443f2e";

const LINEN = "#8a8370";

export function Bed({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const W = 1.4;
  const L = 2.0;

  return (
    <group position={position} rotation={rotation}>
      {/* divan base, upholstered to the floor */}
      <RoundedBox position={[0, 0.172, 0]} args={[W, 0.336, L]} radius={0.014} smoothness={2} receiveShadow>
        <meshStandardMaterial {...cloth("linen")} color="#443f33" roughness={0.94} metalness={0} />
      </RoundedBox>
      {/* mattress under a fitted sheet, proud of the base on every side */}
      <RoundedBox position={[0, 0.442, 0]} args={[W + 0.03, 0.2, L + 0.03]} radius={0.045} smoothness={3} receiveShadow>
        <meshStandardMaterial {...cloth("linen")} color={SHEET} roughness={0.95} metalness={0} />
      </RoundedBox>
      <Bedding colour={LINEN} />
    </group>
  );
}

/**
 * The bedroom storage, which in the real room is one continuous run down the
 * long wall: floor-to-ceiling double doors at the door end, then wall-hung
 * units bridging over the head of the bed with a ledge under them.
 *
 * Split into two components rather than one, because the two halves stand at
 * different depths and only the tall half has a floor footprint to collide
 * against.
 */

/** Anodised aluminium: the wardrobe door frames and nothing else in the flat. */
const ANODISED = { color: "#8d9095", roughness: 0.32, metalness: 0.85 };

/** Where the coats hang while the doors are shut, from the hinge side to the middle. */
const COATS_AT = {
  left: [0.04, 0.11, 0.18, 0.26, 0.41],
  right: [-0.04, -0.12, -0.19, -0.26, -0.48],
} as const;
/** Snow that came in under the coats. Place, half width and height. */
const DRIFT = [
  [-0.42, 0.24, 0.05],
  [-0.22, 0.34, 0.075],
  [0.08, 0.42, 0.06],
  [0.33, 0.3, 0.085],
  [0.47, 0.2, 0.05],
];
const wool = new THREE.Vector3();

/**
 * The tall half: two mirrored doors that open from the middle, facing the
 * bedroom door. Behind the coats is the way into the forest. Nothing says so
 * until the doors are open.
 */
export function MirrorWardrobe({
  position,
  rotation = [0, 0, 0],
  width,
  oak,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  oak: Surface;
}) {
  const txt = text[useRoomLang()];
  const forest = forestText[useRoomLang()];
  const H = 2.36;
  const D = 0.58;
  const F = 0.035;
  const lw = width / 2;
  const stock = useMemo(() => wardrobeStock(H - 0.22 + 0.009), [H]);
  const verbs = leafText[useRoomLang()];
  const way = useContext(WayInContext);
  const [open, setOpen] = useState(false);
  const leaves = useRef<(THREE.Group | null)[]>([]),
    coats = useRef<(THREE.Group | null)[]>([]);
  useEase(open, (e) => {
    [-1, 1].forEach((s, i) => {
      leaves.current[i]?.rotation.set(0, s * 1.6 * e, 0);
      coats.current[i]?.scale.setX(1 - 0.5 * e);
    });
  });
  const toggle = () => {
    if (!open) way.near("forest");
    setOpen(!open);
  };

  // Filled in when somebody comes near, so the flat does not pay for it at the start.
  const wood = useMemo(() => {
    const t = new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => wood.dispose(), [wood]);
  const asked = useRef(false);
  /** The furthest from the coats since the last time through. Only a step towards them goes in. */
  const furthest = useRef(0);
  useFrame(({ camera }) => {
    const at = COATS.worldToLocal(wool.copy(camera.position));
    if (!asked.current && at.length() < 3.4) {
      asked.current = true;
      new THREE.ImageLoader().load("/place/forest-view.webp", (img) => {
        wood.image = img;
        wood.needsUpdate = true;
      });
    }
    furthest.current = Math.max(furthest.current, at.z);
    if (!open || Math.abs(at.x) > 0.35 || at.z > 1 || furthest.current - at.z < 0.15) return;
    furthest.current = at.z;
    way.enter("forest");
  });

  const pane = useMemo(() => new THREE.PlaneGeometry(lw - F * 2, H - F * 2), [lw]);
  useEffect(() => () => pane.dispose(), [pane]);

  /** One leaf: an aluminium panel with a mirror laid on its face. */
  const leaf = (z: number) => (
    <>
      <RoundedBox position={[0, H / 2, z]} args={[lw, H, 0.018]} radius={0.003} smoothness={1} castShadow>
        <meshStandardMaterial {...ANODISED} />
      </RoundedBox>
      {/* Darker and fully metal when not live: most of what the reflector shows
          is the dim room, and dim glass here reads as a lit panel. */}
      <LiveMirror
        geometry={pane}
        position={[0, H / 2, z + 0.011]}
        fallback={<meshStandardMaterial color="#5a5e5b" roughness={0.22} metalness={1} />}
      />
    </>
  );

  return (
    <group position={position} rotation={rotation} userData={CUPBOARD}>
      {/* 4mm up: a base on the floor plane flickers. */}
      <group position={[0, H / 2 + 0.004, 0]}>
        <OpenBox
          width={width}
          height={H}
          depth={D}
          material={<meshStandardMaterial {...oak} color={OAK.carcass} roughness={0.72} metalness={0} />}
        />
      </group>

      {/* rail and shelf, which is all a hanging wardrobe is */}
      <mesh position={[0, H - 0.36, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, width - 0.06, 10]} />
        <meshStandardMaterial color="#8d9095" roughness={0.32} metalness={0.85} />
      </mesh>
      <mesh position={[0, H - 0.22, -0.01]} receiveShadow>
        <boxGeometry args={[width - 0.04, 0.018, D - 0.05]} />
        <meshStandardMaterial color={OAK.back} roughness={0.8} metalness={0} />
      </mesh>
      <Stock items={stock} />
      <primitive object={COATS} position={[0, 1.5, -D / 2 + 0.12]} />
      <Interactive
        label={forest.behind}
        verb={forest.stepIn}
        disabled={!open}
        onActivate={() => way.enter("forest")}
      >
        <group userData={NO_MERGE}>
          {(["left", "right"] as const).map((side, i) => (
            <group
              key={side}
              ref={(g) => void (coats.current[i] = g)}
              position={[(i ? 1 : -1) * (width / 2 - 0.055), H - 0.36, 0]}
            >
              <Coats x={COATS_AT[side]} y={0} seed={i ? 5 : 2} />
            </group>
          ))}
          <mesh position={[0, H / 2, -D / 2 + 0.03]}>
            <planeGeometry args={[width - 0.002, H - 0.004]} />
            <meshBasicMaterial map={wood} toneMapped={false} />
          </mesh>
        </group>
        {DRIFT.map(([x, r, h]) => (
          <mesh key={x} position={[x, 0.012, -D / 2 + 0.06]} scale={[r, h, 0.16 + r * 0.3]}>
            <sphereGeometry args={[1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#b9c4de" roughness={0.95} emissive="#7f90b8" emissiveIntensity={0.42} />
          </mesh>
        ))}
      </Interactive>

      <Interactive label={txt.wardrobe} verb={open ? verbs.close : verbs.open} onActivate={toggle}>
        {[-1, 1].map((s, i) => (
          <group key={s} position={[(s * width) / 2, 0, D / 2 + 0.01]}>
            <group ref={(g) => void (leaves.current[i] = g)} userData={MERGE_LEAF}>
              <group position={[(-s * lw) / 2, 0, 0]}>
                {leaf(0)}
                <RoundedBox
                  position={[-s * (lw / 2 - 0.05), H / 2, 0.026]}
                  args={[0.014, 0.34, 0.03]}
                  radius={0.006}
                  smoothness={2}
                >
                  <meshStandardMaterial {...ANODISED} />
                </RoundedBox>
              </group>
            </group>
          </group>
        ))}
      </Interactive>
    </group>
  );
}

/**
 * The wall-hung half: two rows of handleless doors over the bed, with a shallow
 * ledge under them. `bottom` clears the pillows; anything lower and the bed
 * stops looking like somewhere you would sit up.
 */
export function OverbedUnits({
  position,
  rotation = [0, 0, 0],
  width,
  cols = 3,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  cols?: number;
}) {
  const txt = text[useRoomLang()];
  const bottom = 1.3;
  const top = 2.36;
  const H = top - bottom;
  const D = 0.38;
  const w = width / cols;
  const rowH = H / 2;
  const stock = useMemo(() => overbedStock(width, cols, bottom, rowH), [width, cols, bottom, rowH]);

  return (
    <group position={position} rotation={rotation} userData={CUPBOARD}>
      {/* The two rows are separate carcasses, which is what the reveal between
          them is the end of. */}
      {[0, 1].map((row) => (
        <group key={row} position={[0, bottom + rowH * (row + 0.5), 0]}>
          <OpenBox
            width={width}
            height={rowH}
            depth={D}
            material={<meshStandardMaterial color={PAINT.kitchen} roughness={0.72} metalness={0} />}
          />
        </group>
      ))}

      {/* a partition between the columns, through both rows */}
      {Array.from({ length: cols - 1 }, (_, k) => (
        <mesh key={k} position={[-width / 2 + w * (k + 1), bottom + H / 2, -0.01]} receiveShadow>
          <boxGeometry args={[0.016, H - 0.004, D - 0.02]} />
          <meshStandardMaterial color={PAINT.kitchen} roughness={0.72} metalness={0} />
        </mesh>
      ))}
      <Stock items={stock} />

      {/* Doors separated by a reveal. Push-open in the real room, so no
          handles — the shadow gaps are the whole detail. Each hinges on the
          side away from the middle of the run. */}
      {Array.from({ length: cols * 2 }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = -width / 2 + w * (col + 0.5);
        const cy = bottom + rowH * (row + 0.5);
        const hw = (w - 0.016) / 2;
        const right = col === cols - 1;
        return (
          <Door
            key={i}
            label={txt.cupboard}
            pivot={[cx + (right ? hw : -hw), cy, D / 2]}
            angle={right ? DOOR_OPEN : -DOOR_OPEN}
          >
            <RoundedBox position={[cx, cy, D / 2 + 0.01]} args={[w - 0.006, rowH - 0.006, 0.018]} radius={0.003} smoothness={1} castShadow>
              <meshStandardMaterial color={PAINT.kitchen} roughness={0.6} metalness={0} />
            </RoundedBox>
          </Door>
        );
      })}
    </group>
  );
}

/** The built-out lower half of the bedroom's south wall. Its top is the shelf
 *  beside the bed, so the bed and anything on the wall start from its face. */
export const BED_LEDGE = { d: 0.1, h: 1.04 };

export function BedLedge() {
  const { x0, x1, z1 } = ZONES.bedroom;
  const { d, h } = BED_LEDGE;
  const L = x1 - x0;
  return (
    <group position={at((x0 + x1) / 2, 0, z1)}>
      {/* 20mm into the wall, so no face is shared with it */}
      <mesh position={[0, h / 2, (0.02 - d) / 2]} castShadow receiveShadow>
        <boxGeometry args={[L, h, d + 0.02]} />
        <meshStandardMaterial color={PAINT.white} roughness={0.96} metalness={0} />
      </mesh>
      <mesh position={[0, 0.05, -d - 0.006]} receiveShadow>
        <boxGeometry args={[L, 0.1, 0.012]} />
        <meshStandardMaterial color={PAINT.trim} roughness={0.7} metalness={0} />
      </mesh>
    </group>
  );
}
