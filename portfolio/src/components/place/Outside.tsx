"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { pz } from "./flat";

/**
 * What is beyond the glass: a spruce forest on a moonlit night.
 *
 * Real distances, not one painted plane: a view that does not move against
 * itself when you take a step reads as wallpaper. Everything is unlit and
 * without fog, because the flat's lamps and its brown fog belong indoors.
 */

/** Deterministic, so the forest is the same forest on every load. */
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function colourMap(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** How far the ground outside sits below the flat's floor. */
const GROUND = -9;
const EYE = 1.6;
/** Inside the camera's far plane at 60, or it is clipped and takes the sky with it. */
const DOME = 48;
/** Of the dome that is drawn, from the zenith down. */
const DOME_ARC = Math.PI * 0.6;
const MOON = new THREE.Vector3(0.1, 0.25, -1).normalize();

/** Smooth noise that closes in x, as a small canvas to be stretched. */
function clouds(seed: number) {
  const w = 512;
  const h = 256;
  const [c, x] = canvas(w, h);
  const r = rng(seed);
  const layers = [
    [6, 9, 0.5],
    [12, 20, 0.27],
    [26, 42, 0.15],
    [60, 90, 0.08],
  ].map(([nx, ny, a]) => ({ nx, ny, a, v: Array.from({ length: nx * (ny + 1) }, r) }));
  const s = (t: number) => t * t * (3 - 2 * t);
  const img = x.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let n = 0;
      for (const { nx, ny, a, v } of layers) {
        const u = (i / w) * nx;
        const t = (j / h) * ny;
        const i0 = Math.floor(u);
        const j0 = Math.floor(t);
        const f = s(u - i0);
        const g = s(t - j0);
        const at = (p: number, q: number) => v[q * nx + (p % nx)];
        n +=
          a *
          ((at(i0, j0) * (1 - f) + at(i0 + 1, j0) * f) * (1 - g) +
            (at(i0, j0 + 1) * (1 - f) + at(i0 + 1, j0 + 1) * f) * g);
      }
      const o = (j * w + i) * 4;
      img.data[o] = 132;
      img.data[o + 1] = 152;
      img.data[o + 2] = 176;
      img.data[o + 3] = 255 * Math.min(1, Math.max(0, (n - 0.47) * 3.2)) * 0.42;
    }
  x.putImageData(img, 0, 0);
  return c;
}

/** The half of the sky the windows face, with the far hills on the horizon. */
function skyTexture() {
  const w = 3072;
  const h = 1536;
  const [c, x] = canvas(w, h);
  const horizon = (h * (Math.PI / 2)) / DOME_ARC;
  const deg = horizon / 90;

  const sky = x.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#04070d");
  sky.addColorStop(0.45, "#0a121d");
  sky.addColorStop(0.75, "#13212f");
  sky.addColorStop(0.92, "#243748");
  sky.addColorStop(1, "#3a4d5c");
  x.fillStyle = sky;
  x.fillRect(0, 0, w, h);
  x.imageSmoothingQuality = "high";
  x.drawImage(clouds(41), 0, 0, w, horizon);

  // The town's glow behind the hills.
  for (const [at, r, a] of [[0.36, 560, 0.3], [0.7, 380, 0.16]]) {
    x.save();
    x.translate(w * at, horizon);
    x.scale(1, 0.24);
    const glow = x.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, `rgba(214,158,104,${a})`);
    glow.addColorStop(1, "rgba(214,158,104,0)");
    x.fillStyle = glow;
    x.fillRect(-r, -r, r * 2, r * 2);
    x.restore();
  }

  // Two wooded ridges. Their edge is made of tree tops, not a smooth line.
  const r = rng(907);
  for (const [lift, sway, tint, foot] of [
    [3.4, 1.5, "#22323e", "#2c3e4b"],
    [1.7, 1.1, "#131f27", "#1c2a33"],
  ] as const) {
    const p = r() * 9;
    const top = (i: number) =>
      horizon -
      deg * (lift + sway * (0.6 * Math.sin(i * 0.0021 + p) + 0.4 * Math.sin(i * 0.0053 + p * 2.3)));
    const fill = x.createLinearGradient(0, horizon - deg * (lift + sway), 0, horizon + deg * 2);
    fill.addColorStop(0, tint);
    fill.addColorStop(1, foot);
    x.fillStyle = fill;
    x.beginPath();
    x.moveTo(0, h);
    x.lineTo(0, top(0));
    for (let i = 0; i < w; ) {
      const step = 3 + r() * r() * 16;
      const y = top(i) + r() * 5;
      x.lineTo(i + step * (0.4 + r() * 0.2), y - 2 - r() * r() * 24);
      x.lineTo(i + step, y);
      i += step;
    }
    x.lineTo(w, h);
    x.fill();
    // A few houses on the hillside, still awake.
    for (let i = 0; i < 9; i++) {
      const lx = r() * w;
      const ly = top(lx) + deg * (0.5 + r() * 1.2);
      x.fillStyle = `rgba(255,196,120,${0.35 + r() * 0.5})`;
      x.fillRect(lx, ly, 2, 2);
    }
  }
  return colourMap(c);
}

