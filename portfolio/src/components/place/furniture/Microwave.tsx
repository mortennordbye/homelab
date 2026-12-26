"use client";

import { useState } from "react";
import type { Dict } from "@/lib/i18n";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { MicroTown } from "../MicroTown";
import { Door, OpenBox } from "../openable";
import { useRoomLang } from "../lang";
import { BLACK, BRIGHT, GLOSS, STEEL, VOID, brushed, drawn, frame, marks, readout, sweep, turned } from "./parts";

const text: Dict<{ microwave: string }> = {
  en: { microwave: "the microwave" },
  no: { microwave: "mikrobølgeovnen" },
};

const W = 0.46;
const H = 0.27;
const D = 0.34;
/** The oven section. The rest of the width is the control section. */
const CAV = 0.31;
const CAV_X = -W / 2 + CAV / 2;
const PAD_W = W - CAV;
const PAD_X = W / 2 - PAD_W / 2;
/** The door leaf, a hair short of its opening all round. */
const LEAF = { w: CAV - 0.002, h: H - 0.004, t: 0.022 };
const RAIL = 0.017;

/** The door glass: a printed black border round a window with the screen
 *  behind it. */
const doorGlass = () =>
  drawn("microDoor", 512, 440, (g) => {
    g.fillStyle = "#0b0b0d";
    g.fillRect(0, 0, 512, 440);
    const [x0, y0, x1, y1] = [42, 48, 428, 392];
    g.save();
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, 20);
    g.clip();
    const back = g.createLinearGradient(0, y0, 0, y1);
    back.addColorStop(0, "#0c0b0a");
    back.addColorStop(0.62, "#1d1a17");
    back.addColorStop(0.7, "#2c2824");
    back.addColorStop(1, "#171513");
    g.fillStyle = back;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    // The turntable, just made out through the screen.
    g.fillStyle = "rgba(150,140,126,0.16)";
    g.beginPath();
    g.ellipse((x0 + x1) / 2, 322, 150, 25, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.62)";
    for (let j = 0, y = y0; y < y1; y += 5.2, j++)
      for (let x = x0 + (j % 2) * 3; x < x1; x += 6) {
        g.beginPath();
        g.arc(x, y, 2.05, 0, Math.PI * 2);
        g.fill();
      }
    g.restore();
    g.strokeStyle = "rgba(190,190,186,0.4)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(x0 - 5, y0 - 5, x1 - x0 + 10, y1 - y0 + 10, 24);
    g.stroke();
  });

/** The control glass. Drawn on black, because it also serves as the glow. */
const controls = () =>
  drawn("microPad", 270, 512, (g) => {
    g.fillStyle = "#08080a";
    g.fillRect(0, 0, 270, 512);
    readout(g, "12:45", 62, 48, 52, "#f0a63c");
    g.strokeStyle = g.fillStyle = "#a9aaa6";
    g.lineWidth = 2.6;
    g.font = "500 24px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const wave = (x: number, y: number, k: number) => {
      for (let i = 0; i < k; i++) {
        g.beginPath();
        for (let t = 0; t <= 24; t++) g.lineTo(x - 15 + t * 1.25, y + (i - (k - 1) / 2) * 9 + Math.sin(t / 2) * 3);
        g.stroke();
      }
    };
    const pads: ((x: number, y: number) => void)[] = [
      (x, y) => wave(x, y, 3),
      (x, y) => {
        // grill: an element over a line
        g.beginPath();
        for (let i = 0; i <= 6; i++) g.lineTo(x - 15 + i * 5, y - 5 + (i % 2) * 8);
        g.moveTo(x - 15, y + 11);
        g.lineTo(x + 15, y + 11);
        g.stroke();
      },
      (x, y) => {
        // defrost: a snowflake
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          g.beginPath();
          g.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14);
          g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
          g.stroke();
        }
      },
      (x, y) => {
        // clock
        g.beginPath();
        g.arc(x, y, 13, 0, Math.PI * 2);
        g.moveTo(x, y - 8);
        g.lineTo(x, y);
        g.lineTo(x + 6, y + 3);
        g.stroke();
      },
      (x, y) => g.fillText("−", x, y),
      (x, y) => g.fillText("+", x, y),
    ];
    pads.forEach((draw, i) => {
      const [x, y] = [82 + (i % 2) * 106, 158 + Math.floor(i / 2) * 52];
      g.globalAlpha = 0.3;
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(x - 44, y - 21, 88, 42, 8);
      g.stroke();
      g.globalAlpha = 1;
      g.lineWidth = 2.6;
      draw(x, y);
    });
    // Ticks round the dial, longer as the time goes up.
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI * (0.75 + (i / 20) * 1.5);
      const [r0, r1] = [80, i % 5 ? 86 : 91];
      g.beginPath();
      g.moveTo(135 + Math.cos(a) * r0, 390 + Math.sin(a) * r0);
      g.lineTo(135 + Math.cos(a) * r1, 390 + Math.sin(a) * r1);
      g.stroke();
    }
    g.font = "500 17px sans-serif";
    g.fillText("0", 62, 474);
    g.fillText("30", 208, 474);
  });

const SIDE_VENTS = Array.from({ length: 33 }, (_, i): [number, number, number, number] => [
  -0.03 + (i % 11) * 0.0095,
  0.05 - Math.floor(i / 11) * 0.03,
  0.0042,
  0.022,
]);

/** The microwave at the far end of the worktop. Its feet reach 4mm under the
 *  origin, to the worktop. */
