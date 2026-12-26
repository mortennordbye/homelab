"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { tile, tileSpan, type TileKind } from "@/components/materials/paint";
import { FLAT, ZONES, at } from "../flat";

/** A flat run of tile with its UVs in metres, so a joint is the same width on
 *  every piece. Faces local +z. */
export function Tiled({
  kind,
  size: [w, h],
  position,
  rotation = [0, 0, 0],
}: {
  kind: TileKind;
  size: [number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h);
    const [sw, sh] = tileSpan(kind);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / sw, (uv.getY(i) * h) / sh);
    return g;
  }, [kind, w, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} position={position} rotation={rotation} receiveShadow>
      <meshStandardMaterial map={tile(kind)} roughness={kind === "beigeWall" ? 0.42 : 0.6} metalness={0} />
    </mesh>
  );
}

/** Off the wall far enough to cover its skirting: a tiled wall has none. */
const OFF = 0.014;

/** The bathroom's tile: every wall to the ceiling, and the floor. The south
 *  side steps in around the entré's built-in (`NicheLining` in Hallway.tsx). */
export function BathTiles({
  niche,
  doorHead,
}: {
  niche: { z: number; jambZ: number; jambX0: number; jambX1: number };
  doorHead: number;
}) {
  const { x0, x1, z0, z1 } = ZONES.bath;
  const H = FLAT.h;
  const { z, jambZ, jambX0, jambX1 } = niche;
  const doorX1 = 6.1;
  const faces = {
    south: [0, Math.PI, 0],
    east: [0, Math.PI / 2, 0],
    west: [0, -Math.PI / 2, 0],
    up: [-Math.PI / 2, 0, 0],
  } satisfies Record<string, [number, number, number]>;
  return (
    <>
      <Tiled kind="beigeWall" size={[x1 - x0, H]} position={at((x0 + x1) / 2, H / 2, z0 + OFF)} />
      <Tiled kind="beigeWall" size={[z - z0, H]} position={at(x0 + OFF, H / 2, (z0 + z) / 2)} rotation={faces.east} />
      <Tiled kind="beigeWall" size={[z1 - z0, H]} position={at(x1 - OFF, H / 2, (z0 + z1) / 2)} rotation={faces.west} />
      {/* south: the back of the built-in, the jamb's face and its reveal, then
          the pieces over and beside the door */}
      <Tiled kind="beigeWall" size={[jambX0 - x0, H]} position={at((x0 + jambX0) / 2, H / 2, z - 0.006)} rotation={faces.south} />
      <Tiled kind="beigeWall" size={[0.006 + jambX1 - jambX0, H]} position={at((jambX0 + jambX1 + 0.006) / 2, H / 2, jambZ - 0.006)} rotation={faces.south} />
      <Tiled kind="beigeWall" size={[z1 - jambZ + 0.006, H]} position={at(jambX1 + 0.006, H / 2, (jambZ - 0.006 + z1) / 2)} rotation={faces.east} />
      <Tiled kind="beigeWall" size={[doorX1 - jambX1, H - doorHead]} position={at((jambX1 + doorX1) / 2, (H + doorHead) / 2, z1 - OFF)} rotation={faces.south} />
      <Tiled kind="beigeWall" size={[x1 - doorX1, H]} position={at((doorX1 + x1) / 2, H / 2, z1 - OFF)} rotation={faces.south} />

      {/* 4mm over the boards, stopping short of the built-in's own floor */}
      <Tiled kind="bathFloor" size={[x1 - x0, z - z0]} position={at((x0 + x1) / 2, 0.004, (z0 + z) / 2)} rotation={faces.up} />
      <Tiled kind="bathFloor" size={[x1 - jambX1, z1 + 0.05 - z]} position={at((jambX1 + x1) / 2, 0.004, (z + z1 + 0.05) / 2)} rotation={faces.up} />
    </>
  );
}
