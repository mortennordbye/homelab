"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useState } from "react";
import * as THREE from "three";
import type { Dict } from "@/lib/i18n";
import { DancingCat } from "../Cat";
import { useRoomLang } from "../lang";
import { Door, OpenBox } from "../openable";
import { lathe, loft, once, rrect, type V3 } from "./geo";
import { CHROME, DARK, disc } from "./sanitary";

const label: Dict<string> = { en: "the washing machine", no: "vaskemaskinen" };

const ENAMEL = { color: "#c8c9c6", roughness: 0.3, metalness: 0.02, envMapIntensity: 1.4 };
const RING = { color: "#9a9d9e", roughness: 0.32, metalness: 0.45, envMapIntensity: 1.6 };

/** Porthole centre, and the hole behind the door. */
const DOOR_Y = 0.44;
const HOLE = 0.19;

const textures = new Map<string, THREE.CanvasTexture>();

/** Drawn once per name and shared: never dispose. */
function drawn(name: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  let t = textures.get(name);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  textures.set(name, t);
  return t;
}

/** The control panel: programme marks round the dial, a display and touch
 *  keys. 512 by 128 over 0.4 by 0.1 m. */
const panel = () =>
  drawn("panel", 512, 128, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#1d2023");
    g.addColorStop(1, "#121416");
    x.fillStyle = g;
    x.fillRect(0, 0, 512, 128);
    const [cx, cy] = [80, 64];
    x.fillStyle = "#c9ccc8";
    for (let k = 0; k < 14; k++) {
      const a = ((k + 0.5) / 14) * Math.PI * 2 - Math.PI / 2;
      const long = k % 7 === 0;
      x.save();
      x.translate(cx + Math.cos(a) * 45, cy + Math.sin(a) * 45);
      x.rotate(a);
      x.fillRect(0, -1, long ? 9 : 5, 2);
      x.restore();
    }
    x.font = "500 10px sans-serif";
    x.textBaseline = "middle";
    const names = ["Cotton", "Eco 40", "Mix", "Wool", "Rinse", "Spin"];
    names.forEach((n, k) => {
      x.fillStyle = "#b5b8b4";
      x.fillText(n, 146, 19 + k * 18);
      x.fillStyle = k === 1 ? "#ffc27a" : "#4b5054";
      x.beginPath();
      x.arc(138, 19 + k * 18, 2.2, 0, Math.PI * 2);
      x.fill();
    });
    // the display
    x.fillStyle = "#050607";
    x.beginPath();
    x.roundRect(214, 24, 150, 58, 5);
    x.fill();
    x.strokeStyle = "#33383b";
    x.stroke();
    x.fillStyle = "#e8f0ee";
    x.font = "600 34px sans-serif";
    x.fillText("0:58", 226, 55);
    x.font = "500 11px sans-serif";
    x.fillText("40°", 326, 42);
    x.fillText("1400", 326, 60);
    // touch keys under it
    for (let k = 0; k < 5; k++) {
      x.strokeStyle = "#6c7276";
      x.lineWidth = 1.5;
      x.beginPath();
      x.roundRect(214 + k * 31, 94, 25, 16, 8);
      x.stroke();
      x.fillStyle = "#aeb3b0";
      x.fillRect(222 + k * 31, 101, 9, 2);
    }
    // start and pause
    x.strokeStyle = "#d8dbd6";
    x.lineWidth = 2;
    x.beginPath();
    x.arc(442, 64, 27, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = "#d8dbd6";
    x.beginPath();
    x.moveTo(432, 54);
    x.lineTo(432, 74);
    x.lineTo(447, 64);
    x.fill();
    x.fillRect(450, 55, 3, 18);
    x.fillRect(456, 55, 3, 18);
  });

