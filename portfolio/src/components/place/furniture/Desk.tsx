"use client";

import { lightWood } from "@/components/materials/paint";
import { RoundedBox } from "@/components/scene/RoundedBox";
import * as THREE from "three";
import { DESK } from "../flat";
import { MERGE_STATIC } from "../StaticMerge";
import { once } from "./geo";

const { w: W, d: D, top: TOP } = DESK;
const THICK = 0.022;
/** The black strip along the wall side. The veneer is the rest of the depth. */
const STRIP = 0.12;
const SEAM = 0.0015;
const strip = -D / 2 + STRIP / 2;
const LEG_X = 0.7;
const LEG_Z = -0.04;
/** The oval pen tray in the strip. */
const TRAY = { x: 0.58, w: 0.26, d: 0.066, deep: 0.03 };
/** The lid over the sockets. */
const LID = { x: -0.03, w: 0.23, d: 0.094 };
const WALNUT = "#7d7770";
const STEEL = { color: "#17181a", roughness: 0.55, metalness: 0.35 };

function stadium<T extends THREE.Path>(path: T, w: number, d: number, x = 0) {
  const r = d / 2;
  path.absarc(x + w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  path.absarc(x - w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  path.closePath();
  return path;
}

/** A flat shape laid down, with its upper face at y = 0. */
const slab = (shape: THREE.Shape, depth: number) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 })
    .translate(0, 0, -depth)
    .rotateX(-Math.PI / 2);

const stripGeometry = () =>
  once("desk-strip", () => {
    const s = new THREE.Shape();
    const [x, z] = [W / 2, STRIP / 2 - SEAM];
    s.moveTo(-x, -z).lineTo(x, -z).lineTo(x, z).lineTo(-x, z).closePath();
    s.holes.push(stadium(new THREE.Path(), TRAY.w, TRAY.d, TRAY.x));
    return slab(s, THICK);
  });

const trayWall = () =>
  once("desk-tray", () => {
    const s = stadium(new THREE.Shape(), TRAY.w + 0.004, TRAY.d + 0.004);
    s.holes.push(stadium(new THREE.Path(), TRAY.w - 0.002, TRAY.d - 0.002));
    return slab(s, TRAY.deep);
  });

/**
 * IKEA MITTZON, 160 by 80, in walnut veneer with the black frame. Origin on the
 * floor under the middle of the top. The visitor sits at +z, the wall is at -z.
 */
export function Desk() {
  const steel = <meshStandardMaterial {...STEEL} />;
  const felt = <meshStandardMaterial color="#1b1c1e" roughness={0.98} metalness={0} />;
  const deep = D - STRIP;

  return (
    <group userData={MERGE_STATIC}>
      <RoundedBox position={[0, TOP - THICK / 2, STRIP / 2]} args={[W, THICK, deep]} radius={0.003} smoothness={2} castShadow receiveShadow>
        <meshStandardMaterial {...lightWood("oakVeneer", [1, 1], true, 0.5)} color={WALNUT} metalness={0} />
      </RoundedBox>

      <mesh geometry={stripGeometry()} position={[0, TOP, strip]} castShadow receiveShadow>
        {steel}
      </mesh>
      <mesh geometry={trayWall()} position={[TRAY.x, TOP - 0.001, strip]}>
        {steel}
      </mesh>
      <mesh position={[TRAY.x, TOP - TRAY.deep, strip]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[TRAY.w, TRAY.d]} />
        {steel}
      </mesh>
      {/* the socket lid: a gap round it, and the slot the cables come up through */}
      <mesh position={[LID.x, TOP + 0.0004, strip]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[LID.w + 0.004, LID.d + 0.004]} />
        <meshStandardMaterial color="#050505" roughness={1} />
      </mesh>
      <mesh position={[LID.x, TOP + 0.0009, strip]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[LID.w, LID.d]} />
        {steel}
      </mesh>
      <mesh position={[LID.x, TOP + 0.0014, strip - 0.034]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.12, 0.012]} />
        <meshStandardMaterial color="#050505" roughness={1} />
      </mesh>

      {/* The felt cable tray under the strip, open toward the room at the top. */}
      <mesh position={[0, TOP - 0.155, strip + 0.015]} receiveShadow>
        <boxGeometry args={[W - 0.06, 0.006, 0.14]} />
        {felt}
      </mesh>
      {[-0.055, 0.085].map((z) => (
        <mesh key={z} position={[0, TOP - (z > 0 ? 0.12 : 0.09), strip + z]} receiveShadow>
          <boxGeometry args={[W - 0.06, z > 0 ? 0.07 : 0.136, 0.005]} />
          {felt}
        </mesh>
      ))}

      {/* the rail between the legs */}
      <RoundedBox position={[0, TOP - THICK - 0.024, LEG_Z]} args={[LEG_X * 2, 0.045, 0.03]} radius={0.003} smoothness={1}>
        {steel}
      </RoundedBox>

      {[-1, 1].map((s) => (
        <group key={s} position={[s * LEG_X, 0, LEG_Z]}>
          {/* the bracket under the top */}
          <RoundedBox position={[0, TOP - THICK - 0.008, 0.04]} args={[0.05, 0.016, 0.56]} radius={0.003} smoothness={1}>
            {steel}
          </RoundedBox>
          {/* The leg is two tubes, and the wider one is the upper. */}
          <RoundedBox position={[0, 0.63, 0]} args={[0.05, 0.2, 0.08]} radius={0.004} smoothness={2} castShadow receiveShadow>
            {steel}
          </RoundedBox>
          <RoundedBox position={[0, 0.29, 0]} args={[0.043, 0.52, 0.072]} radius={0.004} smoothness={2} castShadow receiveShadow>
            {steel}
          </RoundedBox>
          <RoundedBox position={[0, 0.027, 0.02]} args={[0.07, 0.026, 0.72]} radius={0.004} smoothness={2} castShadow receiveShadow>
            {steel}
          </RoundedBox>
          {[-0.31, 0.35].map((z) => (
            <mesh key={z} position={[0, 0.007, z]}>
              <cylinderGeometry args={[0.02, 0.022, 0.014, 16]} />
              {steel}
            </mesh>
          ))}
          {/* height holes on the inside, with a bolt in two of them */}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[-s * 0.0222, 0.24 + i * 0.026, 0]} rotation={[0, (-s * Math.PI) / 2, 0]}>
              <circleGeometry args={[i === 3 || i === 7 ? 0.007 : 0.0035, 12]} />
              <meshStandardMaterial
                color={i === 3 || i === 7 ? "#9a9c9e" : "#040404"}
                roughness={0.4}
                metalness={i === 3 || i === 7 ? 0.8 : 0}
              />
            </mesh>
          ))}
          {/* the bag hook, near the front edge */}
          <group position={[0, TOP - THICK - 0.016, 0.3]}>
            <RoundedBox position={[0, -0.022, 0]} args={[0.018, 0.044, 0.004]} radius={0.0015} smoothness={1}>
              {steel}
            </RoundedBox>
            <RoundedBox position={[0, -0.043, 0.017]} args={[0.018, 0.004, 0.036]} radius={0.0015} smoothness={1}>
              {steel}
            </RoundedBox>
            <RoundedBox position={[0, -0.035, 0.034]} args={[0.018, 0.018, 0.004]} radius={0.0015} smoothness={1}>
              {steel}
            </RoundedBox>
          </group>
        </group>
      ))}
    </group>
  );
}
