"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clouds, drawn } from "./parts";

/** The fire in the wood stove: charred logs on an ash bed, and the flames. Two
 *  draw calls lit, one out. It gives no light: `FireLight` stands in it. */

/** Shared by both shaders, advanced once a frame. Starts part way in, so the
 *  still frame of reduced motion is a full flame. */
const burn = { value: 4 };

const seeded = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const [ACROSS, ROUND] = [13, 23];
let field: Float32Array | null = null;

/** Burnt wood checks into uneven blocks, longer along the grain. Per pixel of
 *  the logs' 256 x 256: distance to the nearest crack, the block's own shade,
 *  and how hot it is there. Both maps read it, so embers sit in the cracks. */
function checks() {
  if (field) return field;
  field = new Float32Array(256 * 256 * 3);
  const rnd = seeded(41);
  const seeds = Array.from({ length: ACROSS * ROUND }, () => [rnd(), rnd(), rnd(), rnd()]);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * ACROSS + Math.sin(y * 0.0982) * 0.16 + Math.sin(y * 0.74 + x * 0.31) * 0.07;
      const v = (y / 256) * ROUND + Math.sin(x * 0.13) * 0.16 + Math.sin(x * 0.67 - y * 0.42) * 0.08;
      let [near, next, cell] = [9, 9, seeds[0]];
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const [cu, cv] = [Math.floor(u) + i, Math.floor(v) + j];
          const c = seeds[((cu + ACROSS) % ACROSS) + ((cv + ROUND) % ROUND) * ACROSS];
          const d = Math.hypot((cu + c[0] - u) * 1.15, cv + c[1] - v);
          if (d < near) [near, next, cell] = [d, near, c];
          else if (d < next) next = d;
        }
      const heat = 0.5 + 0.5 * Math.sin(y * 0.0491 + 1.2 + Math.sin(x * 0.045) * 1.3) * Math.cos(x * 0.037 + y * 0.0245);
      field.set([next - near, cell[2], Math.min(1, heat * 0.75 + cell[3] * 0.4)], (y * 256 + x) * 3);
    }
  return field;
}

function logPixels(g: CanvasRenderingContext2D, at: (gap: number, shade: number, heat: number) => [number, number, number]) {
  const f = checks();
  const d = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) d.data.set([...at(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), 255], i * 4);
  g.putImageData(d, 0, 0);
}

/** Left half: the logs, along u. Right half: ash, with the coals in the middle.
 *  Kept near black: the fire's lamp is a hand's width away. */
const coals = () =>
  drawn("coals", 512, 256, (g, rnd) => {
    logPixels(g, (gap, shade, heat) => {
      // Black in the crack, ash grey on the rim of the cooler blocks.
      const rim = Math.max(0, 1 - Math.abs(gap - 0.2) / 0.12) * (1 - heat) * 16;
      const v = (7 + shade * 13) * Math.min(1, gap * 6) + rim + (rnd() - 0.5) * 7;
      return [v * 1.05, v, v * 0.95];
    });
    for (let i = 0; i < 420; i++) {
      g.fillStyle = rnd() < 0.7 ? "rgba(0,0,0,0.4)" : "rgba(120,110,100,0.14)";
      g.fillRect(rnd() * 240, rnd() * 256, 3 + rnd() * 12, 0.8);
    }
    g.save();
    g.beginPath();
    g.rect(256, 0, 256, 256);
    g.clip();
    g.fillStyle = "#33302d";
    g.fillRect(256, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      const v = 26 + rnd() * 46;
      g.fillStyle = `rgba(${v},${v * 0.96},${v * 0.92},0.55)`;
      g.beginPath();
      g.arc(256 + rnd() * 256, rnd() * 256, 0.8 + rnd() * 3.4, 0, Math.PI * 2);
      g.fill();
    }
    const heart = g.createRadialGradient(384, 128, 20, 384, 128, 118);
    heart.addColorStop(0, "rgba(8,6,5,0.92)");
    heart.addColorStop(1, "rgba(8,6,5,0)");
    g.fillStyle = heart;
    g.fillRect(256, 0, 256, 256);
    g.restore();
  });

