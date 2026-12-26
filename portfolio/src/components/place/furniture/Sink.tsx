"use client";

import { useState } from "react";
import type { Dict } from "@/lib/i18n";
import { Interactive, Occluder } from "../interaction";
import { MERGE_STATIC } from "../StaticMerge";
import { useRoomLang } from "../lang";
import { STEEL, VOID, frame, marks, sweep, turned } from "./parts";
import { TAP, Water } from "./shared";

const text: Dict<{ kitchenTap: string; turnOff: string; runTap: string }> = {
  en: { kitchenTap: "the kitchen tap", turnOff: "turn it off", runTap: "run the tap" },
  no: { kitchenTap: "kjøkkenkranen", turnOff: "skru av", runTap: "skru på vannet" },
};

/** The hole the bowl needs in the worktop. The run cuts it and the sink fills
 *  it, so the two read the size from here rather than from each other. */
export const SINK_HOLE = { w: 0.42, d: 0.36 };

/** How far the rim laps onto the oak on each side. */
const LAP = 0.02;
const DEEP = 0.15;
/** Corner radius of the well. */
const R = 0.05;
/** The rim, the roll over its inner edge, the walls and the dished floor, as
 *  one pressing. Past LAP the section must stay inside the hole. */
const BOWL = [
  [0, -0.001],
  [0.0004, 0.0012],
  [0.0018, 0.0022],
  [0.0175, 0.0022, R + 0.006],
  [0.0208, 0.0014, R + 0.004],
  [0.0232, -0.0012, R + 0.002],
  [0.0242, -0.006, R],
  [0.03, -DEEP + 0.026, R],
  [0.0335, -DEEP + 0.012, R],
  [0.043, -DEEP + 0.003, R],
  [0.056, -DEEP, R],
] as const;

/** Drain holes: a ring of twelve round a ring of six. */
const HOLES = [
  [0.0245, 12],
  [0.0135, 6],
].flatMap(([r, n]) =>
  Array.from({ length: n }, (_, i): [number, number, number] => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, 0.0058];
  }),
);

const STRAINER = turned([[0.044, 0], [0.0435, 0.0014], [0.041, 0.002], [0.035, 0.0012], [0.032, -0.0014], [0.03, -0.0022]]);
const KNOB = turned([[0.007, -0.002], [0.0055, 0.002], [0.0075, 0.007], [0.006, 0.0092]], 3);

/** Where the mixer stands on the back rail, and its arc over the bowl. */
const TAP_Z = -0.24;
const ARC = 0.09;
const BODY = turned([
  [0.0285, 0.9],
  [0.0285, 0.9035],
  [0.027, 0.9055],
  [0.0215, 0.9065],
  [0.0205, 0.909],
  [0.0205, 0.994],
  [0.0195, 0.9965],
  [0.0135, 0.9985],
  [0.0128, 1.002],
  [0.0128, 1.06],
]);
const SPRAY = turned([
  [0.0115, 0.9905],
  [0.0152, 0.9905],
  [0.0166, 0.9925],
  [0.0166, 1.014],
  [0.0155, 1.0155],
  [0.0155, 1.0175],
  [0.0166, 1.019],
  [0.0162, 1.038],
  [0.0134, 1.0435],
  [0.0128, 1.046],
  [0.0128, 1.06],
]);

/**
 * A single-bowl inset sink and its mixer. The bowl is a real well hung through
 * the worktop: everything else on a counter sits on the top, and a sink only
 * works once the hole is real.
 */
export function Sink({ position }: { position: [number, number, number] }) {
  const txt = text[useRoomLang()];
  /** The oak's top face. The rim starts a hair over it: flush would share a
   *  plane with the wood it laps onto, and a shared plane flickers. */
  const TOP = 0.9015;
  const steel = <meshStandardMaterial {...STEEL} color="#b2b8ba" roughness={0.3} />;
  const tap = <meshStandardMaterial {...TAP} envMapIntensity={2.2} />;
  const dark = <meshStandardMaterial {...VOID} />;
  const [on, setOn] = useState(false);

  return (
    <group position={position}>
      <Occluder>
        <mesh
          geometry={sweep(SINK_HOLE.w + LAP * 2, SINK_HOLE.d + LAP * 2, 0.026, BOWL, { cap: true, up: true, seg: 6 })}
          position={[0, TOP, 0]}
          receiveShadow
        >
          {steel}
        </mesh>
      </Occluder>

      {/* the waste: a dished flange, its strainer and the knob you lift it by */}
      <group position={[0, TOP - DEEP + 0.0042, -0.04]}>
        <mesh geometry={STRAINER}>{steel}</mesh>
        <mesh geometry={marks(HOLES)} position={[0, -0.0012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          {dark}
        </mesh>
        <mesh geometry={KNOB}>{steel}</mesh>
      </group>
      {/* the overflow, high on the back wall */}
      <group position={[0, TOP - 0.036, -SINK_HOLE.d / 2 + 0.0085]}>
        <mesh geometry={frame(0.05, 0.014, 0.007, 0.0028, 0.002, 0.0008)}>{steel}</mesh>
        <mesh geometry={sweep(0.046, 0.01, 0.005, [[0, 0], [0, 0.0008]], { cap: true })}>{dark}</mesh>
      </group>

      {/* Mixer on the back rail: a flange and body, a half-round gooseneck and
          a pull-out spray over the bowl. The arc is a half torus turned into
          the run's z, so both its ends land on the straight parts. */}
      <Interactive
        label={txt.kitchenTap}
        verb={on ? txt.turnOff : txt.runTap}
        onActivate={() => setOn((o) => !o)}
      >
        <group userData={MERGE_STATIC}>
          <mesh geometry={BODY} position={[0, 0, TAP_Z]} castShadow>
            {tap}
          </mesh>
          <mesh position={[0, 1.06, TAP_Z + ARC]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[ARC, 0.0128, 20, 48, Math.PI]} />
            {tap}
          </mesh>
          <mesh geometry={SPRAY} position={[0, 0, TAP_Z + ARC * 2]} castShadow>
            {tap}
          </mesh>
          {/* the aerator in the mouth of the spray */}
          <mesh position={[0, 0.9898, TAP_Z + ARC * 2]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.0118, 20]} />
            {dark}
          </mesh>
          {/* the valve, off the side of the body, that the lever turns on */}
          <mesh geometry={turned([[0.0135, 0.015], [0.0135, 0.034], [0.0125, 0.0355]])} position={[0, 0.968, TAP_Z]} rotation={[0, 0, -Math.PI / 2]}>
            {tap}
          </mesh>
        </group>
        {/* The lever is turned out with the tap: it is the one part that says
            which way the mixer is set. */}
        <group position={[0.043, 0.968, TAP_Z]} rotation={[on ? 0.75 : 0.12, 0, 0]}>
          <mesh geometry={turned([[0.0133, -0.0065], [0.0133, 0.0055], [0.012, 0.007]])} rotation={[0, 0, -Math.PI / 2]}>
            {tap}
          </mesh>
          <mesh geometry={turned([[0.0045, 0.008], [0.0038, 0.05], [0.0048, 0.084], [0.0044, 0.087], [0.003, 0.0885]], 4)}>
            {tap}
          </mesh>
        </group>
      </Interactive>

      {on && (
        <group position={[0, 0.99, TAP_Z + ARC * 2]}>
          <Water radius={0.009} height={0.99 - (TOP - DEEP) - 0.004} />
        </group>
      )}
    </group>
  );
}