export function Microwave({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const txt = text[useRoomLang()];
  const [open, setOpen] = useState(false);
  const steel = <meshStandardMaterial {...STEEL} map={brushed()} />;
  const bright = <meshStandardMaterial {...BRIGHT} />;
  const black = <meshStandardMaterial {...BLACK} />;
  const dark = <meshStandardMaterial {...VOID} />;

  return (
    <group position={position} rotation={rotation}>
      {/* The folded steel case: one skin round both sections, open in front. */}
      <mesh
        geometry={sweep(W, H, 0.011, [
          [0, -D / 2],
          [0, D / 2 - 0.004],
          [0.0012, D / 2 - 0.0012],
          [0.004, D / 2],
          [0.008, D / 2],
        ])}
        position={[0, H / 2, 0]}
        castShadow
        receiveShadow
      >
        {steel}
      </mesh>
      {/* the front the door shuts on, and the enamelled cavity in it */}
      <mesh geometry={frame(CAV - 0.008, H - 0.012, 0.006, 0.02, 0.004, 0.001)} position={[CAV_X + 0.002, H / 2, D / 2 - 0.003]}>
        {black}
      </mesh>
      <group position={[CAV_X, H / 2, -0.004]}>
        <OpenBox
          width={CAV - 0.036}
          height={H - 0.02}
          depth={D - 0.012}
          thickness={0.004}
          material={<meshStandardMaterial color="#8e8d88" roughness={0.45} metalness={0} />}
        />
      </group>
      {/* The turntable carries a town, turning while the door is open. */}
      <MicroTown position={[CAV_X, 0.018, 0]} running={open} />

      <Door label={txt.microwave} pivot={[-W / 2, H / 2, D / 2]} angle={-1.9} onToggle={setOpen}>
        <group position={[CAV_X, H / 2, D / 2 + 0.002]}>
          {/* The inner half of the leaf, set back so the edge shows a seam. */}
          <RoundedBox position={[0, 0, 0.004]} args={[LEAF.w - 0.006, LEAF.h - 0.006, 0.008]} radius={0.002} smoothness={1}>
            {black}
          </RoundedBox>
          <mesh geometry={frame(LEAF.w, LEAF.h, 0.007, RAIL, LEAF.t - 0.008, 0.0025)} position={[0, 0, 0.008]} castShadow>
            {steel}
          </mesh>
          <mesh position={[0, 0, LEAF.t - 0.0025]}>
            <planeGeometry args={[LEAF.w - RAIL * 2 + 0.001, LEAF.h - RAIL * 2 + 0.001]} />
            <meshStandardMaterial {...GLOSS} map={doorGlass()} />
          </mesh>
          {/* the bar handle on its two posts, at the free edge */}
          <group position={[LEAF.w / 2 - RAIL - 0.018, 0, LEAF.t - 0.003]}>
            <mesh geometry={turned([[0, 0], [0.0052, 0], [0.0068, 0.0016], [0.0068, 0.1884], [0.0052, 0.19]], 4)} position={[0, -0.095, 0.026]} castShadow>
              {bright}
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} geometry={turned([[0.0062, 0], [0.0045, 0.002], [0.0045, 0.024]], 3)} position={[0, s * 0.076, 0]} rotation={[Math.PI / 2, 0, 0]}>
                {bright}
              </mesh>
            ))}
          </group>
          {/* what you see of the leaf once it is open: the choke and the screen */}
          <mesh geometry={frame(LEAF.w - 0.03, LEAF.h - 0.03, 0.01, 0.022, 0.003, 0.001)} rotation={[0, Math.PI, 0]}>
            <meshStandardMaterial color="#8e8d88" roughness={0.45} metalness={0} />
          </mesh>
        </group>
      </Door>

      {/* The control section: a steel surround, the glass set into it, a dial. */}
      <group position={[PAD_X, H / 2, D / 2 - 0.004]}>
        <mesh geometry={frame(PAD_W - 0.001, LEAF.h, 0.007, 0.012, LEAF.t + 0.002, 0.0025)} castShadow>
          {steel}
        </mesh>
        <mesh position={[0, 0, LEAF.t - 0.0005]}>
          <planeGeometry args={[PAD_W - 0.024, LEAF.h - 0.023]} />
          <meshStandardMaterial {...GLOSS} map={controls()} emissive="#ffffff" emissiveMap={controls()} emissiveIntensity={0.45} />
        </mesh>
        <group position={[0, -0.064, LEAF.t]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh geometry={turned([[0.0225, 0], [0.0225, 0.002], [0.0205, 0.0028]])}>{dark}</mesh>
          <mesh geometry={turned([[0.02, 0.002], [0.0192, 0.013], [0.0185, 0.0148], [0.0168, 0.016], [0.0155, 0.0155]])} castShadow>
            {bright}
          </mesh>
          <mesh position={[0, 0.0164, -0.0115]}>
            <boxGeometry args={[0.0014, 0.0008, 0.006]} />
            {dark}
          </mesh>
        </group>
      </group>

      {/* cooling slots, both sides and the back of the top */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={marks(SIDE_VENTS)} position={[s * (W / 2 + 0.001), H / 2 + 0.03, -0.09]} rotation={[0, (s * Math.PI) / 2, 0]}>
          {dark}
        </mesh>
      ))}
      <mesh geometry={marks(SIDE_VENTS)} position={[PAD_X - 0.02, H + 0.001, -0.11]} rotation={[-Math.PI / 2, 0, 0]}>
        {dark}
      </mesh>

      {/* the feet it stands on, filling the gap down to the worktop */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} geometry={turned([[0.01, 0], [0.012, 0.006]], 3)} position={[sx * (W / 2 - 0.04), -0.0038, sz * (D / 2 - 0.04)]}>
            {black}
          </mesh>
        )),
      )}
    </group>
  );
}
