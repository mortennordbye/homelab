"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { PullState, Spot } from "../WayIn";

/** Behind the coats at eye height, in the world. +z points out into the bedroom. */
export const COATS = new THREE.Object3D();
/** How far in front of the wardrobe a visitor comes out. */
const OUT = 1.35;

/** Walks the camera in between the coats, and out of the wardrobe into the room. */
export function StepIn({
  state,
  reduced,
  spotRef,
  onDone,
}: {
  state: PullState;
  reduced: boolean;
  spotRef: React.RefObject<Spot | null>;
  onDone: () => void;
}) {
  const get = useThree((s) => s.get);
  const run = useRef<{ t: number; from: Spot; to: Spot; mid: THREE.Vector3 } | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (state === "idle") return;
    const { camera } = get();
    const mouth = COATS.getWorldPosition(new THREE.Vector3());
    const out = COATS.getWorldDirection(new THREE.Vector3());
    const facing = (dir: THREE.Vector3) =>
      new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, new THREE.Object3D().up),
      );
    if (state === "in") {
      const from = { pos: camera.position.clone(), quat: camera.quaternion.clone() };
      mouth.y = from.pos.y;
      const pos = mouth.clone().addScaledVector(out, OUT);
      spotRef.current = { pos, quat: facing(out) };
      const to = { pos: mouth, quat: facing(out.clone().negate()) };
      // Round the open doors, for somebody who stands at the side.
      run.current = { t: 0, from, to, mid: mouth.clone().addScaledVector(out, 0.75) };
    } else {
      const to = spotRef.current!;
      mouth.y = to.pos.y;
      const mid = mouth.clone().lerp(to.pos, 0.5);
      run.current = { t: 0, from: { pos: mouth, quat: to.quat }, to, mid };
    }
    if (reduced) {
      if (state === "out") {
        camera.position.copy(spotRef.current!.pos);
        camera.quaternion.copy(spotRef.current!.quat);
      }
      done.current();
    }
  }, [state, reduced, spotRef, get]);
  useFrame(({ camera }, raw) => {
    const r = run.current;
    if (state === "idle" || reduced || !r || r.t >= 1) return;
    const cam = camera as THREE.PerspectiveCamera;
    r.t = Math.min(1, r.t + Math.min(raw, 0.05) / 1.1);
    const s = state === "in" ? r.t * r.t * (1.6 - 0.6 * r.t) : 1 - (1 - r.t) ** 2;
    new THREE.QuadraticBezierCurve3(r.from.pos, r.mid, r.to.pos).getPoint(s, cam.position);
    cam.position.y += Math.sin(r.t * Math.PI * 4) * 0.012 * (1 - r.t);
    cam.quaternion.copy(r.from.quat).slerp(r.to.quat, THREE.MathUtils.smoothstep(r.t, 0, 0.6));
    cam.near = state === "out" && r.t >= 1 ? 0.1 : 0.02;
    cam.updateProjectionMatrix();
    if (r.t >= 1) done.current();
  });
  return null;
}