/** The moon with its seas, and the haze around it, on one square. */
function moonTexture() {
  const n = 512;
  const [c, x] = canvas(n, n);
  const m = n / 2;
  const R = 34;
  const haze = x.createRadialGradient(m, m, R * 0.8, m, m, m);
  haze.addColorStop(0, "rgba(176,200,224,0.42)");
  haze.addColorStop(0.18, "rgba(150,178,206,0.15)");
  haze.addColorStop(0.5, "rgba(130,160,192,0.04)");
  haze.addColorStop(1, "rgba(130,160,192,0)");
  x.fillStyle = haze;
  x.fillRect(0, 0, n, n);
  x.beginPath();
  x.arc(m, m, R, 0, Math.PI * 2);
  x.fillStyle = "#eef3f6";
  x.fill();
  x.clip();
  const r = rng(5);
  for (let i = 0; i < 15; i++) {
    const px = m + (r() - 0.62) * R * 1.5;
    const py = m + (r() - 0.58) * R * 1.5;
    const s = R * (0.12 + r() * 0.34);
    const sea = x.createRadialGradient(px, py, 0, px, py, s);
    sea.addColorStop(0, "rgba(128,142,156,0.5)");
    sea.addColorStop(1, "rgba(128,142,156,0)");
    x.fillStyle = sea;
    x.fillRect(px - s, py - s, s * 2, s * 2);
  }
  return colourMap(c);
}

const TREE_W = 384;
const TREE_H = 1024;

/** One spruce, drawn whorl by whorl from the ground up so that upper branches
 *  lie over lower ones. The moon stands to the right. */
function spruceTexture(seed: number) {
  const [c, x] = canvas(TREE_W, TREE_H);
  const r = rng(seed);
  const mid = TREE_W / 2;
  const tip = 14;
  const base = TREE_H - 40;
  x.fillStyle = "#0a0d0d";
  x.fillRect(mid - 6, TREE_H * 0.6, 12, TREE_H * 0.4);
  x.lineCap = "round";
  const lean = (r() - 0.5) * 0.12;
  const whorls = 40 + Math.floor(r() * 8);
  const skirt = 0.86 + r() * 0.1;
  for (let k = 0; k <= whorls; k++) {
    const t = (1 - k / whorls) * skirt;
    const y = tip + (base - tip) * t ** 1.12;
    const reach = (3 + (mid - 26) * (t / skirt) ** 1.05) * (0.62 + r() * 0.42);
    const side = [0.7 + r() * 0.4, 0.7 + r() * 0.4];
    for (let b = 0; b < 12; b++) {
      const across = (b / 11) * 2 - 1 + (r() - 0.5) * 0.2;
      const l = reach * across * side[across < 0 ? 0 : 1] * (0.7 + r() * 0.4);
      const drop = (10 + 26 * t) * (0.35 + 0.65 * Math.abs(across)) + r() * 8;
      const lit = Math.max(0, across + 0.25) * (0.35 + 0.65 * r());
      const v = 13 + 44 * lit;
      const x0 = mid + lean * (base - y) * 0.2;
      const twigs = 4 + Math.round(Math.abs(l) / 9);
      for (let q = 0; q <= twigs; q++) {
        const f = q / twigs;
        // Out, down, and up again at the tip: how a spruce carries its weight.
        const px = x0 + l * f;
        const py = y + drop * (f * 1.5 - f * f * 0.75);
        const len = (5 + 15 * t) * (1.15 - f * 0.6) * (0.6 + r() * 0.7);
        const shade = v * (0.7 + r() * 0.6);
        x.strokeStyle = `rgb(${shade * 0.66},${shade * 0.92},${shade * 0.98})`;
        x.lineWidth = 1.2 + 2.4 * t;
        x.beginPath();
        x.moveTo(px, py - 2);
        x.lineTo(px + Math.sign(l) * len * 0.5 + (r() - 0.5) * 6, py + len);
        x.stroke();
      }
    }
  }
  const t = colourMap(c);
  // Plain minification keeps the needles; the alpha test needs them opaque.
  t.generateMipmaps = true;
  return t;
}

/** Soft ground fog, thick at the bottom. */
function mistTexture() {
  const [c, x] = canvas(512, 128);
  x.drawImage(clouds(12), 0, 0, 512, 128);
  x.globalCompositeOperation = "source-over";
  x.fillStyle = "rgba(132,152,176,0.4)";
  x.fillRect(0, 0, 512, 128);
  const fade = x.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.55, "rgba(0,0,0,0.6)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  x.globalCompositeOperation = "destination-in";
  x.fillStyle = fade;
  x.fillRect(0, 0, 512, 128);
  return colourMap(c);
}

