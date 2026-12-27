"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { projectRepos as noRepos } from "@/content/no/repos";
import { projectRepos as enRepos } from "@/content/repos";
import { repoCard } from "../RepoShelf";
import { NO_MERGE } from "../StaticMerge";
import { REPO_OBJECTS } from "../repo-objects";
import { TickCtx, type Tick } from "../repo-objects/shared";
import { useItem } from "./aim";
import { HOST, live, memoryShare, partCard, useServer } from "./facts";
import { CHIP, GOLD, MONO, TIN, engraved } from "./layout";

const REPOS = { en: enRepos, no: noRepos };

/** Two memory sticks make a street, one chip a project. */
export function Memory() {
  const d = useServer(),
    { t, spec } = d;
  useItem({
    at: [-2.4, 7.3, -14.5],
    reach: 10,
    label: t.memoryTitle(spec.ram),
    verb: t.read,
    use: () =>
      partCard(d, {
        title: t.memoryTitle(spec.ram),
        body: t.memoryBody(HOST.host),
        fixed: [{ k: HOST.host, v: spec.ram }],
        rows: live.memory(d),
      }),
  });
  const ticks = useMemo(() => new Set<Tick>(), []);
  useFrame(({ clock }) => ticks.forEach((f) => f(clock.elapsedTime)));
  const pins = useMemo(
    () =>
      mergeGeometries(
        Array.from({ length: 70 }, (_, i) =>
          new THREE.BoxGeometry(0.13, 0.42, 0.02).translate(-8.3 + i * 0.24, 0.86, 0),
        ),
      )!,
    [],
  );
  return (
    <TickCtx.Provider value={ticks}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 4.3, 0, -13.4]} rotation-y={(-s * Math.PI) / 2}>
          <RoundedBox
            args={[17.6, 0.9, 1.1]}
            radius={0.08}
            smoothness={2}
            position={[0, 0.45, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#1b1d1e" roughness={0.5} />
          </RoundedBox>
          <RoundedBox
            args={[17, 5.4, 0.22]}
            radius={0.03}
            smoothness={2}
            position={[0, 3.3, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#23543b" roughness={0.42} envMapIntensity={1.5} />
          </RoundedBox>
          <Filled />
          <mesh geometry={pins} position={[0, 0.2, 0.13]}>
            <meshStandardMaterial {...GOLD} />
          </mesh>
          {[-8.95, 8.95].map((x) => (
            <RoundedBox
              key={x}
              args={[0.35, 3.6, 0.8]}
              radius={0.08}
              smoothness={2}
              position={[x, 1.8, 0]}
              castShadow
            >
              <meshStandardMaterial {...TIN} />
            </RoundedBox>
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <MemoryChip key={i} n={i + (s > 0 ? 6 : 0)} x={(s > 0 ? 1 : -1) * (-6.9 + i * 2.76)} side={s} />
          ))}
        </group>
      ))}
    </TickCtx.Provider>
  );
}

/** The top edge is lit as far as the cluster's memory is in use. */
function Filled() {
  const share = memoryShare(useServer().status);
  const bar = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const b = bar.current!;
    b.scale.x += (Math.max(0.001, share) - b.scale.x) * Math.min(1, dt * 2);
    b.position.x = -8.4 + b.scale.x * 8.4;
  });
  return (
    <group position={[0, 6.06, 0]} userData={NO_MERGE}>
      <RoundedBox args={[17, 0.16, 0.3]} radius={0.05} smoothness={2}>
        <meshStandardMaterial color="#1b1d1e" roughness={0.4} />
      </RoundedBox>
      <mesh ref={bar} position={[0, 0.04, 0]} scale={[0.001, 1, 1]}>
        <boxGeometry args={[16.8, 0.1, 0.34]} />
        <meshBasicMaterial color={[2.2, 1.15, 0.4]} />
      </mesh>
    </group>
  );
}

function MemoryChip({ n, x, side }: { n: number; x: number; side: number }) {
  const { lang, projects, t } = useServer();
  const p = REPOS[lang][n],
    Obj = REPO_OBJECTS[p.name];
  const z = -13.4 + side * x;
  useItem({
    at: [side * 3.2, 1.55, z],
    reach: 4.2,
    label: p.name,
    verb: t.read,
    use: () => ({ ...repoCard(p, projects, lang), subtitle: p.object }),
  });
  return (
    <group position={[x, 0, 0]}>
      <RoundedBox
        args={[2.24, 2.5, 0.3]}
        radius={0.045}
        smoothness={2}
        position={[0, 3.75, 0.25]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...CHIP} />
      </RoundedBox>
      <mesh position={[0, 4.1, 0.402]}>
        <planeGeometry args={[1.94, 0.42]} />
        <meshStandardMaterial
          map={engraved(p.name, 1.94, 0.42, "#17191a", "#f0ead8", MONO)}
          roughness={0.55}
        />
      </mesh>
      <mesh position={[-0.86, 2.8, 0.402]}>
        <circleGeometry args={[0.09, 20]} />
        <meshStandardMaterial color="#0c0d0d" roughness={0.9} />
      </mesh>
      <mesh position={[0.35, 3.2, 0.402]}>
        <planeGeometry args={[1.1, 0.2]} />
        <meshStandardMaterial
          map={engraved(`GENESIS ${String(n + 1).padStart(2, "0")}`, 1.1, 0.2, "#17191a", "#6f7671", MONO)}
          roughness={0.55}
        />
      </mesh>
      {/* a capacitor for a plinth */}
      <group position={[0, 0, 1.15]}>
        <RoundedBox
          args={[0.92, 0.86, 0.86]}
          radius={0.06}
          smoothness={2}
          position={[0, 0.44, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#8a6a48" roughness={0.5} />
        </RoundedBox>
        {[-0.56, 0.56].map((e) => (
          <RoundedBox
            key={e}
            args={[0.26, 0.9, 0.9]}
            radius={0.07}
            smoothness={2}
            position={[e, 0.45, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial {...TIN} />
          </RoundedBox>
        ))}
        <group position={[0, 0.875, 0]} scale={6} userData={NO_MERGE}>
          <Obj />
        </group>
      </group>
      {n % 2 === 0 && (
        <pointLight position={[1.38, 3.1, 2.5]} intensity={17} distance={8.5} decay={1.5} color="#ffd9ac" />
      )}
    </group>
  );
}
