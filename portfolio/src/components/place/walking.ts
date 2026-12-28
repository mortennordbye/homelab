import * as THREE from "three";
import type { MoveInput } from "./FirstPerson";

/** How the visitor moves, in the flat and in every place outside it. */

export const EYE = 1.66;
/** Held C. Low enough to look under the wall units and into the shelves. */
export const CROUCH_EYE = 1.05;
const CROUCH_WALK = 0.9;
export const WALK = 1.9;
export const RUN = 3.2;
const ACCEL = 11;
const DAMP = 9;
/** Take-off speed for a ~0.55m hop, which clears the bed, and the pull that
 *  brings it back. */
const JUMP_V = 3.3;
const GRAVITY = 10;
/** How fast you slide off a side you came down against, in metres a second. */
export const SLIDE = 4;

export type Stride = ReturnType<typeof newStride>;
export const newStride = () => ({
  x: 0,
  z: 0,
  bob: 0,
  eye: EYE,
  /** Height of the feet over the ground, and how fast it is changing. */
  feet: 0,
  rise: 0,
  /** Space was pressed. */
  jump: false,
  grounded: true,
});

export function halt(s: Stride) {
  s.x = s.z = s.rise = 0;
  s.jump = false;
}

/** One frame: the hop, then the speed over the ground. The caller moves the camera. */
export function stride(
  s: Stride,
  k: Record<string, boolean>,
  stick: MoveInput | undefined,
  yaw: number,
  dt: number,
  {
    floor = 0,
    ceiling = Infinity,
    walk = WALK,
    run = RUN,
  }: { floor?: number; ceiling?: number; walk?: number; run?: number },
) {
  // Keys and stick sum, then get limited below, so holding both cannot
  // walk faster than either alone.
  let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (stick?.y ?? 0);
  let r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (stick?.x ?? 0);
  const crouching = !!k.KeyC;
  s.grounded = s.feet <= floor && s.rise <= 0;
  if (s.jump && s.grounded && !crouching) s.rise = JUMP_V;
  s.jump = false;
  if (s.feet > floor || s.rise > 0) {
    s.rise -= GRAVITY * dt;
    s.feet = Math.max(floor, s.feet + s.rise * dt);
    if (s.feet + s.eye > ceiling) {
      s.feet = Math.max(floor, ceiling - s.eye);
      s.rise = Math.min(0, s.rise);
    }
    if (s.feet === floor) s.rise = 0;
  } else s.feet = Math.min(floor, s.feet + SLIDE * dt);

  /* Limited rather than normalised. Normalising caps diagonals, which is what
     it was for, but it also snaps a half-deflected stick to full speed and
     throws away the only analog control touch has. */
  const n = Math.max(1, Math.hypot(f, r));
  f /= n;
  r /= n;
  const v = crouching ? CROUCH_WALK : k.ShiftLeft || k.ShiftRight ? run : walk;
  const ease = 1 - Math.exp(-(f || r ? ACCEL : DAMP) * dt);
  s.x += ((-Math.sin(yaw) * f + Math.cos(yaw) * r) * v - s.x) * ease;
  s.z += ((-Math.cos(yaw) * f - Math.sin(yaw) * r) * v - s.z) * ease;
}

/** The height of the eyes over the ground, after `stride`. */
export function eyes(s: Stride, crouching: boolean, dt: number) {
  const moving = Math.hypot(s.x, s.z);
  s.bob += dt * Math.min(moving, RUN) * 2.4;
  // Eased rather than snapped, so crouching is a movement and not a cut.
  s.eye = THREE.MathUtils.damp(s.eye, crouching ? CROUCH_EYE : EYE, 10, dt);
  return s.eye + s.feet + (s.grounded ? Math.sin(s.bob * 2) * 0.014 * Math.min(1, moving / WALK) : 0);
}