/** The forest floor in the moonlight: moss, heather and bare patches. */
function groundTexture() {
  const [c, x] = canvas(1024, 512);
  x.fillStyle = "#0e161a";
  x.fillRect(0, 0, 1024, 512);
  x.globalAlpha = 0.5;
  x.drawImage(clouds(63), 0, 0, 1024, 512);
  const r = rng(8);
  for (let i = 0; i < 9000; i++) {
    const v = 12 + r() * r() * 58;
    x.globalAlpha = 0.5;
    x.fillStyle = `rgb(${v * 0.62},${v * 0.86},${v * 0.9})`;
    x.fillRect(r() * 1024, r() * 512, 1 + r() * 3, 1 + r() * 2);
  }
  const t = colourMap(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
}

type Tree = { x: number; z: number; height: number; width: number; tone: number };

/** Every tree that shares a drawing. Flat cards turned to the flat: nobody can
 *  walk round them. */
function Trees({ rows, map }: { rows: Tree[]; map: THREE.Texture }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    const near = new THREE.Color("#ffffff");
    const far = new THREE.Color("#ffffff").multiplyScalar(2.3);
    const c = new THREE.Color();
    rows.forEach((t, i) => {
      o.position.set(t.x, GROUND + t.height / 2 - 0.3, t.z);
      o.rotation.set(0, Math.atan2(-t.x, -t.z), 0);
      o.scale.set(t.width, t.height, 1);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.copy(near).lerp(far, t.tone));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [rows]);
  return (
    /* Culling off: the bounds are the unit card's at the origin, so the whole
       forest would vanish the moment the flat's centre leaves the view. */
    <instancedMesh ref={ref} args={[undefined, undefined, rows.length]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={map} alphaTest={0.4} fog={false} />
    </instancedMesh>
  );
}

function forest(): Tree[] {
  const r = rng(20260903);
  return Array.from({ length: 230 }, () => {
    // More of them far away, where each covers less.
    const depth = 12 + 31 * r() ** 0.72;
    const height = (6 + 8 * r()) * (depth < 18 ? 0.8 : 1);
    return {
      x: (r() - 0.5) * (30 + depth * 2.2),
      z: pz(0) - depth,
      height,
      width: height * (0.36 + r() * 0.12),
      tone: Math.min(1, Math.max(0, (depth - 14) / 26)) * (0.85 + r() * 0.3),
    };
  }).filter((t) => Math.hypot(t.x, t.z) < DOME - 2);
}

function stars() {
  const r = rng(77);
  const pos: number[] = [];
  const col: number[] = [];
  while (pos.length < 420 * 3) {
    const a = Math.PI * (1 + r());
    const up = Math.asin(0.16 + 0.84 * r());
    const d = DOME - 1;
    pos.push(Math.cos(a) * Math.cos(up) * d, EYE + Math.sin(up) * d, Math.sin(a) * Math.cos(up) * d);
    const b = 0.1 + 0.8 * r() ** 5;
    const warm = r();
    col.push(b * (0.8 + 0.2 * warm), b * 0.92, b * (1.05 - 0.2 * warm));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function Outside() {
  const art = useMemo(
    () => ({
      sky: skyTexture(),
      moon: moonTexture(),
      mist: mistTexture(),
      ground: groundTexture(),
      spruces: [31, 58, 93].map(spruceTexture),
      stars: stars(),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const t of [art.sky, art.moon, art.mist, art.ground, art.stars, ...art.spruces]) t.dispose();
    },
    [art],
  );
  const rows = useMemo(() => {
    const all = forest();
    return art.spruces.map((_, k) => all.filter((_, i) => i % art.spruces.length === k));
  }, [art]);
  const moon = MOON.clone().multiplyScalar(DOME - 2);

  return (
    <group>
      <mesh position={[0, EYE, 0]}>
        <sphereGeometry args={[DOME, 48, 24, Math.PI, Math.PI, 0, DOME_ARC]} />
        <meshBasicMaterial map={art.sky} side={THREE.BackSide} fog={false} />
      </mesh>
      <points geometry={art.stars}>
        <pointsMaterial size={2} sizeAttenuation={false} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      <mesh position={[moon.x, EYE + moon.y, moon.z]} rotation={[0.24, -0.1, 0]}>
        <planeGeometry args={[17, 17]} />
        <meshBasicMaterial map={art.moon} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>

      {/* Well below the flat, so the tree tops stand at the horizon and not
          a wall of trunks. */}
      <mesh position={[0, GROUND, pz(0) - 24]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[140, 76]} />
        <meshBasicMaterial map={art.ground} fog={false} />
      </mesh>
      {art.spruces.map((map, i) => (
        <Trees key={i} rows={rows[i]} map={map} />
      ))}
      {[
        [15.5, 5, 0.35],
        [22, 8, 0.5],
        [31, 10, 0.65],
      ].map(([d, h, a]) => (
        <mesh key={d} position={[0, GROUND + h / 2, pz(0) - d]}>
          <planeGeometry args={[110, h]} />
          <meshBasicMaterial map={art.mist} color="#6f8799" transparent opacity={a} depthWrite={false} fog={false} />
        </mesh>
      ))}
    </group>
  );
}
