"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LAMP, TREES, height, path } from "./layout";
import { branchSheet, rng, spruce } from "./spruce";

const NIGHT = "#101d31";

function Snowfield() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(64, 60, 190, 180);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -16);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const grain = useMemo(() => {
    const n = 256;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d")!;
    const img = g.createImageData(n, n);
    const r = rng(3);
    for (let i = 0; i < n * n; i++) {
      const v = 120 + r() * 60 + (r() > 0.985 ? 75 : 0);
      img.data.set([v, v, v, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(46, 46);
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => (geo.dispose(), grain.dispose()), [geo, grain]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial color="#e3ebf6" roughness={0.86} metalness={0} bumpMap={grain} bumpScale={1.4} />
    </mesh>
  );
}

/** Three kinds near the path, and light versions of them behind. */
const ROWS = [false, true].flatMap((far) =>
  [0, 1, 2].map((kind) => ({ far, kind, trees: TREES.filter((t) => t.far === far && t.kind === kind) })),
);
function Trees() {
  const map = useMemo(() => branchSheet(), []);
  const kinds = useMemo(() => ROWS.map(({ far, kind }) => spruce([11, 23, 37][kind], far)), []);
  const bark = useMemo(() => new THREE.CylinderGeometry(0.004, 0.017, 0.95, 7).translate(0, 0.46, 0), []);
  const trunks = useMemo(() => TREES.filter((t) => !t.far), []);
  const place = (trees: typeof TREES) => (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    trees.forEach((t, i) => mesh.setMatrixAt(i, t.m));
    mesh.instanceMatrix.needsUpdate = true;
  };
  useEffect(
    () => () => {
      map.dispose();
      bark.dispose();
      kinds.forEach((k) => k.dispose());
    },
    [map, kinds, bark],
  );
  return (
    <>
      {ROWS.map(({ far, trees }, i) => (
        <instancedMesh
          key={i}
          ref={place(trees)}
          args={[kinds[i], undefined, trees.length]}
          frustumCulled={false}
          castShadow={!far}
          receiveShadow={!far}
        >
          <meshStandardMaterial
            map={map}
            alphaTest={0.42}
            side={THREE.DoubleSide}
            roughness={0.92}
            metalness={0}
          />
        </instancedMesh>
      ))}
      <instancedMesh ref={place(trunks)} args={[bark, undefined, trunks.length]} frustumCulled={false} castShadow>
        <meshStandardMaterial color="#2c241f" roughness={1} />
      </instancedMesh>
    </>
  );
}

/** Someone went to the lamp before you. */
function Footprints() {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.filter = "blur(4px)";
    g.fillStyle = "#1c2c4a";
    g.beginPath();
    g.ellipse(32, 40, 17, 27, 0, 0, 7);
    g.ellipse(32, 92, 14, 18, 0, 0, 7);
    g.fill();
    return new THREE.CanvasTexture(c);
  }, []);
  const flat = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  const N = 44;
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const r = rng(8);
    for (let i = 0; i < N; i++) {
      const z = 0.2 - i * 0.36;
      const x = path(z) + (i % 2 ? 0.11 : -0.11) + (r() - 0.5) * 0.05;
      o.position.set(x, height(x, z) + 0.012, z);
      const e = 0.1;
      o.rotation.set(0, Math.atan2(path(z) - path(z - e), e) + (r() - 0.5) * 0.2, 0);
      o.scale.set(0.15, 1, 0.34);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[flat, undefined, N]} frustumCulled={false}>
      <meshStandardMaterial map={map} transparent opacity={0.72} depthWrite={false} roughness={1} polygonOffset polygonOffsetFactor={-4} />
    </instancedMesh>
  );
}

const IRON = { color: "#14181a", roughness: 0.48, metalness: 0.75 };
function glow(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([a, b]) => q.addColorStop(a, b));
  g.fillStyle = q;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A plain cast-iron park lamp. */
