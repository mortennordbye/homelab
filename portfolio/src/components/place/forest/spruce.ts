import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Two drawings on one sheet, root at the left of each: the top of a branch
 *  under snow above, the twigs that hang from it below. */
export function branchSheet() {
  const W = 512,
    H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = rng(5);
  const needles = (x: number, y: number, dx: number, dy: number, n: number, len: number, light: number) => {
    for (let i = 0; i < n; i++) {
      const f = i / n;
      const px = x + dx * f,
        py = y + dy * f;
      for (const s of [-1, 1]) {
        const a = Math.atan2(dy, dx) + s * (0.55 + r() * 0.5);
        const l = len * (0.6 + r() * 0.6) * (1 - f * 0.45);
        const v = light * (0.6 + r() * 0.7);
        g.strokeStyle = `rgb(${v * 0.62},${v * 0.95},${v * 0.78})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
        g.stroke();
      }
    }
  };
  // Seen from above: a flat fan of twigs, wide in the middle.
  const mid = H / 4;
  for (let i = 0; i < 34; i++) {
    const f = i / 34;
    const x = 8 + f * (W - 60);
    const l = 105 * Math.sin(Math.PI * Math.min(1, 0.18 + f * 0.86)) + 12;
    for (const s of [-1, 1]) needles(x, mid, l * 0.62, s * l * 0.82, 16, 13, 62);
  }
  needles(4, mid, W - 14, 0, 70, 16, 70);
  // Snow lies in clumps along the twigs and leaves their ends bare.
  for (let i = 0; i < 760; i++) {
    const f = r() ** 0.8;
    const half = 78 * Math.sin(Math.PI * Math.min(1, 0.2 + f * 0.8)) + 6;
    const y = (r() + r() + r() - 1.5) * 0.95 * half;
    const v = 214 + r() * 41;
    g.fillStyle = `rgba(${v * 0.95},${v * 0.98},${v},${0.75 + r() * 0.25})`;
    g.beginPath();
    g.ellipse(8 + f * (W - 48) + Math.abs(y) * 0.5, mid + y, 6 + r() * 13, 4 + r() * 7, Math.sign(y) * 0.7, 0, 7);
    g.fill();
  }
  // From the side: short twigs that hang, with a line of snow on the branch.
  const top = H / 2 + 26;
  for (let i = 0; i < 60; i++) {
    const f = i / 60;
    const l = (46 + r() * 120) * (1 - f * 0.72);
    needles(6 + f * (W - 24), top, (r() - 0.2) * 24, l, Math.round(l / 4), 12, 46 + r() * 20);
  }
  for (let i = 0; i < 190; i++) {
    const f = r();
    const v = 205 + r() * 50;
    g.fillStyle = `rgba(${v * 0.95},${v * 0.98},${v},0.95)`;
    g.beginPath();
    g.ellipse(6 + f * (W - 26), top - 5 + r() * 9, 8 + r() * 9, 3 + r() * 6 * (1 - f * 0.5), 0, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** One card along +x from the trunk, sagging, with the tip lifted a little. */
function card(len: number, wide: number, sag: number, hang: boolean, bends: number) {
  const g = new THREE.PlaneGeometry(len, wide, bends, 1);
  g.translate(len / 2, 0, 0);
  if (hang) g.translate(0, -wide / 2 + wide * 0.1, 0);
  else g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position"),
    uv = g.getAttribute("uv");
  for (let i = 0; i < p.count; i++) {
    const f = p.getX(i) / len;
    const side = hang ? 0 : Math.abs(p.getZ(i)) * 0.35;
    p.setY(i, p.getY(i) - sag * len * (f * 1.35 - f * f * 0.62) - side);
    uv.setY(i, uv.getY(i) * 0.5 + (hang ? 0 : 0.5));
  }
  return g;
}

/** A spruce one metre tall. Scale it. `far` is for one that is never seen up close. */
export function spruce(seed: number, far = false) {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const LEVELS = far ? 17 : 38;
  for (let k = 0; k < LEVELS; k++) {
    const t = k / (LEVELS - 1);
    const y = 0.07 + 0.9 * t ** 0.92;
    const reach = 0.215 * (1 - t) ** 0.86 + 0.012;
    const n = t > 0.85 ? 4 : far ? 5 : 7;
    const turn = r() * 6.3;
    for (let b = 0; b < n; b++) {
      const len = reach * (0.72 + r() * 0.45);
      const sag = 0.5 - t * 0.55 + (r() - 0.5) * 0.16;
      const a = turn + ((b + r() * 0.5) / n) * Math.PI * 2;
      for (const hang of [false, true]) {
        const g = card(len, (hang ? 0.62 : 0.8) * len * (far ? 1.35 : 1), sag, hang, far ? 2 : 4);
        g.rotateY(a);
        g.translate(0, y + (r() - 0.5) * 0.012, 0);
        parts.push(g);
      }
    }
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((q) => q.dispose());
  // Lit as one cone, not as loose cards.
  const p = g.getAttribute("position"),
    nrm = g.getAttribute("normal");
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), 0, p.getZ(i)).normalize().multiplyScalar(0.8).setY(0.62).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
