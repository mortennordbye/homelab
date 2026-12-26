"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { lightWood } from "@/components/materials/paint";
import { MERGE_STATIC } from "../StaticMerge";

/** `MARKS.coffeeTable` must match: it is what you walk into. */
const W = 0.4;
const L = 1;
export const COFFEE_TABLE_TOP = 0.42;
const H = COFFEE_TABLE_TOP;
const TOP = 0.024;
const LIP = 0.014;
const LEG = 0.052;
/** Oiled, so deeper than the TV bench in the same oak. */
const TINT = "#ead0b4";

/** The oak coffee table. Origin on the floor, long side along x, and the
 *  raised lip on the -z side. */
export function CoffeeTable({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const along = <meshStandardMaterial {...lightWood("oakVeneer", [1, 1], true, 0.5)} color={TINT} metalness={0} />;
  const upright = <meshStandardMaterial {...lightWood("oakVeneer", [0.2, 1], false, 0.55)} color={TINT} metalness={0} />;
  const top = lightWood("oakVeneer", [1, 1], false, 0.5);
  const under = H - TOP;
  const lx = L / 2 - 0.1;
  const lz = W / 2 - 0.045;

  return (
    <group position={position} rotation={rotation} userData={MERGE_STATIC}>
      <RoundedBox args={[L, TOP, W]} radius={0.007} position={[0, H - TOP / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...top} color={TINT} metalness={0} />
      </RoundedBox>
      <RoundedBox args={[L, TOP + LIP, 0.016]} radius={0.006} position={[0, H - (TOP - LIP) / 2, -W / 2 + 0.006]} receiveShadow>
        <meshStandardMaterial {...top} color={TINT} metalness={0} />
      </RoundedBox>
      {/* the groove that runs along the lip */}
      <mesh position={[0, H + 0.0006, -W / 2 + 0.034]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[L - 0.012, 0.0035]} />
        <meshStandardMaterial color="#4a3420" roughness={0.9} metalness={0} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, under - 0.028, s * lz]} receiveShadow>
          <boxGeometry args={[lx * 2, 0.056, 0.02]} />
          {along}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * lx, under - 0.028, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
          <boxGeometry args={[lz * 2, 0.056, 0.02]} />
          {along}
        </mesh>
      ))}
      {/* Four-sided cylinders: square legs that taper to the floor. */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <group key={`${sx}${sz}`} position={[sx * lx, under / 2, sz * lz]} rotation={[-sz * 0.03, 0, sx * 0.04]}>
            <mesh rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[LEG * Math.SQRT1_2, LEG * 0.45, under, 4, 1]} />
              {upright}
            </mesh>
          </group>
        )),
      )}
    </group>
  );
}