function Lamppost() {
  const post = useMemo(
    () =>
      new THREE.LatheGeometry(
        (
          [
            [0.17, 0], [0.17, 0.1], [0.135, 0.14], [0.12, 0.42], [0.135, 0.46], [0.09, 0.54], [0.062, 0.62], [0.05, 0.7],
            [0.043, 1.5], [0.056, 1.53], [0.056, 1.58], [0.04, 1.61], [0.034, 2.42], [0.058, 2.46], [0.04, 2.52], [0.085, 2.6], [0.1, 2.62], [0, 2.62],
          ] as const
        ).map(([a, b]) => new THREE.Vector2(a, b)),
        20,
      ),
    [],
  );
  const halo = useMemo(() => glow([[0, "rgba(255,214,150,0.85)"], [0.08, "rgba(255,186,104,0.5)"], [0.3, "rgba(255,160,74,0.15)"], [1, "rgba(255,150,60,0)"]]), []);
  const y = height(...LAMP) - 0.03;
  const TOP = 0.15,
    FOOT = 0.095,
    TALL = 0.36;
  return (
    <group position={[LAMP[0], y, LAMP[1]]} rotation-y={0.35}>
      <mesh geometry={post} castShadow>
        <meshStandardMaterial {...IRON} />
      </mesh>
      <group position={[0, 2.63, 0]}>
        <mesh position={[0, TALL / 2, 0]} rotation-y={Math.PI / 4}>
          <cylinderGeometry args={[TOP * 1.36, FOOT * 1.36, TALL, 4, 1, true]} />
          <meshBasicMaterial color={[2.6, 1.72, 0.86]} toneMapped side={THREE.DoubleSide} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-y={(i * Math.PI) / 2}>
            <mesh position={[(TOP + FOOT) / 2, TALL / 2, (TOP + FOOT) / 2]} rotation={[Math.atan((TOP - FOOT) / TALL), 0, -Math.atan((TOP - FOOT) / TALL)]}>
              <boxGeometry args={[0.018, TALL + 0.02, 0.018]} />
              <meshStandardMaterial {...IRON} />
            </mesh>
            <mesh position={[0, TALL * 0.62, TOP * 0.87 + 0.004]}>
              <boxGeometry args={[TOP * 1.74, 0.009, 0.009]} />
              <meshStandardMaterial {...IRON} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, TALL + 0.075, 0]} rotation-y={Math.PI / 4}>
          <cylinderGeometry args={[0.05, TOP * 1.62, 0.15, 4]} />
          <meshStandardMaterial {...IRON} />
        </mesh>
        {/* snow on the roof */}
        <mesh position={[0, TALL + 0.03, 0]} scale={[1, 0.8, 1]} castShadow>
          <sphereGeometry args={[0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e9f0fa" roughness={0.9} />
        </mesh>
        <mesh position={[0, TALL + 0.2, 0]}>
          <sphereGeometry args={[0.026, 12, 10]} />
          <meshStandardMaterial {...IRON} />
        </mesh>
        <sprite position={[0, TALL / 2, 0]} scale={4.6}>
          <spriteMaterial map={halo} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.8} fog={false} />
        </sprite>
        <pointLight position={[0, TALL / 2, 0]} color="#ffbf6e" intensity={15} distance={22} decay={1.9} />
      </group>
      <spotLight position={[0, 2.75, 0]} target-position={[0, 0, 0]} color="#ffbf6e" intensity={20} angle={1.25} penumbra={0.7} distance={18} decay={1.9} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.002} shadow-camera-near={0.3} />
    </group>
  );
}

