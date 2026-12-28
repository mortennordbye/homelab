"use client";

import { MyStuff } from "../Contents";
import { MERGE_ITEMS } from "../StaticMerge";
import type { V3 } from "../furniture/geo";
import { finish, type Finish, type Model } from "./build";

export type Placed = {
  model: Model;
  /** The middle of its base, on the surface it stands on. */
  at: V3;
  turn?: V3;
};

/** Models that stand in a cupboard or a drawer. Nothing here casts, for the reason in Bookshelf. */
export function Stock({ items }: { items: Placed[] }) {
  return (
    <MyStuff>
      {items.map(({ model, at, turn }, i) => (
        <group key={i} position={at} rotation={turn}>
          {(Object.keys(model) as Finish[]).map((f) => (
            <mesh key={f} geometry={model[f]} material={finish(f)} dispose={null} receiveShadow userData={MERGE_ITEMS} />
          ))}
        </group>
      ))}
    </MyStuff>
  );
}