/** Dark glass with the drum just showing through it. */
const porthole = (sheen: boolean) =>
  drawn(`porthole:${sheen}`, 256, 256, (x) => {
    const g = x.createRadialGradient(128, 116, 10, 128, 128, 128);
    g.addColorStop(0, "#0b0d0e");
    g.addColorStop(0.55, "#15181a");
    g.addColorStop(0.8, "#24282a");
    g.addColorStop(0.92, "#0a0b0c");
    g.addColorStop(1, "#050606");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    for (let r = 26; r < 100; r += 12) {
      const n = Math.round((r * Math.PI * 2) / 13);
      for (let k = 0; k < n; k++) {
        const a = ((k + (r % 24 ? 0.5 : 0)) / n) * Math.PI * 2;
        x.fillStyle = `rgba(110,118,120,${0.12 + 0.22 * (r / 100)})`;
        x.beginPath();
        x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1.9, 0, Math.PI * 2);
        x.fill();
      }
    }
    // the drum's three lifters
    x.fillStyle = "rgba(120,126,128,0.22)";
    for (let k = 0; k < 3; k++) {
      x.save();
      x.translate(128, 128);
      x.rotate((k / 3) * Math.PI * 2 + 0.5);
      x.beginPath();
      x.roundRect(62, -8, 42, 16, 6);
      x.fill();
      x.restore();
    }
    if (!sheen) return;
    // the room in the glass: a soft sheen over the upper left
    const s = x.createLinearGradient(40, 30, 130, 130);
    s.addColorStop(0, "rgba(196,190,176,0.5)");
    s.addColorStop(1, "rgba(196,190,176,0)");
    x.fillStyle = s;
    x.beginPath();
    x.arc(128, 128, 112, Math.PI * 0.95, Math.PI * 1.62);
    x.arc(150, 152, 112, Math.PI * 1.55, Math.PI, true);
    x.fill();
  });

/** Perforated steel, 24 by 8 holes over the drum's wall. */
const perforated = () =>
  drawn("perforated", 512, 256, (x) => {
    x.fillStyle = "#7d8284";
    x.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 40; c++) {
        const px = (c + (r % 2) * 0.5 + 0.25) * 12.8;
        const py = (r + 0.5) * 21.33;
        x.fillStyle = "#a4a9ab";
        x.beginPath();
        x.arc(px, py, 3.4, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = "#141617";
        x.beginPath();
        x.arc(px, py, 2.5, 0, Math.PI * 2);
        x.fill();
      }
    }
  });

/** The front panel: a slab with soft edges and the porthole cut through it. */
function frontGeometry() {
  const [hw, hh, r] = [0.299, 0.2915, 0.012];
  const cy = 0.3945;
  const outline = (inset: number, z: number): V3[] =>
    rrect(hw - inset, hh - inset, r, 0, 0, 0, 4, 10).map(([x, , y]) => [x, cy + y, z]);
  const hole = (rad: number, z: number): V3[] =>
    outline(0, 0).map(([x, y]) => {
      const a = Math.atan2(y - DOOR_Y, x);
      return [Math.cos(a) * rad, DOOR_Y + Math.sin(a) * rad, z];
    });
  // Seen from the front the outline runs the other way round.
  const rings = [
    hole(HOLE, 0.274),
    hole(HOLE, 0.297),
    hole(HOLE + 0.004, 0.302),
    outline(0.006, 0.302),
    outline(0.0025, 0.3012),
    outline(0.0007, 0.2985),
    outline(0, 0.295),
    outline(0, 0.272),
  ];
  return loft(rings.map((q) => q.slice().reverse()));
}

const ringGeometry = () =>
  lathe(
    [
      [0.163, 0.3235],
      [0.168, 0.3315],
      [0.176, 0.3355],
      [0.187, 0.336],
      [0.198, 0.332],
      [0.2055, 0.324],
      [0.209, 0.314],
      [0.21, 0.3065],
      [0.208, 0.3035],
    ],
    56,
    "z",
  );

const bezelGeometry = () =>
  lathe([[0.1535, 0.321], [0.155, 0.3265], [0.1585, 0.329], [0.162, 0.3275], [0.164, 0.3225]], 56, "z");

/** The cover glass, domed towards the room. UVs lie flat across it. */
function glassGeometry() {
  const R = 0.156;
  const profile = Array.from({ length: 9 }, (_, k): [number, number] => {
    const r = (k / 8) * R;
    return [r, 0.3245 + 0.017 * (1 - (r / R) ** 2)];
  });
  const g = lathe(profile, 48, "z");
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 + p.getY(i) / (2 * R));
  return g;
}

/** The door's back: a flat rim, and the glass bowl that reaches the drum. */
const backGeometry = () =>
  lathe([[0.206, 0.304], [0.203, 0.3], [0.15, 0.299], [0.142, 0.302]], 48, "z");
const bowlGeometry = () =>
  lathe([[0.146, 0.3], [0.142, 0.285], [0.133, 0.262], [0.118, 0.247], [0.09, 0.238], [0, 0.233]], 40, "z");

