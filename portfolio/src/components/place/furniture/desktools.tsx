"use client";

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { cloth } from "@/components/materials/cloth";
import { lightWood } from "@/components/materials/paint";
import { MERGE_STATIC } from "../StaticMerge";
import { lathe, loft, once, rrect, smooth, surface, sweep, type V3 } from "./geo";
import { BRIGHT, STEEL, drawn } from "./parts";

type P = [number, number, number];

/** Lays the uvs of a new geometry by position. Only inside `once`. */
function mapped(g: THREE.BufferGeometry, uv: (x: number, y: number, z: number) => [number, number]) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, ...uv(p.getX(i), p.getY(i), p.getZ(i)));
  return g;
}

/** A solid with a convex plan, from [x, z] points going from +x towards +z. */
function prism(ring: [number, number][], y0: number, y1: number, bevel = 0.0006) {
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
  const cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const at = (inset: number, y: number) =>
    ring.map(([x, z]): V3 => {
      const l = Math.hypot(x - cx, z - cz);
      const k = Math.max(0, 1 - inset / l);
      return [cx + (x - cx) * k, y, cz + (z - cz) * k];
    });
  return loft([at(1, y1), at(bevel, y1), at(0, y1 - bevel), at(0, y0 + bevel), at(bevel, y0), at(1, y0)]);
}

/* ---------------------------------------------------------------------------
   Keyboard and mouse. One drawn sheet colours both, so they share a finish.
   --------------------------------------------------------------------------- */

const KB = { w: 0.43, d: 0.14, unit: 0.0186, tilt: 0.05 };
const SHEET = { w: 1536, keys: 500, h: 548 };
/** The strip under the keys on the sheet runs from the shell's grey to a dark gap. */
const shade = (t: number): [number, number] => [0.02 + t * 0.96, 24 / SHEET.h];

type Key = { x: number; z: number; w: number; d: number; name: string; mod: boolean };

const KEYS: Key[] = (() => {
  const out: Key[] = [];
  /** Names split by spaces; `name:width:depth` in key units, `_:width` for a gap. */
  const row = (z: number, x: number, names: string) => {
    for (const part of names.split(" ")) {
      const [name, w = "1", d = "1"] = part.split(":");
      if (name !== "_") out.push({ x, z, w: +w, d: +d, name, mod: name.length > 1 || +w > 1 || x >= 15 });
      x += +w;
    }
  };
  row(0, 0, "esc _:1 F1 F2 F3 F4 _:0.5 F5 F6 F7 F8 _:0.5 F9 F10 F11 F12 _:0.25 prt scr brk");
  row(1.2, 0, "| 1 2 3 4 5 6 7 8 9 0 + \\ back:2 _:0.25 ins home pgup _:0.25 num / * -");
  row(2.2, 0, "tab:1.5 Q W E R T Y U I O P Å ¨:1.25 enter:1.25:2 _:0.25 del end pgdn _:0.25 7 8 9 +:1:2");
  row(3.2, 0, "caps:1.75 A S D F G H J K L Ø Æ ' _:4.75 4 5 6");
  row(4.2, 0, "shift:1.25 < Z X C V B N M , . - shift:2.75 _:1.25 ↑ _:1.25 1 2 3 enter:1:2");
  row(5.2, 0, "ctrl:1.25 fn:1.25 alt:1.25 :6.25 alt:1.25 fn:1.25 menu:1.25 ctrl:1.25 _:0.25 ← ↓ → _:0.25 0:2 ,");
  return out;
})();

/** Key units to metres from the middle of the case. */
const keyAt = (k: Key) => ({
  x: (k.x + k.w / 2 - 11.25) * KB.unit,
  z: (k.z + k.d / 2 - 3.1) * KB.unit,
});

const legends = () =>
  drawn("keyboard", SHEET.w, SHEET.h, (g) => {
    const s = SHEET.w / KB.w;
    g.fillStyle = "#34373a";
    g.fillRect(0, 0, SHEET.w, SHEET.h);
    for (const k of KEYS) {
      const { x, z } = keyAt(k);
      const [w, d] = [k.w * KB.unit * s, k.d * KB.unit * s];
      const [left, top] = [(x + KB.w / 2) * s - w / 2, (z + KB.d / 2) * s - d / 2];
      g.fillStyle = k.mod ? "#414549" : "#51565a";
      g.fillRect(left, top, w, d);
      g.fillStyle = "#c9cccc";
      g.font = `500 ${k.name.length > 1 ? 14 : 23}px system-ui, sans-serif`;
      g.fillText(k.name, left + 15, top + (k.name.length > 1 ? 28 : 34));
    }
    const strip = g.createLinearGradient(0, 0, SHEET.w, 0);
    strip.addColorStop(0, "#4a4e51");
    strip.addColorStop(1, "#111213");
    g.fillStyle = strip;
    g.fillRect(0, SHEET.keys, SHEET.w, SHEET.h - SHEET.keys);
  });

