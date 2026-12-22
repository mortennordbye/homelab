"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { NO_MERGE } from "../StaticMerge";

/** What more than one room uses. */

/** How far a cupboard door in a run swings: just short of square. Past 90
 *  degrees it leans back into the neighbouring door, or the wall at the end. */
export const DOOR_OPEN = 1.5;

/** Every tap in the flat, one metal. Gunmetal rather than bright steel: these
 *  all stand under a light, and a brighter finish comes back looking like the
 *  brass they used to be. */
export const TAP = { color: "#61686e", roughness: 0.28, metalness: 0.6, envMapIntensity: 0.7 } as const;

/**
 * Vertical streaks on a translucent ground, wrapping top to bottom so a stream
 * can be scrolled through it without a seam. Greyscale, because it serves as
 * the alpha map as well and that reads the green channel.
 *
 * Placed off a hash rather than `Math.random`: three taps that differ for no
 * reason is worse than three that match, and a stream should look the same
 * every time it is turned on.
 */
export function waterTexture() {
  const w = 32;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  const rnd = (i: number, k: number) => {
    const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  x.fillStyle = "#6e6e6e";
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) {
    const sx = rnd(i, 1) * w;
    const sy = rnd(i, 2) * h;
    const len = 14 + rnd(i, 3) * 54;
    const wd = 1 + rnd(i, 4) * 1.4;
    const v = Math.round(150 + rnd(i, 5) * 105);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(sx, sy, wd, len);
    /* A streak running off the bottom has to come back on at the top, or the
       scroll shows a line where the texture wraps. */
    if (sy + len > h) x.fillRect(sx, sy - h, wd, len);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * Running water: the falling stream and the ring where it lands.
 *
 * A cylinder with the streaks scrolled down it. Water at this size is the
 * streaks moving and nothing else — held still, a translucent cylinder reads
 * as a glass rod. The ring is there for the same reason: a stream landing in a
 * dry basin reads as one too.
 *
 * Origin at the spout, falling to -height. Mounted only while the tap is on,
 * so the scroll costs nothing the rest of the time.
 */
export function Water({
  radius,
  height,
  spread = 1.4,
  opacity = 0.52,
}: {
  radius: number;
  height: number;
  /** How much wider the stream lands than it leaves. */
  spread?: number;
  opacity?: number;
}) {
  const map = useMemo(() => waterTexture(), []);
  const ripple = useRef<THREE.Mesh>(null);
  useEffect(() => () => map.dispose(), [map]);

  // eslint-disable-next-line react-hooks/immutability -- the frame loop scrolls the texture in place by design
  useFrame(({ clock }, dt) => {
    // eslint-disable-next-line react-hooks/immutability -- see the useFrame above
    map.offset.y -= Math.min(dt, 0.05) * 3.4;
    const r = ripple.current;
    if (r) {
      const k = 0.88 + Math.sin(clock.elapsedTime * 8.4) * 0.11;
      r.scale.set(k, k, 1);
    }
  });

  return (
    <group>
      <mesh position={[0, -height / 2, 0]}>
        <cylinderGeometry args={[radius, radius * spread, height, 12, 1, true]} />
        <meshStandardMaterial
          color="#dbeaf0"
          map={map}
          alphaMap={map}
          transparent
          opacity={opacity}
          depthWrite={false}
          side={THREE.DoubleSide}
          roughness={0.12}
          metalness={0}
        />
      </mesh>
      <mesh ref={ripple} position={[0, -height + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={NO_MERGE}>
        <ringGeometry args={[radius * spread * 1.2, radius * spread * 4, 20]} />
        <meshBasicMaterial
          color="#cfe2ea"
          transparent
          opacity={opacity * 0.5}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
