"use client";

import * as THREE from "three";
import type { Dict } from "@/lib/i18n";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { MyStuff } from "../Contents";
import { Door, OpenBox } from "../openable";
import { MERGE_STATIC } from "../StaticMerge";
import { useRoomLang } from "../lang";
import { BLACK, BRIGHT, GLOSS, STEEL, VOID, brushed, drawn, frame, marks, plate, readout, sweep, turned } from "./parts";

/** The cooking bay: the oven, the hob over it and the extractor over that. */

const text: Dict<{ oven: string }> = {
  en: { oven: "the oven" },
  no: { oven: "stekeovnen" },
};

/** The oven's front, in its bay's frame. KitchenRun keeps its joinery off this
 *  much of the "oven" bay, or a panel stands in front of the cavity. */
export const OVEN = { w: 0.6, h: 0.59, y: 0.24, z: 0.3 };

/** The fixed control strip along the top. The door is what is left under it. */
const STRIP = 0.096;
const FRONT = 0.02;

let rack: THREE.CanvasTexture | null = null;

/** A wire shelf as an alpha grid: one plane per rack rather than a mesh per bar. */
function rackTexture(): THREE.CanvasTexture {
  if (rack) return rack;
  const n = 256;
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const x = c.getContext("2d")!;
  x.strokeStyle = "#fff";
  x.lineWidth = 6;
  x.strokeRect(3, 3, n - 6, n - 6);
  x.lineWidth = 3.4;
  for (let i = 1; i < 18; i++) {
    const p = (i * n) / 18;
    x.beginPath();
    x.moveTo(p, 0);
    x.lineTo(p, n);
    x.stroke();
  }
  for (const p of [n * 0.33, n * 0.67]) {
    x.beginPath();
    x.moveTo(0, p);
    x.lineTo(n, p);
    x.stroke();
  }
  rack = new THREE.CanvasTexture(c);
  rack.anisotropy = 8;
  return rack;
}

/** Printed marks and the clock on the control strip. Drawn on black, because
 *  it also serves as the glow. */
const stripGlass = () =>
  drawn("ovenStrip", 1024, 160, (g) => {
    g.fillStyle = "#08080a";
    g.fillRect(0, 0, 1024, 160);
    readout(g, "12:45", 446, 46, 48, "#cfe0d6");
    g.strokeStyle = g.fillStyle = "#b4b5b1";
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Ticks round both knobs: functions on the left, degrees on the right.
    for (const x of [170, 854]) {
      const n = x < 500 ? 8 : 24;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * 54, 80 + Math.sin(a) * 54);
        g.lineTo(x + Math.cos(a) * (i % 4 && n > 8 ? 58 : 62), 80 + Math.sin(a) * (i % 4 && n > 8 ? 58 : 62));
        g.stroke();
      }
    }
    g.font = "500 17px sans-serif";
    [["50", 772, 80], ["150", 790, 28], ["200", 922, 28], ["250", 938, 80]].forEach(([s, x, y]) => g.fillText(String(s), Number(x), Number(y)));
    g.lineWidth = 2.6;
    // top heat, bottom heat, fan
    const box = (x: number, y: number) => {
      g.beginPath();
      g.roundRect(x - 13, y - 11, 26, 22, 3);
      g.stroke();
    };
    const line = (x: number, y: number) => {
      g.beginPath();
      g.moveTo(x - 7, y);
      g.lineTo(x + 7, y);
      g.stroke();
    };
    box(84, 80);
    line(84, 74);
    box(94, 28);
    line(94, 34);
    box(248, 28);
    line(248, 22);
    line(248, 34);
    box(258, 80);
    g.beginPath();
    g.arc(258, 80, 4, 0, Math.PI * 2);
    g.fill();
    // touch marks under the clock
    for (const [i, s] of ["−", "◷", "+"].entries()) g.fillText(s, 470 + i * 42, 126);
  });