const keyboard = () =>
  once("keyboard", () => {
    const caps = KEYS.map((k) => {
      const { x, z } = keyAt(k);
      const [hw, hd] = [(k.w * KB.unit) / 2 - 0.0005, (k.d * KB.unit) / 2 - 0.0005];
      const ring = (inset: number, r: number, y: number) => rrect(hw - inset, hd - inset, r, y, x, z, 2);
      return loft([ring(Math.min(hw, hd) - 0.0002, 0.0001, 0.0066), ring(0.0034, 0.0024, 0.0068), ring(0.0021, 0.0022, 0.0076), ring(0.0015, 0.002, 0.0071), ring(0, 0.0012, 0)]);
    });
    const keys = mapped(mergeGeometries(caps)!, (x, _, z) => [
      x / KB.w + 0.5,
      1 - ((z / KB.d + 0.5) * SHEET.keys) / SHEET.h,
    ]);
    keys.rotateX(KB.tilt).translate(0, 0.0095, 0);
    const [hw, hd] = [KB.w / 2, KB.d / 2];
    const ring = (inset: number, r: number, y: number) =>
      rrect(hw - inset, hd - inset, r, y, 0, 0, 5).map(([x, , z]): V3 => [x, y - z * KB.tilt, z]);
    const top = 0.0115;
    const base = (inset: number, y: number) => rrect(hw - inset, hd - inset, 0.007, y, 0, 0, 5);
    const well = loft([ring(hd - 0.001, 0.0005, top - 0.0018), ring(0.0052, 0.003, top - 0.0018)]);
    const shell = loft([
      ring(0.0052, 0.003, top - 0.0018),
      ring(0.005, 0.003, top - 0.0002),
      ring(0.0044, 0.0034, top),
      ring(0.0014, 0.006, top),
      ring(0.0003, 0.0068, top - 0.0006),
      ring(0, 0.007, top - 0.0016),
      base(0, 0.0014),
      base(0.0014, 0),
    ]);
    return mergeGeometries([keys, mapped(well, () => shade(0.75)), mapped(shell, () => shade(0.1))])!;
  });

const mouse = () =>
  once("mouse", () => {
    const [NU, NV] = [30, 40];
    const SEAM = 0.14;
    const WHEEL = -0.028;
    /** Steps outwards from the split: the gap, its lip, then the shell. */
    const steps = [0, 0.013, 0.024, 0.036];
    /** Rows close up on the seam behind the buttons. */
    const rows = Array.from({ length: NV - 5 }, (_, j) => (j / (NV - 6)) * Math.PI - Math.PI / 2)
      .concat([-0.026, -0.016, 0, 0.016, 0.026].map((d) => SEAM + d))
      .sort((a, b) => a - b);
    rows.push(Math.PI / 2);
    const across = (i: number, z: number) => {
      const k = i - NU / 2;
      const s = Math.sign(k);
      const n = Math.abs(k);
      const wide = 1 + 3 * Math.exp(-(((z - WHEEL) / 0.0105) ** 4));
      if (n < steps.length) return s * steps[n] * wide;
      const from = steps[3] * wide;
      return s * (from + ((n - 3) / (NU / 2 - 3)) * (Math.PI / 2 - from));
    };
    const at = (i: number, j: number) => {
      const f = rows[j];
      const sin = Math.sin(f);
      const cos = Math.max(0, Math.cos(f));
      const z = 0.05 * Math.sign(sin) * Math.abs(sin) ** 0.9;
      const a = across(i, z);
      const split = Math.abs(i - NU / 2) < 2 && f < SEAM;
      const seam = Math.abs(f - SEAM) < 0.017 && Math.abs(a) < 1.15;
      const dark = split || seam;
      const w = 0.03 * cos ** 0.5 * (1 - 0.09 * Math.exp(-((z / 0.022) ** 2)));
      const h = 0.034 * cos ** 0.6 * (1 - 0.26 * smooth(-0.1, 1, -sin));
      const p: V3 = [
        -w * Math.sign(a) * Math.abs(Math.sin(a)) ** 0.85,
        Math.max(0, h * Math.max(0, Math.cos(a)) ** 0.62 - (dark ? 0.0013 : 0)),
        z,
      ];
      return { p, dark };
    };
    const shell = surface(NU, NV, (i, j) => at(i, j).p, (i, j) => shade(at(i, j).dark ? 1 : 0));
    const wheel = lathe([[0, 0.0027], [0.0078, 0.0027], [0.0088, 0.0018], [0.0088, -0.0018], [0.0078, -0.0027], [0, -0.0027]], 22, "x");
    const ridge = wheel.attributes.position;
    mapped(wheel, () => shade(0.35));
    for (let i = 0; i < ridge.count; i++) if (i % 23 % 2) wheel.attributes.uv.setXY(i, ...shade(0.8));
    wheel.translate(0, 0.0215, WHEEL);
    return mergeGeometries([shell, wheel])!;
  });