function Sky({ small }: { small: boolean }) {
  const dome = useMemo(() => {
    const c = document.createElement("canvas");
    const k = small ? 0.5 : 1;
    c.width = 2048 * k;
    c.height = 1024 * k;
    const g = c.getContext("2d")!;
    g.scale(k, k);
    const q = g.createLinearGradient(0, 0, 0, 540);
    q.addColorStop(0, "#040912");
    q.addColorStop(0.55, "#0b1830");
    q.addColorStop(0.9, "#1b2f4c");
    q.addColorStop(1, "#243a58");
    g.fillStyle = q;
    g.fillRect(0, 0, 2048, 1024);
    const r = rng(9);
    for (let i = 0; i < 1500; i++) {
      const y = r() ** 1.3 * 470;
      g.fillStyle = `rgba(${215 + r() * 40},${225 + r() * 30},255,${(0.2 + r() * 0.8) * (1 - y / 560)})`;
      const s = r() > 0.97 ? 1.9 : 0.7 + r() * 0.6;
      g.beginPath();
      g.arc(r() * 2048, y, s, 0, 7);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [small]);
  const moon = useMemo(() => glow([[0, "#ffffff"], [0.105, "#eaf2ff"], [0.12, "rgba(170,200,240,0.42)"], [0.3, "rgba(120,160,215,0.14)"], [1, "rgba(100,140,200,0)"]]), []);
  return (
    <>
      <mesh>
        <sphereGeometry args={[60, 40, 24]} />
        <meshBasicMaterial map={dome} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      <sprite position={[-13, 24, -46]} scale={19}>
        <spriteMaterial map={moon} blending={THREE.AdditiveBlending} depthWrite={false} transparent fog={false} />
      </sprite>
    </>
  );
}

const FLAKES = {
  vertexShader: `attribute float seed; uniform float uTime, uPx; varying float vA; varying float vWarm;
    void main(){ vec3 p = position; float f = 0.35 + seed * 0.4;
      p.y = mod(p.y - uTime * f, 7.0); p.x += sin(uTime * 0.6 + seed * 40.0) * 0.25; p.z += cos(uTime * 0.45 + seed * 25.0) * 0.25;
      float d = distance(p, vec3(${LAMP[0].toFixed(2)}, 2.8, ${LAMP[1].toFixed(2)})); vWarm = smoothstep(4.2, 0.4, d);
      vec4 m = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.25, 1.2, -m.z) * smoothstep(26.0, 6.0, -m.z);
      gl_PointSize = clamp(uPx * (0.012 + seed * 0.014) / -m.z, 1.0, 14.0); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `varying float vA; varying float vWarm; void main(){ float d = length(gl_PointCoord - 0.5);
      vec3 c = mix(vec3(0.42, 0.52, 0.7), vec3(1.9, 1.25, 0.65), vWarm); gl_FragColor = vec4(c, smoothstep(0.5, 0.1, d) * vA * 0.85); }`,
};
function Snowfall() {
  const geo = useMemo(() => {
    const r = rng(21);
    const n = 2600;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? r() * 7 : i % 3 === 0 ? (r() - 0.5) * 24 : 6 - r() * 26)), 3));
    g.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: n }, r), 1));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPx: { value: 900 } }), []);
  const mat = useRef<THREE.ShaderMaterial>(null);
  useFrame(({ clock, size, viewport }) => {
    const u = mat.current?.uniforms;
    if (!u) return;
    u.uTime.value = clock.elapsedTime;
    u.uPx.value = size.height * viewport.dpr;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial ref={mat} args={[{ ...FLAKES, uniforms }]} transparent depthWrite={false} />
    </points>
  );
}

/** Our own snowy night forest, with one lamp. */
export function Forest({ children, small }: { children?: React.ReactNode; /** For a phone. */ small: boolean }) {
  const map = small ? 1024 : 2048;
  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fogExp2 attach="fog" args={[NIGHT, 0.05]} />
      <hemisphereLight args={["#5b84c8", "#1f2f4a", 0.62]} />
      <directionalLight position={[-10, 17, -22]} color="#8fb8ff" intensity={0.95} castShadow shadow-mapSize={[map, map]} shadow-bias={-0.0015} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-20, 20, 20, -20, 1, 70]} />
      </directionalLight>
      <Sky small={small} />
      <Snowfield />
      <Trees />
      <Footprints />
      <Lamppost />
      <Snowfall />
      {children}
    </>
  );
}
