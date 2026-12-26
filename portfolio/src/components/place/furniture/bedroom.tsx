"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { OAK } from "@/components/materials/oak";
import { cloth } from "@/components/materials/cloth";
import { PAINT } from "@/components/materials/paint";
import { ZONES, at } from "../flat";
import type { Surface } from "@/components/materials/surface";
import { Door, Drawer, OpenBox } from "../openable";
import { Occluder } from "../interaction";
import { LiveMirror } from "../Mirror";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";
import { Items, overbedStock, wardrobeStock } from "../Contents";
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
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <boxGeometry args={[W, 0.34, L]} />
        <meshStandardMaterial {...cloth("linen", [1.7, 0.34])} color="#443f33" roughness={0.94} metalness={0} />
      </mesh>
      {/* mattress under a fitted sheet, proud of the base on every side */}
      <RoundedBox position={[0, 0.44, 0]} args={[W + 0.03, 0.2, L + 0.03]} radius={0.035} smoothness={4} receiveShadow>
        <meshStandardMaterial {...cloth("linen")} color={SHEET} roughness={0.95} metalness={0} />
      </RoundedBox>

      {/* Duvet, made: one slab squared to the base and pulled down off the
          pillows, with the head edge turned back over itself. Overhangs the
          mattress on both long sides so the base still reads as upholstered. */}
      <RoundedBox position={[0, 0.585, 0.25]} args={[W + 0.08, 0.12, L * 0.75]} radius={0.05} smoothness={4} castShadow>
        <meshStandardMaterial {...cloth("linen")} color={LINEN} roughness={0.97} metalness={0} />
      </RoundedBox>
      <RoundedBox position={[0, 0.652, -L * 0.22]} args={[W + 0.08, 0.05, 0.17]} radius={0.025} smoothness={4} castShadow>
        <meshStandardMaterial {...cloth("linen")} color={LINEN} roughness={0.97} metalness={0} />
      </RoundedBox>

      {/* two pillows squared against the head end */}
      <RoundedBox position={[-W * 0.235, 0.6, -L / 2 + 0.26]} args={[0.62, 0.14, 0.38]} radius={0.08} smoothness={4} castShadow>
        <meshStandardMaterial {...cloth("linen")} color={LINEN} roughness={0.97} metalness={0} />
      </RoundedBox>
      <RoundedBox position={[W * 0.235, 0.6, -L / 2 + 0.26]} args={[0.62, 0.14, 0.38]} radius={0.08} smoothness={4} castShadow>
        <meshStandardMaterial {...cloth("linen")} color={LINEN} roughness={0.97} metalness={0} />
      </RoundedBox>
    </group>
  );
}

/**
 * The bedroom storage, which in the real room is one continuous run down the
 * long wall: floor-to-ceiling sliding doors at the door end, then wall-hung
 * units bridging over the head of the bed with a ledge under them.
 *
 * Split into two components rather than one, because the two halves stand at
 * different depths and only the tall half has a floor footprint to collide
 * against.
 */

/** Anodised aluminium: the sliding-door frames and nothing else in the flat. */
const ANODISED = { color: "#8d9095", roughness: 0.32, metalness: 0.85 };

/** Where the wardrobe mirrors reflect for real: the bedroom and the half metre
 *  in front of its door. */
/**
 * The tall half: two mirrored sliding doors in an aluminium frame, facing the
 * bedroom door. One reflector plane spans both leaves and the centre stile is
 * drawn over it — two reflector meshes would cost two render targets for a
 * seam nobody can see.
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
  const H = 2.36;
  const D = 0.58;
  const F = 0.035;
  const lw = width / 2;
  const stock = useMemo(() => wardrobeStock(width, H - 0.36, H - 0.22 + 0.009), [width, H]);

  const pane = useMemo(() => new THREE.PlaneGeometry(lw - F * 2, H - F * 2), [lw]);
  useEffect(() => () => pane.dispose(), [pane]);

  /** One leaf: an aluminium panel with a mirror laid on its face. */
  const leaf = (z: number) => (
    <>
      <mesh position={[0, H / 2, z]} castShadow>
        <boxGeometry args={[lw, H, 0.018]} />
        <meshStandardMaterial {...ANODISED} />
      </mesh>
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
    <group position={position} rotation={rotation}>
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
      <Items items={stock} />

      {/* Two leaves in two tracks, the front one the only one that moves — that
          is what a slider is, and it is why the carcass behind is only ever
          half open. The pair used to be one reflector plane with the meeting
          stile drawn over it, which cost one render target instead of two; a
          leaf that slides cannot share a plane with the one it slides over. */}
      {/* The fixed leaf is not a target, but the crosshair must not see the
          wardrobe's contents through it. */}
      <Occluder>
        <group position={[lw / 2, 0, 0]}>{leaf(D / 2 + 0.01)}</group>
      </Occluder>
      <Drawer label={txt.wardrobe} to={[lw, 0, 0]}>
        <group position={[-lw / 2, 0, 0]}>{leaf(D / 2 + 0.032)}</group>
      </Drawer>

      {/* head and foot track */}
      {[H - F / 2, F / 2].map((y) => (
        <mesh key={y} position={[0, y, D / 2 + 0.026]}>
          <boxGeometry args={[width, F, 0.056]} />
          <meshStandardMaterial {...ANODISED} />
        </mesh>
      ))}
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
    <group position={position} rotation={rotation}>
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
      <Items items={stock} />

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
            <mesh position={[cx, cy, D / 2 + 0.005]} castShadow>
              <boxGeometry args={[w - 0.016, rowH - 0.016, 0.018]} />
              <meshStandardMaterial color={PAINT.kitchen} roughness={0.6} metalness={0} />
            </mesh>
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
