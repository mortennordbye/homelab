"use client";

import { useLoader } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { at } from "../flat";
import { FLOATS, GRIDS, GRID_H, LAYERS, PROBES, probesIn, type Layer } from "./grids";

const URL_BIN = new URL("./light.bin", import.meta.url).href;
const asBuffer = (l: THREE.Loader) => void (l as THREE.FileLoader).setResponseType("arraybuffer");

/**
 * three.js reads any light with `isLightProbeGrid` as a volume of irradiance
 * probes. Its own class only fills one by baking in the browser, so this is the
 * part of it that the renderer needs, filled from the file instead.
 */
class ProbeGrid extends THREE.Light {
  readonly isLightProbeGrid = true;
  readonly boundingBox = new THREE.Box3();
  readonly resolution: THREE.Vector3;
  readonly texture: THREE.Data3DTexture;
  constructor(g: (typeof GRIDS)[number], readonly priority: number) {
    super(0xffffff, 1);
    const [nx, ny, nz] = g.n;
    this.boundingBox.min.set(...at(g.x[0], 0, g.z[0]));
    this.boundingBox.max.set(...at(g.x[1], GRID_H, g.z[1]));
    this.resolution = new THREE.Vector3(nx, ny, nz);
    // Seven packed volumes stacked along z, each padded with its end slices.
    const depth = 7 * (nz + 2);
    const t = new THREE.Data3DTexture(new Uint16Array(nx * ny * depth * 4), nx, ny, depth);
    t.format = THREE.RGBAFormat;
    t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    this.texture = t;
  }
  /** `sh` holds FLOATS per probe, x fastest, then y, then z. */
  fill(sh: Float32Array, offset: number) {
    const { x: nx, y: ny, z: nz } = this.resolution;
    const out = this.texture.image.data as unknown as Uint16Array;
    let o = 0;
    for (let v = 0; v < 7; v++)
      for (let s = 0; s < nz + 2; s++) {
        const z = Math.min(Math.max(s - 1, 0), nz - 1);
        for (let i = 0; i < nx * ny; i++)
          for (let c = 0; c < 4; c++) {
            const k = v * 4 + c;
            out[o++] = k < FLOATS ? THREE.DataUtils.toHalfFloat(sh[offset + (z * nx * ny + i) * FLOATS + k]) : 0;
          }
      }
    this.texture.needsUpdate = true;
  }
}

/** The bounced light of the flat, computed ahead of time. A layer's weight is
 *  how far on its lamp is. Suspends until the file is here, so the shaders
 *  compile once with the grids in place. */
export function BakedLight({ weights }: { weights: Record<Layer, number> }) {
  const file = useLoader(THREE.FileLoader, URL_BIN, asBuffer) as ArrayBuffer;
  const half = useMemo(
    () => (file.byteLength === LAYERS.length * PROBES * FLOATS * 2 ? new Uint16Array(file) : null),
    [file],
  );
  const grids = useMemo(() => GRIDS.map((g, i) => new ProbeGrid(g, i)), []);
  useEffect(() => () => grids.forEach((g) => g.texture.dispose()), [grids]);

  const key = LAYERS.map((l) => weights[l]).join();
  useMemo(() => {
    const w = key.split(",").map(Number);
    const n = PROBES * FLOATS;
    const sum = new Float32Array(n);
    if (half)
      w.forEach((weight, l) => {
        if (weight) for (let i = 0; i < n; i++) sum[i] += weight * THREE.DataUtils.fromHalfFloat(half[l * n + i]);
      });
    let offset = 0;
    grids.forEach((g, i) => {
      g.fill(sum, offset);
      offset += probesIn(GRIDS[i]) * FLOATS;
    });
  }, [grids, half, key]);

  return grids.map((g, i) => <primitive key={i} object={g} />);
}

useLoader.preload(THREE.FileLoader, URL_BIN, asBuffer);
