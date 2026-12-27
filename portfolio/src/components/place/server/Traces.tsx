"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sheet, texture } from "@/components/materials/paint";
import { surface } from "../furniture/geo";

/** Copper tracks with the traffic running in them. */
export function Traces({
  routes,
  width = 0.2,
  bare = false,
  still = false,
}: {
  routes: [number, number][][];
  width?: number;
  /** Only the light, without the copper. */ bare?: boolean;
  /** The light stands in the track instead of running. */ still?: boolean;
}) {
  const { copper, pulse } = useMemo(() => {
    const strip = (p: [number, number][], w: number, y: number) => {
      const len: number[] = [0];
      for (let i = 1; i < p.length; i++)
        len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      const side = (i: number) => {
        const a = p[Math.max(0, i - 1)],
          b = p[i],
          c = p[Math.min(p.length - 1, i + 1)];
        const n = (q: number[], z: number[]) => {
          const l = Math.hypot(z[0] - q[0], z[1] - q[1]) || 1;
          return [-(z[1] - q[1]) / l, (z[0] - q[0]) / l];
        };
        const u = i ? n(a, b) : n(b, c),
          v = i < p.length - 1 ? n(b, c) : u;
        const m = [u[0] + v[0], u[1] + v[1]],
          l = Math.hypot(m[0], m[1]);
        const k = 2 / (l * l);
        return [m[0] * k, m[1] * k];
      };
      return surface(
        p.length - 1,
        1,
        (i, j) => {
          const s = side(i),
            o = (j - 0.5) * w;
          return [p[i][0] + s[0] * o, y, p[i][1] + s[1] * o];
        },
        (i, j) => [len[i] / 7, j],
      );
    };
    return {
      copper: mergeGeometries(routes.map((r) => strip(r, width, 0.012)))!,
      pulse: mergeGeometries(
        routes.map((r, i) => {
          const g = strip(r, width, 0.02);
          const u = g.attributes.uv;
          for (let k = 0; k < u.count; k++) u.setX(k, u.getX(k) + i * 0.37);
          return g;
        }),
      )!,
    };
  }, [routes, width]);
  const map = useMemo(() => {
    const [c, g] = sheet(256, 32);
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 32);
    const q = g.createLinearGradient(130, 0, 230, 0);
    q.addColorStop(0, "#000");
    q.addColorStop(0.85, "#ff9d3c");
    q.addColorStop(0.97, "#fff0cc");
    q.addColorStop(1, "#000");
    g.fillStyle = q;
    g.fillRect(130, 5, 100, 22);
    return texture(c, true);
  }, []);
  useFrame((_, dt) => {
    // eslint-disable-next-line react-hooks/immutability -- a running texture
    if (!still) map.offset.x -= dt * 0.55;
  });
  return (
    <>
      {!bare && (
        <mesh geometry={copper} receiveShadow>
          <meshStandardMaterial
            color="#a87a35"
            roughness={0.24}
            metalness={0.9}
            envMapIntensity={2.2}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      <mesh geometry={pulse}>
        <meshBasicMaterial
          map={map}
          color={[3, 3, 3]}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </>
  );
}