/** The door glass: a printed border that breaks up into dots at the window. */
const doorGlass = () =>
  drawn("ovenDoor", 512, 432, (g) => {
    g.fillStyle = "#0a0a0c";
    g.fillRect(0, 0, 512, 432);
    const [x0, y0, w, h] = [64, 92, 384, 276];
    const back = g.createLinearGradient(0, y0, 0, y0 + h);
    back.addColorStop(0, "#141211");
    back.addColorStop(0.55, "#262220");
    back.addColorStop(1, "#141211");
    g.fillStyle = back;
    g.beginPath();
    g.roundRect(x0, y0, w, h, 14);
    g.fill();
    // A shelf, just made out behind the glass.
    g.strokeStyle = "rgba(168,164,156,0.2)";
    g.lineWidth = 2.4;
    for (const y of [y0 + 96, y0 + 186]) {
      g.beginPath();
      g.moveTo(x0 + 14, y);
      g.lineTo(x0 + w - 14, y);
      g.stroke();
      g.save();
      g.lineWidth = 1.2;
      for (let x = x0 + 22; x < x0 + w - 14; x += 14) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 6);
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = "#0a0a0c";
    for (let k = 0; k < 4; k++) {
      const r = 2.5 - k * 0.5;
      const i = 3 + k * 6;
      for (let x = x0 + i; x <= x0 + w - i; x += 6)
        for (const y of [y0 + i, y0 + h - i]) {
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      for (let y = y0 + i; y <= y0 + h - i; y += 6)
        for (const x of [x0 + i, x0 + w - i]) {
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
    }
  });

/** Placed as a child of the run, in the run's own frame. */
export function Oven({ position }: { position: [number, number, number] }) {
  const txt = text[useRoomLang()];
  const { w: W, h: H, y: Y, z: Z } = OVEN;
  const doorH = H - STRIP - 0.003;
  /** The cavity: inside the face frame, and set back so its mouth meets it. */
  const CW = W - 0.076;
  const CH = doorH - 0.076;
  const CD = 0.5;
  const CZ = 0.04;
  const cy = Y + doorH / 2;
  const lower = cy - 0.1;
  const bright = <meshStandardMaterial {...BRIGHT} />;
  const steel = <meshStandardMaterial {...STEEL} map={brushed()} />;
  const black = <meshStandardMaterial {...BLACK} />;
  const dark = <meshStandardMaterial {...VOID} />;
  const enamel = <meshStandardMaterial color="#25262a" roughness={0.4} metalness={0.15} />;

  return (
    <group position={position}>
      <group position={[0, cy, CZ]}>
        <OpenBox width={CW} height={CH} depth={CD} thickness={0.004} material={enamel} />
      </group>

      {/* the face frame round the cavity, and the seal the door closes on */}
      <mesh geometry={frame(W, doorH, 0.003, 0.04, 0.012, 0.0015)} position={[0, cy, Z - 0.014]}>
        {black}
      </mesh>
      <mesh geometry={frame(CW + 0.024, CH + 0.024, 0.02, 0.009, 0.003, 0.0014)} position={[0, cy, Z - 0.0025]}>
        {dark}
      </mesh>

      {/* two wire racks, and a tray on the lower one */}
      {[lower, cy + 0.06].map((ry) => (
        <mesh key={ry} position={[0, ry, CZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[CW - 0.02, CD - 0.04]} />
          <meshStandardMaterial
            color="#9aa0a5"
            roughness={0.35}
            metalness={0.8}
            alphaMap={rackTexture()}
            alphaTest={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {/* the ledges the racks slide on */}
      {[lower, cy - 0.02, cy + 0.06].flatMap((ry) =>
        [-1, 1].map((s) => (
          <mesh key={`${ry}${s}`} position={[s * (CW / 2 - 0.006), ry - 0.006, CZ]}>
            <boxGeometry args={[0.011, 0.006, CD - 0.03]} />
            {enamel}
          </mesh>
        )),
      )}
      <MyStuff>
        <group userData={MERGE_STATIC}>
          <RoundedBox position={[0, lower + 0.012, CZ]} args={[CW - 0.08, 0.02, CD - 0.1]} radius={0.004} smoothness={3}>
            <meshStandardMaterial color="#1f2023" roughness={0.4} metalness={0.4} />
          </RoundedBox>
        </group>
      </MyStuff>

      {/* the fan cover on the back wall, and the lamp in the top corner */}
      <mesh position={[0, cy, CZ - CD / 2 + 0.003]}>
        <circleGeometry args={[0.11, 32]} />
        <meshStandardMaterial color="#44474b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh
        geometry={marks(
          [0.03, 0.055, 0.08].flatMap((r, k) =>
            Array.from({ length: 8 + k * 6 }, (_, i): [number, number, number] => {
              const a = (i / (8 + k * 6)) * Math.PI * 2;
              return [Math.cos(a) * r, Math.sin(a) * r, 0.009];
            }),
          ),
          8,
        )}
        position={[0, cy, CZ - CD / 2 + 0.005]}
      >
        {dark}
      </mesh>
      <mesh position={[-CW / 2 + 0.002, cy + CH / 2 - 0.06, CZ - 0.12]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.035, 0.035]} />
        <meshBasicMaterial color="#ffd9a0" />
      </mesh>

      {/* The control strip: fixed, in line with the door under it. */}
      <group position={[0, Y + H - STRIP / 2, Z - 0.002]}>
        <mesh geometry={sweep(W, STRIP, 0.003, [[0, 0], [0, FRONT - 0.002], [0.0006, FRONT - 0.0006], [0.002, FRONT], [0.0035, FRONT]])}>
          {steel}
        </mesh>
        <mesh position={[0, 0, FRONT - 0.0005]}>
          <planeGeometry args={[W - 0.0065, STRIP - 0.0065]} />
          <meshStandardMaterial {...GLOSS} map={stripGlass()} emissive="#ffffff" emissiveMap={stripGlass()} emissiveIntensity={0.4} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.198, 0, FRONT]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh geometry={turned([[0.025, 0], [0.025, 0.0016], [0.0235, 0.0024]])}>{dark}</mesh>
            <mesh geometry={turned([[0.0225, 0.0015], [0.021, 0.0165], [0.0203, 0.0184], [0.0186, 0.0195], [0.017, 0.019]])} castShadow>
              {bright}
            </mesh>
            <mesh position={[0, 0.0202, -0.0125]}>
              <boxGeometry args={[0.0016, 0.001, 0.008]} />
              {dark}
            </mesh>
          </group>
        ))}
      </group>

      {/* The door drops forward off its bottom edge, the way an oven does and
          nothing else in the flat. */}
      <Door label={txt.oven} pivot={[0, Y, Z]} axis="x" angle={1.5}>
        <group position={[0, cy, Z + 0.001]}>
          {/* One sheet of glass over the whole front. */}
          <mesh geometry={plate(W - 0.002, doorH - 0.002, 0.003, FRONT - 0.003, 0.0022)} castShadow>
            <meshStandardMaterial {...GLOSS} map={doorGlass()} />
          </mesh>
          {/* the steel cap along its top edge */}
          <RoundedBox position={[0, doorH / 2 - 0.003, 0.008]} args={[W - 0.002, 0.006, 0.0185]} radius={0.0015} smoothness={1}>
            <meshStandardMaterial {...STEEL} />
          </RoundedBox>
          {/* the bar handle, standing off on two posts */}
          <group position={[0, doorH / 2 - 0.045, FRONT - 0.004]}>
            <mesh
              geometry={turned([[0, 0], [0.007, 0], [0.0092, 0.002], [0.0092, 0.498], [0.007, 0.5]], 5)}
              position={[0.25, 0, 0.034]}
              rotation={[0, 0, Math.PI / 2]}
              castShadow
            >
              {bright}
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} geometry={turned([[0.0085, 0], [0.006, 0.003], [0.006, 0.032]], 4)} position={[s * 0.215, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                {bright}
              </mesh>
            ))}
          </group>
          {/* the inside of the door: a pressed liner round the inner glass */}
          <mesh geometry={frame(W - 0.05, doorH - 0.04, 0.012, 0.055, 0.007, 0.003)} rotation={[0, Math.PI, 0]}>
            {enamel}
          </mesh>
          <mesh position={[0, 0, -0.003]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[W - 0.155, doorH - 0.145]} />
            <meshStandardMaterial {...GLOSS} map={doorGlass()} />
          </mesh>
        </group>
      </Door>
    </group>
  );
}