const embers = () =>
  drawn("embers", 512, 256, (g, rnd) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 512, 256);
    logPixels(g, (gap, shade, heat) => {
      const width = 0.05 + heat * heat * 0.16;
      const crack = Math.max(0, 1 - gap / width);
      const h = Math.max(0, heat - 0.5) * 2;
      // A few whole blocks burn through, dull red.
      const k = Math.min(1, crack * h * 1.5 + (shade > 0.86 ? h * 0.3 : 0));
      return [255 * Math.min(1, k * 1.5), 150 * k * k, 44 * k * k * k];
    });
    // The coals: glowing lumps with dark ones among them, dying toward the ash.
    g.save();
    g.beginPath();
    g.rect(258, 0, 254, 256);
    g.clip();
    for (let i = 0; i < 620; i++) {
      const [a, d] = [rnd() * Math.PI * 2, Math.sqrt(rnd()) * 118];
      const [x, y, r] = [384 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + rnd() * 8];
      const hot = Math.max(0, 1 - d / 112) * rnd();
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, `rgba(255,${40 + hot * 150},${hot * 50},${Math.min(1, hot * 1.7)})`);
      f.addColorStop(0.7, `rgba(190,26,2,${hot * 0.9})`);
      f.addColorStop(1, "rgba(0,0,0,0.75)");
      g.fillStyle = f;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  });

/** The logs, the ash heap and the loose coals, as one mesh. */
function useWood() {
  const geometry = useMemo(() => {
    const rnd = seeded(29);
    const parts: THREE.BufferGeometry[] = [];
    const log = (r: number, len: number, at: [number, number, number], turn: [number, number, number], spin: number) => {
      const g = new THREE.CylinderGeometry(r * 0.9, r, len, 22, 12);
      const [p, uv] = [g.attributes.position, g.attributes.uv];
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const a = Math.atan2(z, x);
        const k =
          1 + 0.07 * Math.sin(a * 2 + spin) + 0.05 * Math.sin(a * 5 + y * 21 + spin) + 0.035 * Math.sin(a * 9 - y * 55);
        const bend = Math.sin((y / len + 0.5) * Math.PI) * r * 0.16;
        p.setXYZ(i, x * k + bend, y, z * k);
        uv.setXY(i, 0.01 + uv.getY(i) * 0.46, uv.getX(i));
      }
      g.computeVertexNormals();
      g.rotateY(spin);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at));
      parts.push(g);
    };
    log(0.043, 0.36, [-0.01, 0.05, -0.085], [0, 0.07, Math.PI / 2], 1.1);
    log(0.038, 0.31, [0.025, 0.045, 0.085], [0, -0.16, Math.PI / 2], 4.2);
    log(0.033, 0.31, [-0.005, 0.112, 0], [0.1, 0.72, Math.PI / 2 - 0.16], 2.4);

    const bed = new THREE.PlaneGeometry(0.45, 0.37, 30, 24);
    bed.rotateX(-Math.PI / 2);
    const [p, uv] = [bed.attributes.position, bed.attributes.uv];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      const heap = Math.max(0, 1 - (x / 0.225) ** 2) * Math.max(0, 1 - (z / 0.185) ** 2);
      p.setY(i, -0.008 + heap * (0.026 + 0.007 * Math.sin(x * 83 + z * 31) * Math.cos(z * 97) + rnd() * 0.006));
      uv.setXY(i, 0.51 + uv.getX(i) * 0.48, uv.getY(i));
    }
    bed.computeVertexNormals();
    parts.push(bed);

    for (let i = 0; i < 40; i++) {
      const [a, d] = [rnd() * Math.PI * 2, Math.sqrt(rnd())];
      const r = 0.007 + rnd() * 0.011;
      const g = new THREE.SphereGeometry(r, 8, 6);
      const q = g.attributes.position;
      for (let k = 0; k < q.count; k++) q.setY(k, q.getY(k) * (0.7 + 0.25 * Math.sin(q.getX(k) * 420 + i)));
      g.computeVertexNormals();
      const [x, z] = [Math.cos(a) * d * 0.15, Math.sin(a) * d * 0.12];
      for (let k = 0; k < q.count; k++) {
        const t = g.attributes.uv;
        t.setXY(k, 0.75 + x * 0.9 + (t.getX(k) - 0.5) * 0.07, 0.5 - z * 1.1 + (t.getY(k) - 0.5) * 0.12);
      }
      g.rotateY(a * 3);
      g.translate(x, 0.02 + (1 - d) * 0.008, z);
      parts.push(g);
    }
    const g = mergeGeometries(parts)!;
    parts.forEach((q) => q.dispose());
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/** The sheets of flame: where each stands, its width, height and seed. Between
 *  the logs, so the wood hides the foot of the ones behind it. */