/** Both stand on local y = 0, the visitor at +z. `mouseAt` is from the keyboard. */
export function KeyboardAndMouse({ position, mouseAt }: { position: P; mouseAt: P }) {
  const plastic = <meshStandardMaterial map={legends()} roughness={0.55} metalness={0} />;
  return (
    <group position={position}>
      <mesh geometry={keyboard()} receiveShadow>{plastic}</mesh>
      <mesh geometry={mouse()} position={mouseAt} receiveShadow>{plastic}</mesh>
    </group>
  );
}

/* ---------------------------------------------------------------------------
   The tote and its tools
   --------------------------------------------------------------------------- */

const grain = () => lightWood("oakVeneer", [2.5, 2.5], true, 0.6);

/** An end board in the YZ plane: straight sides, then a slope to a round peak. */
const endBoard = (w: number, side: number, h: number, t: number) =>
  once(`tote-end${w},${side},${h},${t}`, () => {
    const R = 0.03;
    const half: [number, number][] = [[w / 2, 0.0005], [w / 2, side * 0.5], [w / 2, side - 0.006], [w / 2 - 0.003, side]];
    // The slope runs in along a hollow curve and meets the peak where it is steepest.
    for (let i = 1; i <= 6; i++) {
      const k = i / 6;
      half.push([w / 2 - 0.003 - (w / 2 - 0.003 - R) * Math.sin((k * Math.PI) / 2), side + (h - R - side) * (1 - Math.cos((k * Math.PI) / 2))]);
    }
    for (let i = 1; i <= 8; i++) half.push([R * Math.cos((i / 8) * (Math.PI / 2)), h - R + R * Math.sin((i / 8) * (Math.PI / 2))]);
    const line = [...half, ...half.slice(0, -1).reverse().map(([z, y]): [number, number] => [-z, y])];
    const cy = side * 0.7;
    const ring = (x: number, inset: number) =>
      line.map(([z, y]): V3 => {
        const k = 1 - inset / Math.hypot(z, y - cy);
        return [x, cy + (y - cy) * k, z * k];
      });
    const b = 0.002;
    const centre = (x: number) => line.map((): V3 => [x, cy, 0]);
    return mapped(
      loft([centre(-t / 2), ring(-t / 2, b), ring(-t / 2 + b * 0.3, b * 0.3), ring(-t / 2 + b, 0), ring(t / 2 - b, 0), ring(t / 2 - b * 0.3, b * 0.3), ring(t / 2, b), centre(t / 2)]),
      (_, y, z) => [y, z + 0.3],
    );
  });