/** The gasket: rubber folded between the front panel and the drum. */
const gasketGeometry = () =>
  lathe(
    [
      [0.182, 0.2],
      [0.172, 0.222],
      [0.164, 0.236],
      [0.167, 0.246],
      [0.177, 0.252],
      [0.176, 0.26],
      [0.17, 0.268],
      [0.172, 0.28],
      [0.184, 0.292],
      [0.1885, 0.3],
      [0.193, 0.3025],
      [0.197, 0.3025],
    ],
    48,
    "z",
  );

/** A programme dial with a knurled skirt. */
const dialGeometry = () =>
  once("washer:dial", () => {
    const g = lathe(
      [[0, 0.021], [0.019, 0.021], [0.0215, 0.0205], [0.023, 0.0185], [0.0238, 0.008], [0.0265, 0.005], [0.027, 0]],
      48,
      "z",
    );
    return g;
  });

/** The washing machine the plan marks VM. Origin on the floor at the centre,
 *  door towards local +z. */
export function WashingMachine({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const txt = label[useRoomLang()];
  const [open, setOpen] = useState(false);
  const enamel = <meshStandardMaterial {...ENAMEL} />;
  const dark = <meshStandardMaterial {...DARK} />;
  const chrome = <meshStandardMaterial {...CHROME} />;
  const PANEL_Y = 0.7475;

  return (
    <group position={position} rotation={rotation}>
      {/* the cabinet: sides, back and floor, open to the front panel */}
      <group position={[0, 0.415, -0.014]}>
        <OpenBox width={0.596} height={0.788} depth={0.572} material={enamel} />
      </group>
      {/* what the panel gaps show */}
      {([[0.692, 0.01], [0.807, 0.01], [0.1015, 0.012]] as const).map(([y, h]) => (
        <mesh key={y} position={[0, y, 0.28]}>
          <boxGeometry args={[0.588, h, 0.026]} />
          {dark}
        </mesh>
      ))}

      <mesh geometry={once("washer:front", frontGeometry)} castShadow receiveShadow>
        {enamel}
      </mesh>
      {/* the lid, over the front and both sides */}
      <RoundedBox position={[0, 0.827, 0.003]} args={[0.6, 0.034, 0.606]} radius={0.01} smoothness={3} castShadow receiveShadow>
        {enamel}
      </RoundedBox>
      {/* the control panel, with the glass let into its right side */}
      <RoundedBox position={[0, PANEL_Y, 0.287]} args={[0.598, 0.109, 0.03]} radius={0.007} smoothness={2} receiveShadow>
        {enamel}
      </RoundedBox>
      <RoundedBox position={[0.088, PANEL_Y, 0.302]} args={[0.408, 0.094, 0.004]} radius={0.0019} smoothness={1}>
        {dark}
      </RoundedBox>
      <mesh position={[0.088, PANEL_Y, 0.3048]}>
        <planeGeometry args={[0.404, 0.09]} />
        <meshStandardMaterial map={panel()} roughness={0.22} metalness={0} envMapIntensity={1.4} />
      </mesh>
      <mesh geometry={dialGeometry()} position={[-0.0509, PANEL_Y, 0.305]} castShadow={false}>
        {chrome}
      </mesh>
      <mesh position={[-0.0509 + 0.008, PANEL_Y + 0.0115, 0.3262]} rotation={[0, 0, -0.61]}>
        <boxGeometry args={[0.0022, 0.011, 0.0012]} />
        {dark}
      </mesh>

      {/* the detergent drawer, with a finger slot under its lip */}
      <RoundedBox position={[-0.205, PANEL_Y, 0.3005]} args={[0.156, 0.09, 0.004]} radius={0.0019} smoothness={1}>
        {dark}
      </RoundedBox>
      <RoundedBox position={[-0.205, PANEL_Y + 0.0005, 0.302]} args={[0.152, 0.086, 0.014]} radius={0.005} smoothness={2} castShadow={false}>
        {enamel}
      </RoundedBox>
      <RoundedBox position={[-0.205, PANEL_Y - 0.022, 0.3065]} args={[0.096, 0.024, 0.006]} radius={0.0028} smoothness={2}>
        {dark}
      </RoundedBox>
      <RoundedBox position={[-0.205, PANEL_Y - 0.0095, 0.3095]} args={[0.1, 0.007, 0.009]} radius={0.003} smoothness={2}>
        {enamel}
      </RoundedBox>

      {/* plinth, set back a finger, with the filter flap and its coin slot */}
      <RoundedBox position={[0, 0.0605, 0.279]} args={[0.594, 0.077, 0.03]} radius={0.004} smoothness={1} receiveShadow>
        {enamel}
      </RoundedBox>
      <mesh position={[0.205, 0.061, 0.2945]}>
        <boxGeometry args={[0.126, 0.056, 0.002]} />
        {dark}
      </mesh>
      <RoundedBox position={[0.205, 0.061, 0.2955]} args={[0.122, 0.052, 0.006]} radius={0.0028} smoothness={1}>
        {enamel}
      </RoundedBox>
      <mesh geometry={disc(0.009, 0.002, "z", 16)} position={[0.25, 0.061, 0.2985]}>
        {chrome}
      </mesh>
      <mesh position={[0.25, 0.061, 0.3008]}>
        <boxGeometry args={[0.012, 0.0022, 0.0008]} />
        {dark}
      </mesh>
      {[-0.25, 0.25].flatMap((x) =>
        [-0.24, 0.24].map((z) => (
          <mesh key={`${x},${z}`} position={[x, 0.0135, z]}>
            <cylinderGeometry args={[0.018, 0.022, 0.018, 14]} />
            {dark}
          </mesh>
        )),
      )}

      {/* behind the porthole: gasket, perforated drum, and its lifters */}
      <mesh geometry={once("washer:gasket", gasketGeometry)} position={[0, DOOR_Y, 0]} receiveShadow>
        <meshStandardMaterial color="#4a4d4f" roughness={0.68} metalness={0} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, DOOR_Y, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.185, 0.185, 0.32, 32, 1, true]} />
        <meshStandardMaterial map={perforated()} roughness={0.35} metalness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, DOOR_Y, -0.1]}>
        <circleGeometry args={[0.186, 32]} />
        <meshStandardMaterial map={porthole(false)} roughness={0.4} metalness={0.3} />
      </mesh>
      {[0.9, 3, 5.1].map((a) => (
        <RoundedBox
          key={a}
          position={[Math.cos(a) * 0.168, DOOR_Y + Math.sin(a) * 0.168, 0.05]}
          rotation={[0, 0, a]}
          args={[0.034, 0.034, 0.26]}
          radius={0.014}
          smoothness={2}
          castShadow={false}
        >
          <meshStandardMaterial {...RING} />
        </RoundedBox>
      ))}

      {/* Opens to a right angle and no further. Hinged away from the shower,
          whose corner post stands 0.3m off the machine's other side, and
          stopped before the hall's built-in, which comes through the wall
          behind it: past 90 degrees the leaf reaches both. */}
      {/* Only seen with the door open, and only then dancing. Just above the
          drum's floor, so his feet clear its curve. */}
      <DancingCat position={[0, 0.27, 0.13]} dancing={open} />
      <Door label={txt} pivot={[-0.21, DOOR_Y, 0.3]} angle={-1.5} onToggle={setOpen}>
        <group position={[0, DOOR_Y, 0]}>
          <mesh geometry={once("washer:ring", ringGeometry)} castShadow receiveShadow>
            <meshStandardMaterial {...RING} />
          </mesh>
          <mesh geometry={once("washer:bezel", bezelGeometry)}>{chrome}</mesh>
          <mesh geometry={once("washer:glass", glassGeometry)}>
            <meshStandardMaterial map={porthole(true)} roughness={0.06} metalness={0} envMapIntensity={9} />
          </mesh>
          <mesh geometry={once("washer:back", backGeometry)}>
            <meshStandardMaterial {...RING} />
          </mesh>
          <mesh geometry={once("washer:bowl", bowlGeometry)}>
            <meshStandardMaterial color="#1b1f22" roughness={0.08} metalness={0.2} envMapIntensity={2} />
          </mesh>
          {/* the grip: a dark hollow in the ring with a bar over it */}
          <RoundedBox position={[0.187, 0, 0.3345]} args={[0.018, 0.082, 0.006]} radius={0.0028} smoothness={2}>
            {dark}
          </RoundedBox>
          <RoundedBox position={[0.194, 0, 0.337]} args={[0.012, 0.09, 0.012]} radius={0.005} smoothness={2}>
            {chrome}
          </RoundedBox>
        </group>
      </Door>
      {/* the hinge */}
      <RoundedBox position={[-0.214, DOOR_Y, 0.305]} args={[0.014, 0.075, 0.012]} radius={0.004} smoothness={2}>
        {chrome}
      </RoundedBox>
    </group>
  );
}
