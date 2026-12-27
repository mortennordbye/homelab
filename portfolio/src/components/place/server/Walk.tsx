"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { MoveInput } from "../FirstPerson";
import type { V3 } from "../furniture/geo";
import { pick, type Item } from "./aim";
import { START, canStand, isOut } from "./layout";

const FOV = 72;
const SENS = 0.0021;
const [WALK, RUN] = [3.4, 7.5];
const SECONDS = 3.6;
/** In through one hole of the grille, over the processor, down the street of memory. */
const PATH = new THREE.CatmullRomCurve3(
  (
    [
      [0, 4.81, -58],
      [0, 4.81, -52],
      [0, 4.81, -47],
      [-0.6, 4.9, -38],
      [-0.4, 4.4, -29],
      [0, 3, -18],
      [0, 1.9, -8],
      START,
    ] as V3[]
  ).map((p) => new THREE.Vector3(...p)),
);

/** The visitor: flown in, then on foot. The camera's own rotation is the only
 *  record of where they look, so that `TouchLook` can turn it as well. */
export function Walk({
  go,
  fly,
  paused,
  move,
  onLand,
  onOut,
  onAim,
  onUse,
}: {
  /** The tunnel is gone, so the flight can start. */
  go: boolean;
  fly: boolean;
  paused: boolean;
  move: React.RefObject<MoveInput>;
  onLand: () => void;
  /** Walked out through the grille. */
  onOut: () => void;
  onAim: (item: Item | null) => void;
  onUse: (item: Item | null) => void;
}) {
  const get = useThree((s) => s.get);
  const air = useRef(fly ? 0 : 1);
  const landed = useRef(false);
  const out = useRef(false);
  const hurry = useRef(false);
  const keys = useRef<Record<string, boolean>>({});
  const speed = useRef({ x: 0, z: 0, bob: 0 });
  const aim = useRef<Item | null>(null);
  const ahead = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const { camera, gl } = get();
    camera.rotation.order = "YXZ";
    camera.position.set(...START);
    // The lock follows the visitor in: it moves between elements without a new click.
    if (document.pointerLockElement) lock(gl.domElement);
  }, [get]);

  // Any key or touch cuts the flight short.
  useEffect(() => {
    if (!go) return;
    const cut = (e: Event) => {
      if (!(e as KeyboardEvent).repeat) hurry.current = true;
    };
    window.addEventListener("keydown", cut);
    window.addEventListener("pointerdown", cut);
    return () => {
      window.removeEventListener("keydown", cut);
      window.removeEventListener("pointerdown", cut);
    };
  }, [go]);

  useEffect(() => {
    if (paused) return;
    const el = get().gl.domElement;
    let drag = false;
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (/^Arrow|Space/.test(e.code)) e.preventDefault();
      if (e.code === "KeyE" && !e.repeat) onUse(aim.current);
    };
    const up = (e: KeyboardEvent) => void (keys.current[e.code] = false);
    const blur = () => void (keys.current = {});
    const press = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      drag = true;
      if (document.pointerLockElement) onUse(aim.current);
      else lock(el);
    };
    const release = () => void (drag = false);
    const turn = (e: MouseEvent) => {
      if (!document.pointerLockElement && !drag) return;
      const r = get().camera.rotation;
      r.y -= e.movementX * SENS;
      r.x = THREE.MathUtils.clamp(r.x - e.movementY * SENS, -1.4, 1.4);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("pointerup", release);
    window.addEventListener("mousemove", turn);
    el.addEventListener("pointerdown", press);
    return () => {
      blur();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("mousemove", turn);
      el.removeEventListener("pointerdown", press);
    };
  }, [get, paused, onUse]);

  useFrame(({ camera }, raw) => {
    if (out.current) return;
    const dt = Math.min(raw, 0.05);
    if (air.current < 1) {
      if (go) air.current = Math.min(1, air.current + (dt / SECONDS) * (hurry.current ? 14 : 1));
      const e = 1 - Math.pow(1 - air.current, 2.2);
      const turn = THREE.MathUtils.smoothstep(e, 0.72, 1);
      const cam = camera as THREE.PerspectiveCamera;
      PATH.getPointAt(e, cam.position);
      cam.rotation.set(-0.1 * Math.sin(e * Math.PI), Math.PI * (1 - turn), Math.sin(turn * Math.PI) * 0.12);
      cam.fov = FOV + 46 * Math.pow(1 - e, 1.4);
      cam.updateProjectionMatrix();
      return;
    }
    if (!landed.current && go) {
      landed.current = true;
      onLand();
    }
    if (!paused) {
      const [k, s, p, yaw] = [keys.current, speed.current, camera.position, camera.rotation.y];
      const on = (...codes: string[]) => (codes.some((c) => k[c]) ? 1 : 0);
      let f = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown") + move.current.y;
      let r = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft") + move.current.x;
      const n = Math.max(1, Math.hypot(f, r));
      f /= n;
      r /= n;
      const v = on("ShiftLeft", "ShiftRight") ? RUN : WALK;
      const ease = 1 - Math.exp(-10 * dt);
      s.x += ((-Math.sin(yaw) * f + Math.cos(yaw) * r) * v - s.x) * ease;
      s.z += ((-Math.cos(yaw) * f - Math.sin(yaw) * r) * v - s.z) * ease;
      // One axis at a time, so that a visitor slides along what they meet.
      if (canStand(p.x + s.x * dt, p.z)) p.x += s.x * dt;
      else s.x = 0;
      if (canStand(p.x, p.z + s.z * dt)) p.z += s.z * dt;
      else s.z = 0;
      if (isOut(p.z)) {
        out.current = true;
        onOut();
        return;
      }
      const pace = Math.hypot(s.x, s.z);
      s.bob += Math.min(pace, 4) * dt * 3.4;
      p.y = START[1] + Math.sin(s.bob) * 0.012 * Math.min(1, pace);
    }
    const hit = paused ? null : pick(camera.position, camera.getWorldDirection(ahead));
    if (hit !== aim.current) {
      aim.current = hit;
      onAim(hit);
    }
  });
  return null;
}

/** The browser may refuse, for example right after Esc. The next click asks again. */
export const lock = (el: HTMLElement) => void Promise.resolve(el.requestPointerLock?.()).catch(() => {});
