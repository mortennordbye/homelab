"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useSurface, useSurfaceImages } from "./surface";

/** Mean of the lifted map in sRGB. The scan's own mean is about 100, which
 *  times an `OAK` tint is black under lamp light. */
const MEAN = [164, 155, 144];
const CONTRAST = 2.4;
const SIZE = 512;

const cache = new WeakMap<object, { map: THREE.Texture; roughnessMap: THREE.Texture }>();

/** The scan's grain with its brightness lifted and its contrast raised, and a
 *  roughness map from the same grain: open pores are rough, the rest is oiled. */
function lift(image: CanvasImageSource & object) {
  const hit = cache.get(image);
  if (hit) return hit;
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    return c;
  };
  const colour = canvas();
  const g = colour.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, SIZE, SIZE);
  const src = g.getImageData(0, 0, SIZE, SIZE);
  const rough = canvas();
  const rg = rough.getContext("2d")!;
  const dst = rg.createImageData(SIZE, SIZE);
  let mean = 0;
  for (let i = 0; i < src.data.length; i += 4) mean += src.data[i + 1];
  mean /= SIZE * SIZE;
  for (let i = 0; i < src.data.length; i += 4) {
    const d = src.data[i + 1] - mean;
    for (let k = 0; k < 3; k++) src.data[i + k] = MEAN[k] + d * CONTRAST;
    // Green is the roughness channel.
    dst.data[i + 1] = 205 - d * 5;
    dst.data[i + 3] = 255;
  }
  g.putImageData(src, 0, 0);
  rg.putImageData(dst, 0, 0);
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  const made = { map, roughnessMap: new THREE.CanvasTexture(rough) };
  cache.set(image, made);
  return made;
}

/**
 * `black_oak_veneer` for furniture lit by lamps: takes the same `OAK` tints as
 * `useSurface` but keeps its grain readable. `repeat` is along and across the
 * grain, which runs along u, or along v when `turned`.
 */
export function useDarkOak(repeat: [number, number], turned = false) {
  const { normalMap } = useSurface("black_oak_veneer", repeat);
  const [scan] = useSurfaceImages("black_oak_veneer");
  const [along, across] = repeat;
  return useMemo(() => {
    const base = lift(scan.image as HTMLImageElement);
    const prep = (src: THREE.Texture) => {
      const t = src.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(along, across);
      if (turned) t.rotation = Math.PI / 2;
      t.anisotropy = 8;
      return t;
    };
    return {
      map: prep(base.map),
      normalMap: prep(normalMap),
      roughnessMap: prep(base.roughnessMap),
      normalScale: new THREE.Vector2(0.8, 0.8),
      envMapIntensity: 1.5,
    };
  }, [scan, normalMap, along, across, turned]);
}
