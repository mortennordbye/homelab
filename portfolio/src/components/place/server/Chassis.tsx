"use client";

import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { relief, sheet, texture } from "@/components/materials/paint";
import { D, DOOR, EXITS, H, W, hexes } from "./layout";

/** Solder mask over traces and vias, 8 m a repeat. */
function board() {
  const n = 2048,
    [c, g] = sheet(n),
    [hc, h] = sheet(n);
  let s = 23;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#12291f";
  g.fillRect(0, 0, n, n);
  h.fillStyle = "#808080";
  h.fillRect(0, 0, n, n);
  const line = (p: number[][], w: number) => {
    for (const ox of [-n, 0, n])
      for (const oy of [-n, 0, n])
        for (const [q, ink] of [
          [g, "#1d4231"],
          [h, "#c4c4c4"],
        ] as const) {
          q.strokeStyle = ink;
          q.lineWidth = w;
          q.lineJoin = "round";
          q.beginPath();
          p.forEach(([x, y]) => q.lineTo(x + ox, y + oy));
          q.stroke();
        }
  };
  for (let b = 0; b < 26; b++) {
    const k = 3 + Math.floor(r() * 9),
      gap = 15,
      w = 7,
      x = r() * n,
      y = r() * n,
      turn = r() < 0.5,
      l1 = 200 + r() * 500,
      d = (r() < 0.5 ? -1 : 1) * (60 + r() * 260),
      l2 = 200 + r() * 500;
    for (let i = 0; i < k; i++) {
      const o = i * gap,
        m = o * (d > 0 ? -0.414 : 0.414);
      const p = [
        [0, o],
        [l1 + m, o],
        [l1 + Math.abs(d) + m, o + d],
        [l1 + Math.abs(d) + l2, o + d],
      ].map(([a, e]) => (turn ? [x + e, y + a] : [x + a, y + e]));
      line(p, w);
    }
  }
  for (let i = 0; i < 420; i++) {
    const [x, y, e] = [30 + r() * (n - 60), 30 + r() * (n - 60), 8 + r() * 5];
    g.fillStyle = "#a8854a";
    g.beginPath();
    g.arc(x, y, e, 0, 7);
    g.fill();
    g.fillStyle = "#0b120e";
    g.beginPath();
    g.arc(x, y, e * 0.5, 0, 7);
    g.fill();
    h.fillStyle = "#d8d8d8";
    h.beginPath();
    h.arc(x, y, e, 0, 7);
    h.fill();
    h.fillStyle = "#101010";
    h.beginPath();
    h.arc(x, y, e * 0.5, 0, 7);
    h.fill();
  }
  g.fillStyle = "rgba(214,222,210,.75)";
  g.font = "600 34px ui-monospace, Menlo, monospace";
  for (let i = 0; i < 30; i++) {
    g.save();
    g.translate(60 + r() * (n - 200), 60 + r() * (n - 120));
    if (r() < 0.4) g.rotate(Math.PI / 2);
    g.fillText(["R", "C", "L", "U", "Q", "TP"][Math.floor(r() * 6)] + Math.floor(100 + r() * 800), 0, 0);
    g.restore();
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "210,220,200"},${r() * 0.1})`;
    g.fillRect(r() * n, r() * n, 1 + r() * 3, 1 + r() * 3);
  }
  const f = relief(hc, [0.42, 0.26]);
  return {
    map: texture(c, true),
    normalMap: texture(f.normal, false),
    roughnessMap: texture(f.rough, false),
  };
}

/** Outline of a way out, `grow` metres wider than the opening. */
export const doorway = (grow: number, x = 0) => {
  const { half, side, top } = DOOR;
  return [
    [x - half - grow, 0.03],
    [x + half + grow, 0.03],
    [x + half + grow, side + grow * 0.6],
    [x, top + grow * 1.2],
    [x - half - grow, side + grow * 0.6],
  ].map(([a, b]) => new THREE.Vector2(a, b));
};

export function Chassis() {
  const pcb = useMemo(() => board(), []);
  const g = useMemo(() => {
    const s = new THREE.Shape(
      [
        [-W, 0],
        [W, 0],
        [W, H],
        [-W, H],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    const R = 0.92,
      dx = R * Math.sqrt(3) + 0.26,
      dy = dx * 0.866;
    for (let j = 0; j < 6; j++)
      for (let i = -9; i <= 9; i++) {
        const x = i * dx + (j % 2 ? dx / 2 : 0);
        const y = 1.6 + j * dy;
        const atExit = Math.abs(x - EXITS.far.x) < 2.3 && y < DOOR.top + 1.6;
        if (Math.abs(x) < W - 3 && !atExit) s.holes.push(new THREE.Path(hexes(x, 1.6 + j * dy, R).reverse()));
      }
    s.holes.push(new THREE.Path(doorway(0, EXITS.far.x).reverse()));
    const back = new THREE.Shape(
      [
        [-W, 0],
        [W, 0],
        [W, H],
        [-W, H],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    back.holes.push(new THREE.Path(doorway(0, EXITS.near.x).reverse()));
    const wall = new THREE.ExtrudeGeometry(back, { depth: 0.35, bevelEnabled: false });
    const grille = new THREE.ExtrudeGeometry(s, {
      depth: 0.35,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
    });
    const pcbFloor = new THREE.PlaneGeometry(W * 2, D);
    const u = pcbFloor.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * W * 2) / 8, (u.getY(i) * D) / 8);
    const ribs = Array.from({ length: 12 }, (_, i) =>
      new THREE.BoxGeometry(W * 2, 0.28, 0.5).translate(0, H - 0.14, -2 - i * 4.2),
    );
    return { grille, wall, pcbFloor, ribs: mergeGeometries(ribs)! };
  }, []);
  const steel = (
    <meshStandardMaterial color="#4d5356" roughness={0.6} metalness={0.3} side={THREE.DoubleSide} />
  );
  return (
    <>
      <mesh geometry={g.pcbFloor} rotation-x={-Math.PI / 2} position={[0, 0, -D / 2]} receiveShadow>
        <meshStandardMaterial {...pcb} normalScale={new THREE.Vector2(0.55, 0.55)} envMapIntensity={1.7} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, H, -D / 2]}>
        <planeGeometry args={[W * 2, D]} />
        {steel}
      </mesh>
      <mesh geometry={g.ribs}>{steel}</mesh>
      {[-W, W].map((x) => (
        <mesh key={x} position={[x, H / 2, -D / 2]} rotation-y={Math.PI / 2} receiveShadow>
          <planeGeometry args={[D, H]} />
          {steel}
        </mesh>
      ))}
      <mesh geometry={g.wall} receiveShadow>
        {steel}
      </mesh>
      <mesh geometry={g.grille} position={[0, 0, -D]} castShadow>
        <meshStandardMaterial color="#1d1f20" roughness={0.5} metalness={0.4} />
      </mesh>
    </>
  );
}

/** The flat, from where the server really stands. */
export function View() {
  const map = useLoader(THREE.TextureLoader, "/place/server-view.webp");
  const cookie = useMemo(() => {
    const [c, g] = sheet(512);
    g.fillStyle = "#000";
    g.fillRect(0, 0, 512, 512);
    g.filter = "blur(3px)";
    g.fillStyle = "#fff";
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        hexes(i * 64 + (j % 2 ? 32 : 0), j * 56 + 28, 28).forEach((p) => g.lineTo(p.x, p.y));
        g.fill();
      }
    return texture(c, true);
  }, []);
  const t = useMemo(() => new THREE.Object3D(), []);
  const flat = (
    <meshBasicMaterial
      map={map}
      fog={false}
      color="#fff4e2"
      onUpdate={(m) => {
        m.map!.colorSpace = THREE.SRGBColorSpace;
        m.map!.needsUpdate = true;
      }}
    />
  );
  return (
    <>
      <mesh position={[0, 9, -D - 26]}>
        <planeGeometry args={[106, 60]} />
        {flat}
      </mesh>
      {/* The same room through the doorway behind the landing. */}
      <mesh position={[0, 9, 26]} rotation-y={Math.PI}>
        <planeGeometry args={[106, 60]} />
        {flat}
      </mesh>
      <primitive object={t} position={[-1, 0, -28]} />
      <spotLight
        position={[5, 14, -D - 14]}
        target={t}
        map={cookie}
        angle={0.62}
        penumbra={0.5}
        intensity={2600}
        distance={90}
        decay={1.7}
        color="#ffc27a"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
        shadow-camera-near={10}
      />
      <pointLight position={[0, 5, -D + 2.5]} intensity={60} distance={26} decay={1.7} color="#ffb870" />
    </>
  );
}