/** The head, its face pointing down and the shaft leaving along -x. */
const hammerHead = () =>
  once("hammer-head", () => {
    const poll = lathe([[0, 0.012], [0.0095, 0.012], [0.0092, -0.012], [0.0098, -0.02], [0.013, -0.025], [0.0136, -0.027], [0.0136, -0.04], [0.0124, -0.0425], [0, -0.0432]], 24);
    const cheek = loft([
      rrect(0.001, 0.001, 0.0005, 0.017, 0, 0, 3),
      rrect(0.012, 0.0095, 0.003, 0.017, 0, 0, 3),
      rrect(0.0145, 0.0115, 0.003, 0.013, 0, 0, 3),
      rrect(0.0145, 0.0115, 0.003, -0.01, 0, 0, 3),
      rrect(0.01, 0.009, 0.003, -0.015, 0, 0, 3),
      rrect(0.001, 0.001, 0.0005, -0.015, 0, 0, 3),
    ]);
    // Each tine bends back over the shaft, thins to an edge and parts from the other.
    const tine = (s: number) => {
      const N = 14;
      const rings = Array.from({ length: N + 1 }, (_, j) => {
        const t = 1 - j / N;
        const a = t * 1.05;
        const [x, y] = [0.003 - 0.052 * (1 - Math.cos(a)), 0.01 + 0.052 * Math.sin(a)];
        const thick = 0.0095 * (1 - t) ** 0.8 + 0.0011;
        const gap = 0.0052 * smooth(0.12, 1, t);
        const wide = 0.0112 + 0.0032 * t;
        return rrect(thick, (wide - gap) / 2, Math.min(0.0025, thick * 0.6), 0, 0, (s * (wide + gap)) / 2, 3).map(
          ([u, , z]): V3 => [x + u * Math.cos(a), y + u * Math.sin(a), z],
        );
      });
      const tip = rings[0];
      const mid = tip.reduce((c, p) => [c[0] + p[0] / tip.length, c[1] + p[1] / tip.length, c[2] + p[2] / tip.length] as V3, [0, 0, 0] as V3);
      return loft([tip.map(() => mid), ...rings]);
    };
    return mergeGeometries([poll, cheek, tine(-1), tine(1)])!;
  });

/** An oval shaft along -x: slim at the neck, full in the hand, flared at the end. */
const hammerShaft = (len: number) =>
  once(`hammer-shaft${len}`, () => {
    const N = 26;
    const oval = (t: number) => 0.0088 - 0.0014 * Math.exp(-(((t - 0.2) / 0.12) ** 2)) + 0.0042 * smooth(0.35, 0.68, t) - 0.0014 * smooth(0.72, 0.88, t) + 0.0022 * smooth(0.9, 0.97, t);
    const ring = (x: number, r: number) =>
      Array.from({ length: 18 }, (_, k): V3 => {
        const a = (k / 18) * Math.PI * 2;
        return [x, Math.cos(a) * r * 1.18, Math.sin(a) * r * 0.86];
      });
    const x = (t: number) => 0.0175 - t * len;
    const rings = [ring(x(0), 0), ring(x(0), 0.0078)];
    for (let j = 0; j <= N; j++) rings.push(ring(x(0.004 + (j / N) * 0.984), oval(j / N)));
    rings.push(ring(x(1), oval(1) * 0.8), ring(x(1), 0));
    return mapped(loft(rings), (px, py, pz) => [px, py + pz + 0.6]);
  });

/** Along x, the tip at +x. The grip has six flutes. */
const driverGrip = () =>
  once("driver-grip", () => {
    const line: [number, number, number][] = [[0, 0, 0], [0.007, 0.0004, 0], [0.0108, 0.003, 0], [0.0128, 0.0075, 0.2], [0.0134, 0.014, 1], [0.0132, 0.055, 1], [0.0122, 0.066, 0.4], [0.0088, 0.074, 0], [0.0084, 0.082, 0], [0.0104, 0.088, 0], [0.0102, 0.0925, 0], [0.007, 0.0945, 0], [0, 0.0945, 0]];
    const N = 48;
    return loft(
      line.map(([r, x, flute]) =>
        Array.from({ length: N }, (_, k): V3 => {
          const a = (k / N) * Math.PI * 2;
          const cut = r - flute * 0.0026 * Math.max(0, Math.cos(a * 6)) ** 1.5;
          return [x, Math.cos(a) * cut, Math.sin(a) * cut];
        }),
      ),
    );
  });

const driverBlade = () =>
  once("driver-blade", () => {
    const ring = (x: number, h: number, w: number) =>
      Array.from({ length: 12 }, (_, k): V3 => {
        const a = (k / 12) * Math.PI * 2;
        return [x, Math.cos(a) * h, Math.sin(a) * w];
      });
    return loft([ring(0.09, 0, 0), ring(0.09, 0.0034, 0.0034), ring(0.175, 0.0032, 0.0032), ring(0.183, 0.0024, 0.0045), ring(0.194, 0.0008, 0.0036), ring(0.194, 0, 0)]);
  });

