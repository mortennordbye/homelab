import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { InfoCard } from "../Hud";
import type { V3 } from "../furniture/geo";

/** Something to look at and use. A point and a reach, not a shape: the parts in
 *  here are metres wide and mostly instanced or merged, so there is no mesh to pick. */
export type Item = {
  at: V3;
  reach: number;
  label: string;
  verb: string;
  /** Returns the card to open, or nothing when it did something else. */
  use: () => InfoCard | void;
};

const items = new Set<React.RefObject<Item>>();

export function useItem(item: Item) {
  const latest = useRef(item);
  useEffect(() => {
    latest.current = item;
  });
  useEffect(() => {
    items.add(latest);
    return () => void items.delete(latest);
  }, []);
}

const to = new THREE.Vector3();

/** The item nearest to a line of sight. `spread` is the cosine of the widest angle that counts. */
export function pick(from: THREE.Vector3, dir: THREE.Vector3, spread = 0.9): Item | null {
  let best = spread;
  let hit: Item | null = null;
  for (const { current: i } of items) {
    const far = to
      .set(...i.at)
      .sub(from)
      .length();
    if (far > i.reach) continue;
    const a = to.divideScalar(far).dot(dir);
    if (a > best) {
      best = a;
      hit = i;
    }
  }
  return hit;
}