const SHEETS = [
  { x: -0.045, z: -0.1, w: 0.36, h: 0.43, seed: 0.13 },
  { x: 0.05, z: 0, w: 0.34, h: 0.4, seed: 0.47 },
  { x: -0.02, z: 0.105, w: 0.26, h: 0.23, seed: 0.81 },
];
const SPARKS = 9;

/** Every sheet and spark in one geometry. `position` holds the flat, unturned
 *  shape, because the hover raycast reads it; the shader builds its own from
 *  `aAt` and the UVs. */
function flameGeometry() {
  const position: number[] = [];
  const uv: number[] = [];
  const at: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  const quad = (x: number, z: number, w: number, h: number, seed: number, spark: number) => {
    const b = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      position.push(x + (u - 0.5) * w, v * h, z);
      uv.push(u, v);
      at.push(x, z, w, h);
      kind.push(seed, spark);
    }
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const s of SHEETS) quad(s.x, s.z, s.w, s.h, s.seed, 0);
  for (let i = 0; i < SPARKS; i++) {
    const a = i * 2.4;
    quad(Math.cos(a) * 0.1, Math.sin(a) * 0.08, 0.0032 + (i % 3) * 0.0008, 0.0032 + (i % 3) * 0.0008, (i * 0.618) % 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aAt", new THREE.Float32BufferAttribute(at, 4));
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 2));
  g.setIndex(index);
  // Room for the sheets to turn in and the sparks to rise in.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.22, 0), 0.36);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.24, 0, -0.2), new THREE.Vector3(0.24, 0.5, 0.2));
  return g;
}