/** Open wooden tote on y = 0, long side along x, with what it carries. */
export function ToolTote({ size: [L, H, W] }: { size: P }) {
  const T = 0.012;
  const wood = <meshStandardMaterial {...grain()} color="#cdb79c" metalness={0} />;
  const pale = <meshStandardMaterial {...grain()} color="#f1e2c8" metalness={0} />;
  const steel = <meshStandardMaterial {...STEEL} />;
  const inside = L - T * 2;
  return (
    <group userData={MERGE_STATIC}>
      <RoundedBox position={[0, T / 2 + 0.001, 0]} args={[inside, T, W - T * 2]} radius={0.001} smoothness={1} receiveShadow>{wood}</RoundedBox>
      {[-1, 1].map((s) => (
        <group key={s}>
          <RoundedBox position={[0, H / 2, s * (W / 2 - T / 2 - 0.002)]} args={[inside, H, T]} radius={0.0025} smoothness={2} castShadow receiveShadow>{wood}</RoundedBox>
          <mesh geometry={endBoard(W, H + 0.006, H * 2.05, T)} position={[s * (L / 2 - T / 2), 0, 0]} castShadow receiveShadow>{wood}</mesh>
          {/* two screws into each side board */}
          {[-1, 1].flatMap((z) => [0.022, 0.068].map((y) => (
            <mesh
              key={`${z}${y}`}
              geometry={once(`tote-screw${s}`, () => lathe(s > 0 ? [[0, 0.0008], [0.003, 0.0008], [0.0036, 0]] : [[0.0036, 0], [0.003, -0.0008], [0, -0.0008]], 10, "x"))}
              position={[s * (L / 2), y, z * (W / 2 - T / 2 - 0.002)]}
            >{steel}</mesh>
          )))}
        </group>
      ))}
      <mesh
        geometry={once(`tote-bar${L}`, () => mapped(lathe([[0, L / 2 + 0.004], [0.0095, L / 2 + 0.004], [0.0115, L / 2 + 0.002], [0.0115, -L / 2 - 0.002], [0.0095, -L / 2 - 0.004], [0, -L / 2 - 0.004]], 20, "x"), (x, y, z) => [x, y + z + 0.8]))}
        position={[0, H * 1.75, 0]}
        castShadow
      >{pale}</mesh>

      {/* The hammer stands on its face, its shaft up against the far end. */}
      <group position={[0.098, T + 0.047, -0.036]} rotation={[0, 0, -0.27]}>
        <mesh geometry={hammerHead()} castShadow>{steel}</mesh>
        <mesh geometry={hammerShaft(0.265)} castShadow>{pale}</mesh>
      </group>

      <group position={[-0.135, T + 0.0145, 0.03]} rotation={[0, -0.1, 0]}>
        <mesh geometry={driverGrip()}><meshStandardMaterial color="#b4472f" roughness={0.5} metalness={0} /></mesh>
        <mesh geometry={driverBlade()}>{steel}</mesh>
      </group>

      {/* The tape measure: case, rubber band round it, the tape's lip and hook. */}
      <group position={[0.105, T + 0.0335, 0.038]} rotation={[0, 0.12, 0]}>
        <RoundedBox args={[0.066, 0.064, 0.03]} radius={0.011} smoothness={4}><meshStandardMaterial color="#c99a35" roughness={0.5} metalness={0} /></RoundedBox>
        <RoundedBox position={[0.004, 0.003, 0]} args={[0.062, 0.062, 0.018]} radius={0.008} smoothness={3} scale={[1.05, 1.05, 1]}><meshStandardMaterial color="#3a3a39" roughness={0.5} metalness={0} /></RoundedBox>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={once(`tape-disc${s}`, () => lathe(s > 0 ? [[0, 0.0012], [0.019, 0.0012], [0.02, 0]] : [[0.02, 0], [0.019, -0.0012], [0, -0.0012]], 24, "z"))} position={[0, 0, s * 0.015]}>{steel}</mesh>
        ))}
        <RoundedBox position={[-0.036, -0.027, 0]} args={[0.012, 0.0012, 0.017]} radius={0.0004} smoothness={1}><meshStandardMaterial color="#c99a35" roughness={0.5} metalness={0} /></RoundedBox>
        <RoundedBox position={[-0.042, -0.0295, 0]} args={[0.0012, 0.007, 0.018]} radius={0.0004} smoothness={1}>{steel}</RoundedBox>
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------------------
   The lamp on the hall cabinet
   --------------------------------------------------------------------------- */