const ZONES_AT: [number, number, number][] = [
  // x and z in metres from the middle of the glass, and the zone's radius
  [-0.142, -0.118, 0.072],
  [0.142, -0.118, 0.09],
  [-0.142, 0.092, 0.09],
  [0.142, 0.092, 0.072],
];

/** The print on the hob glass, 512 px over its 0.58 m. */
const hobGlass = () =>
  drawn("hob", 512, 442, (g, rnd) => {
    const S = 512 / 0.58;
    g.fillStyle = "#0c0c0e";
    g.fillRect(0, 0, 512, 442);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(190,190,200,${rnd() * 0.07})`;
      g.fillRect(rnd() * 512, rnd() * 442, 1, 1);
    }
    g.strokeStyle = g.fillStyle = "#9b9c9a";
    for (const [zx, zz, zr] of ZONES_AT) {
      const [x, y, r] = [256 + zx * S, 221 + zz * S, zr * S];
      g.globalAlpha = 0.8;
      g.lineWidth = 1.7;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
      // Short dashes just inside, and a cross to centre a pan on.
      g.globalAlpha = 0.45;
      g.lineWidth = 1.2;
      g.setLineDash([3, 5]);
      g.beginPath();
      g.arc(x, y, r - 7, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
        g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13);
        g.stroke();
      }
    }
    // The touch controls along the front edge.
    const y = 413;
    g.globalAlpha = 0.85;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(118, y, 6, -Math.PI * 0.3, Math.PI * 1.3);
    g.moveTo(118, y - 9);
    g.lineTo(118, y - 2);
    g.stroke();
    g.beginPath();
    g.roundRect(143, y - 2, 10, 8, 1.5);
    g.moveTo(145, y - 2);
    g.arc(148, y - 3, 3, Math.PI, 0);
    g.stroke();
    for (const x of [184, 226, 286, 328]) readout(g, "0", x, y - 7, 14, "#b9522f");
    g.fillStyle = "#9b9c9a";
    for (let i = 0; i < 9; i++) g.fillRect(212 + i * 11, y + 14, 6, i % 4 ? 1.2 : 2.4);
    g.font = "500 15px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("−", 366, y);
    g.fillText("+", 392, y);
    g.globalAlpha = 1;
  });

/** The induction hob, laid on the worktop at 0.9. */
export function Hob({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* The seal under the glass, inset, which is the shadow line it sits on. */}
      <mesh geometry={plate(0.572, 0.492, 0.004, 0.003, 0.0005, true)} position={[0, 0.8995, 0]}>
        <meshStandardMaterial {...VOID} />
      </mesh>
      <mesh geometry={plate(0.58, 0.5, 0.006, 0.0045, 0.002, true)} position={[0, 0.902, 0]} receiveShadow>
        <meshStandardMaterial {...GLOSS} map={hobGlass()} />
      </mesh>
      {/* the ground edge of the glass, which is the part that catches light */}
      <mesh
        geometry={sweep(0.5806, 0.5006, 0.0063, [[0, 0.0005], [0, 0.0026], [0.0007, 0.0041], [0.0018, 0.0049]], { up: true })}
        position={[0, 0.902, 0]}
      >
        <meshStandardMaterial {...STEEL} color="#6f7476" />
      </mesh>
    </group>
  );
}

const grille = () =>
  drawn(
    "hoodFilter",
    64,
    64,
    (g) => {
      g.fillStyle = "#8f9294";
      g.fillRect(0, 0, 64, 64);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          g.fillStyle = "#141516";
          g.beginPath();
          g.ellipse(8 + i * 16 + (j % 2) * 8, 8 + j * 16, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
          if (j % 2 && i === 3) {
            g.beginPath();
            g.ellipse(0, 8 + j * 16, 6, 4, 0, 0, Math.PI * 2);
            g.fill();
          }
        }
    },
    { repeat: [28, 24] },
  );

/** The extractor, a slim hood slung under the wall units over the hob. */
export function Extractor({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const black = <meshStandardMaterial {...BLACK} />;
  const steel = <meshStandardMaterial {...STEEL} map={brushed()} />;
  const dark = <meshStandardMaterial {...VOID} />;
  return (
    <group position={position} rotation={rotation}>
      {/* the casing, and the neck that closes the gap up to the wall unit */}
      <RoundedBox args={[0.6, 0.055, 0.29]} position={[0, 0, -0.005]} radius={0.003} smoothness={2} castShadow>
        {black}
      </RoundedBox>
      <mesh position={[0, 0.0385, -0.02]}>
        <boxGeometry args={[0.54, 0.024, 0.24]} />
        {dark}
      </mesh>
      {/* the pull-out front: a steel bar with the controls let into it */}
      <RoundedBox args={[0.6, 0.036, 0.012]} position={[0, 0.0075, 0.146]} radius={0.002} smoothness={2} castShadow>
        {steel}
      </RoundedBox>
      <mesh geometry={plate(0.11, 0.014, 0.007, 0.001, 0.0005)} position={[0.21, 0.0075, 0.1515]}>
        {black}
      </mesh>
      <mesh geometry={marks([-0.036, -0.012, 0.012, 0.036].map((x) => [x, 0, 0.0055] as const))} position={[0.21, 0.0075, 0.1535]}>
        {steel}
      </mesh>
      {/* the underside: two filters in a steel tray, and a lamp each side */}
      <group position={[0, -0.0275, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.118, 0, 0]}>
            <mesh geometry={frame(0.23, 0.21, 0.006, 0.01, 0.004, 0.0015)}>{steel}</mesh>
            <mesh position={[0, 0, 0.002]}>
              <planeGeometry args={[0.212, 0.192]} />
              <meshStandardMaterial map={grille()} roughness={0.4} metalness={0.4} />
            </mesh>
            <mesh geometry={marks([[s * 0.147, 0, 0.034]], 20)} position={[0, 0, 0.0045]}>
              <meshStandardMaterial color="#14100a" emissive="#ffdcae" emissiveIntensity={1.1} />
            </mesh>
            <mesh geometry={frame(0.044, 0.044, 0.022, 0.006, 0.006, 0.002)} position={[s * 0.147, 0, 0]}>
              {steel}
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