const VERTEX = /* glsl */ `
  attribute vec4 aAt;
  attribute vec2 aKind;
  uniform float uTime;
  varying vec2 vUv;
  varying vec2 vKind;
  varying float vLife;
  void main() {
    vUv = uv;
    vKind = aKind;
    vLife = 0.0;
    vec3 eye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz);
    vec3 base = vec3(aAt.x, 0.02, aAt.y);
    if (aKind.y > 0.5) {
      float t = uTime * (0.34 + aKind.x * 0.3) + aKind.x * 7.0;
      vLife = fract(t);
      float turn = floor(t) * 1.7 + aKind.x * 20.0;
      base += vec3(
        sin(turn) * 0.05 + sin(vLife * 9.0 + turn) * 0.02 * vLife,
        0.06 + vLife * 0.36,
        cos(turn) * 0.04
      );
    }
    vec3 to = eye - base;
    float flatLen = max(length(to.xz), 1e-3);
    vec3 front = vec3(to.x, 0.0, to.z) / flatLen;
    vec3 side = vec3(front.z, 0.0, -front.x);
    // Leant part of the way back toward an eye above it, or a flame seen from
    // standing height is squashed flat.
    float lean = clamp(atan(to.y, flatLen) * 0.5, 0.0, 0.42);
    vec3 up = vec3(0.0, cos(lean), 0.0) - front * sin(lean);
    vec3 p = base + side * (uv.x - 0.5) * aAt.z + up * uv.y * aAt.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uNoise;
  varying vec2 vUv;
  varying vec2 vKind;
  varying float vLife;
  void main() {
    if (vKind.y > 0.5) {
      float d = length(vUv - 0.5) * 2.0;
      float on = smoothstep(1.0, 0.2, d) * smoothstep(0.0, 0.08, vLife) * smoothstep(1.0, 0.55, vLife);
      gl_FragColor = vec4(vec3(2.2, 0.85, 0.2) * on * step(0.35, fract(vKind.x * 3.7 + floor(uTime * 0.5) * 0.37)), 1.0);
      return;
    }
    float seed = vKind.x;
    float x = vUv.x * 2.0 - 1.0;
    float y = vUv.y;
    float t = uTime;

    // The draught: slow at the foot, pulling the tips about.
    vec2 q = vec2(vUv.x * 0.42 + seed, y * 0.3 - t * 0.24 + seed * 3.0);
    vec2 warp = texture2D(uNoise, q).rg - 0.5;
    float sx = x + warp.x * (0.12 + 1.15 * y);
    float sy = y + warp.y * 0.34 * y;

    // How high the flame stands here, in tongues that wander along the log.
    float tongues = texture2D(uNoise, vec2(sx * 0.21 + seed * 1.7, t * 0.055 + seed)).b;
    float high = (0.16 + 0.98 * smoothstep(0.2, 0.8, tongues)) * pow(max(0.0, 1.0 - sx * sx * 1.7), 0.8);

    // Fine turbulence, stretched upward, eats the edge and breaks up the tips.
    float n = texture2D(uNoise, vec2(sx * 0.62 + seed * 2.3, sy * 0.34 - t * 0.5) + warp * 0.22).g;
    float d = high - sy + (n - 0.5) * (0.22 + 1.05 * sy);
    float body = smoothstep(0.0, 0.26, d) * smoothstep(0.0, 0.2, y + (n - 0.5) * 0.22);
    float heat = clamp(d * 1.25 + (n - 0.42) * 0.55 - sy * 0.22, 0.0, 1.0) * body;

    vec3 c = mix(vec3(0.42, 0.028, 0.002), vec3(1.3, 0.2, 0.012), smoothstep(0.02, 0.32, heat));
    c = mix(c, vec3(2.1, 0.55, 0.045), smoothstep(0.3, 0.62, heat));
    c = mix(c, vec3(2.7, 1.25, 0.32), smoothstep(0.64, 0.98, heat));
    // Thin and blue where the gas leaves the wood.
    float root = smoothstep(0.22, 0.04, y);
    c = mix(c, vec3(0.03, 0.07, 0.34), root * (1.0 - smoothstep(0.25, 0.7, heat)) * 0.8);

    float edge = smoothstep(1.0, 0.72, abs(x)) * smoothstep(0.0, 0.07, y) * smoothstep(1.0, 0.78, y);
    gl_FragColor = vec4(c * body * edge * (0.42 + 0.22 * smoothstep(0.1, 0.6, heat)), 1.0);
    #include <colorspace_fragment>
  }
`;

/** Origin on the floor of the fire, at its middle. */
export function Fire({ lit }: { lit: boolean }) {
  const wood = useWood();
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const flames = useMemo(
    () => ({
      geometry: flameGeometry(),
      material: new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uTime: burn, uNoise: { value: clouds() } },
        // Adds colour only. Plain additive blending also piles up alpha, and
        // the composer then shows every sheet as a pale rectangle.
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    }),
    [],
  );
  useEffect(
    () => () => {
      flames.geometry.dispose();
      flames.material.dispose();
    },
    [flames],
  );

  useFrame((_, dt) => {
    if (lit && !reduced) burn.value += Math.min(dt, 0.05);
  });

  return (
    <>
      <mesh geometry={wood}>
        <meshStandardMaterial
          map={coals()}
          emissive="#ffffff"
          emissiveMap={embers()}
          emissiveIntensity={lit ? 2.4 : 0.05}
          roughness={0.95}
          metalness={0}
          onBeforeCompile={breathe}
        />
      </mesh>
      <mesh geometry={flames.geometry} material={flames.material} visible={lit} />
    </>
  );
}

/** Embers brighten and dim in slow patches as the draught passes over them. */
function breathe(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.uTime = burn;
  shader.uniforms.uNoise = { value: clouds() };
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", "uniform float uTime;\nuniform sampler2D uNoise;\nvoid main() {")
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      float draught = texture2D(uNoise, vEmissiveMapUv * vec2(1.6, 0.8) + vec2(uTime * 0.035, uTime * 0.05)).r;
      totalEmissiveRadiance *= 0.3 + 1.4 * draught * draught;`,
    );
}