/** Fluted ceramic, closed top and bottom, the flutes dying out at foot and shoulder. */
const lampBase = () =>
  once("lamp-base", () => {
    const line: [number, number, number][] = [[0, 0.262, 0], [0.018, 0.262, 0], [0.026, 0.26, 0], [0.03, 0.255, 0], [0.036, 0.25, 0], [0.05, 0.243, 0], [0.0565, 0.233, 0.3], [0.0585, 0.22, 1], [0.0615, 0.16, 1], [0.0655, 0.09, 1], [0.069, 0.036, 1], [0.0685, 0.028, 0.3], [0.0655, 0.0235, 0], [0.0655, 0.0205, 0], [0.071, 0.0175, 0], [0.075, 0.013, 0], [0.075, 0.003, 0], [0.073, 0, 0]];
    const N = 96;
    return loft(
      line.map(([r, y, f]) =>
        Array.from({ length: N }, (_, k): V3 => {
          const a = (k / N) * Math.PI * 2;
          const cut = r - f * 0.0034 * (1 - Math.abs(Math.sin(a * 12)) ** 0.8);
          return [Math.cos(a) * cut, y, Math.sin(a) * cut];
        }),
      ),
    );
  });

const SHADE = { top: 0.41, low: 0.247, r0: 0.03, r1: 0.2 };
const PLEATS = 60;

/** One pleated skin of the shade, `out` 1 for the cloth and -1 for the lining. */
const shadeSkin = (out: 1 | -1) =>
  once(`lamp-shade${out}`, () => {
    const N = PLEATS * 4;
    const R = 3;
    return surface(
      N,
      R,
      (i, j) => {
        const t = out > 0 ? j / R : 1 - j / R;
        const a = ((i % N) / N) * Math.PI * 2;
        const r = SHADE.r0 + (SHADE.r1 - SHADE.r0) * t - (out < 0 ? 0.0022 : 0);
        const fold = r + (0.0005 + 0.0022 * t) * Math.cos(a * PLEATS);
        return [Math.cos(a) * fold, SHADE.top + (SHADE.low - SHADE.top) * t, Math.sin(a) * fold];
      },
      (i, j) => [i / N, j / R],
    );
  });

/** The rolled tape on the shade's two edges. */
const shadeTape = () =>
  once("lamp-tape", () => {
    const roll = (R: number, y: number, r: number) =>
      lathe(Array.from({ length: 9 }, (_, k): [number, number] => {
        const a = (k / 8) * Math.PI * 2;
        return [R - Math.cos(a) * r, y + Math.sin(a) * r * 1.5];
      }), 48);
    return mergeGeometries([roll(SHADE.r1, SHADE.low, 0.0036), roll(SHADE.r0, SHADE.top, 0.0026)])!;
  });

/** The stem, the bulb holder, three arms to the shade's top ring and the finial. */
const lampFrame = () =>
  once("lamp-frame", () =>
    mergeGeometries([
      lathe([[0, 0.43], [0.004, 0.429], [0.0065, 0.424], [0.0055, 0.418], [0.003, 0.415], [0.009, 0.4135], [0.009, 0.4115], [0.003, 0.41], [0.003, 0.305], [0.013, 0.303], [0.0145, 0.3], [0.0145, 0.268], [0.018, 0.262]], 20),
      ...[0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2;
        return sweep([[0, SHADE.top + 0.001, 0], [Math.cos(a) * SHADE.r0, SHADE.top + 0.001, Math.sin(a) * SHADE.r0]], 0.0014, 6);
      }),
    ])!,
  );

export function PleatedLamp() {
  return (
    <>
      <mesh geometry={lampBase()} castShadow receiveShadow>
        <meshStandardMaterial color="#ded7cb" roughness={0.4} metalness={0} />
      </mesh>
      <mesh geometry={lampFrame()}><meshStandardMaterial {...BRIGHT} color="#b99a62" /></mesh>
      <mesh geometry={shadeSkin(1)} castShadow>
        <meshStandardMaterial {...cloth("linen", [1.2, 0.24])} color="#5c2d35" roughness={0.96} metalness={0} />
      </mesh>
      <mesh geometry={shadeSkin(-1)}>
        <meshStandardMaterial {...cloth("linen", [1.2, 0.24])} color="#d9c3a2" roughness={0.96} metalness={0} />
      </mesh>
      <mesh geometry={shadeTape()}>
        <meshStandardMaterial {...cloth("linen", [1.2, 0.24])} color="#6d3841" roughness={0.96} metalness={0} />
      </mesh>
    </>
  );
}

/* ---------------------------------------------------------------------------
   Books, the card stand and a magnet
   --------------------------------------------------------------------------- */

/** A bound book standing on y = 0, its spine at +z. Size is width, height, depth. */
export function BoundBook({ size: [w, h, d], colour }: { size: P; colour: string }) {
  const B = 0.0028;
  const key = `${w},${h},${d}`;
  /** Half a rounded back: a flat side at z and a bulge towards +z. */
  const back = (half: number, z: number, bulge: number) =>
    Array.from({ length: 11 }, (_, k): [number, number] => {
      const a = (k / 10) * Math.PI;
      return [Math.cos(a) * half, z + Math.sin(a) * bulge];
    });
  const board = (x: number, y0: number, y1: number, half: number, z0: number, z1: number): THREE.BufferGeometry =>
    prism([[x + half, z0], [x + half, z1], [x - half, z1], [x - half, z0]], y0, y1);
  const bulge = Math.min(0.009, w * 0.2);
  const hinge = d / 2 - bulge;
  const cover = once(`book${key}`, () =>
    mergeGeometries([
      board(w / 2 - B / 2, 0, h, B / 2, -d / 2, hinge - 0.003),
      board(-w / 2 + B / 2, 0, h, B / 2, -d / 2, hinge - 0.003),
      prism(back(w / 2 - 0.0006, hinge - 0.004, bulge + 0.004), 0, h),
    ])!,
  );
  const pages = once(`pages${key}`, () => board(0, 0.003, h - 0.004, w / 2 - B, -d / 2 + 0.005, hinge - 0.002));
  const bands = once(`bands${key}`, () =>
    mergeGeometries([0.13, 0.8, 0.86].map((t) => prism(back(w / 2 - 0.0003, hinge - 0.004, bulge + 0.0046), h * t, h * t + 0.0035, 0.0002)))!,
  );
  return (
    <>
      <mesh geometry={cover} receiveShadow><meshStandardMaterial color={colour} roughness={0.8} metalness={0} /></mesh>
      <mesh geometry={pages} receiveShadow><meshStandardMaterial color="#e2d8c2" roughness={0.8} metalness={0} /></mesh>
      <mesh geometry={bands}><meshStandardMaterial color="#c7a86c" roughness={0.8} metalness={0} /></mesh>
    </>
  );
}

/** A wire stand on a weighted foot. The card's lower edge rests at y = 0.012, z = 0.0153. */
export function CardStand({ width, lean }: { width: number; lean: number }) {
  const g = once(`card-stand${width},${lean}`, () => {
    /** A point just behind the card, `s` up from its lower edge. */
    const behind = (x: number, s: number): V3 => [x, 0.012 + s * Math.cos(lean), 0.0115 - s * Math.sin(lean)];
    const post = (x: number) => sweep([[x, 0.006, 0.0125], behind(x, 0.002), behind(x, 0.03), behind(x, 0.062), behind(x, 0.064)], 0.0016, 8);
    const [x, s] = [width * 0.3, 0.064];
    const [, y, z] = behind(0, s);
    return mergeGeometries([
      post(-x),
      post(x),
      sweep([[-x, y, z], [x, y, z]], 0.0016, 8),
      sweep([[-width * 0.46, 0.0145, 0.0195], [width * 0.46, 0.0145, 0.0195]], 0.0022, 10),
    ])!;
  });
  return (
    <group userData={MERGE_STATIC}>
      <RoundedBox position={[0, 0.006, 0.003]} args={[width, 0.012, 0.044]} radius={0.003} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial {...STEEL} />
      </RoundedBox>
      <mesh geometry={g}><meshStandardMaterial {...STEEL} /></mesh>
    </group>
  );
}

/** A turned button magnet, its back at z = 0. */
export const magnet = (d: number) =>
  once(`magnet${d}`, () => {
    const r = d / 2;
    return lathe([[0, 0.0072], [r * 0.55, 0.0072], [r * 0.68, 0.0079], [r * 0.82, 0.0084], [r * 0.94, 0.0076], [r, 0.006], [r * 0.97, 0.0035], [r * 0.84, 0.0022], [r * 0.84, 0]], 32, "z");
  });
