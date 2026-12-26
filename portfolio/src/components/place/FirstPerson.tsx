"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COFFEE_TABLE_TOP } from "./furniture/CoffeeTable";
import { SOFA } from "./furniture/living";
import { HALL_SOLIDS } from "./Hallway";
import { REPO_SHELF } from "./RepoShelf";
import {
  CHAIR_Z,
  DESK,
  DESK_D,
  DESK_X,
  DESK_Z,
  FLAT,
  BASKET,
  LANTERN,
  MARKS,
  STOVE,
  TABLE,
  px,
  pz,
  rectBox,
  wallBoxes,
  type Box,
} from "./flat";

export const EYE = 1.66;
/** Held C. Low enough to look under the wall units and into the shelves. */
export const CROUCH_EYE = 1.05;
const CROUCH_WALK = 0.9;
const WALK = 1.9;
const RUN = 3.2;
const ACCEL = 11;
const DAMP = 9;
/** Take-off speed for a ~0.55m hop, which clears the bed, and the pull that
 *  brings it back. */
const JUMP_V = 3.3;
const GRAVITY = 10;
/** The highest an eye goes under the 2.5m ceiling. */
const EYE_MAX = 2.38;
/** Feet this close under a top step up onto it. */
const STEP = 0.12;
/** How far past an edge you still stand on it. */
const LEDGE = 0.12;
/** How fast you slide off a side you came down against, in metres a second. */
const SLIDE = 4;

/** `top` makes a box something to jump up on. Without one it is a wall. */
type Blocker = Box & { top?: number };

/**
 * Everything the camera cannot walk into: every solid piece of interior wall
 * from the floor plan, plus the furniture.
 *
 * The walls come from `wallBoxes()` rather than being listed again here, so a
 * partition and its collision cannot disagree — the failure that once left a
 * chair you walked straight through standing next to floor you could not
 * cross.
 */
const BLOCKERS: Blocker[] = [
  ...wallBoxes(),
  { x: DESK_X, z: DESK_Z, hx: DESK.w / 2, hz: DESK_D / 2 },
  { x: DESK_X, z: CHAIR_Z, hx: 0.3, hz: 0.3 },
  { x: LANTERN.x, z: LANTERN.z, hx: 0.14, hz: 0.14 },
  { x: BASKET[0], z: BASKET[2], hx: 0.18, hz: 0.18 },
  // The stove with its chimney breast, and the table against the west wall
  // with both its chairs pushed in. The crossing north past the kitchen
  // peninsula is 0.95m at the fire and 0.48m at the desk end; it was 0.19m
  // while the table stood out in the room, which is most of why it does not.
  // The box is the table and both chairs pushed in — pulled out they are the
  // widest thing here, not the table.
  { x: STOVE.x, z: STOVE.z, hx: 0.36, hz: 0.45 },
  { x: TABLE.x + 0.065, z: TABLE.z + 0.065, hx: 0.495, hz: 0.34 },
  // The three marked pieces, at the footprints flat.ts gives them.
  rectBox(MARKS.tvBench),
  // The sofa: the back is a wall, the seat and the arms are not.
  rectBox({ ...MARKS.sofa, x0: MARKS.sofa.x1 - 0.19 }),
  { ...rectBox(MARKS.sofa), top: SOFA.seatTop },
  { ...rectBox({ ...MARKS.sofa, z1: MARKS.sofa.z0 + SOFA.arm }), top: SOFA.armTop },
  { ...rectBox({ ...MARKS.sofa, z0: MARKS.sofa.z1 - SOFA.arm }), top: SOFA.armTop },
  { ...rectBox(MARKS.coffeeTable), top: COFFEE_TABLE_TOP },
  // The sofa's chaise, standing out toward the TV beside the window-end arm.
  {
    x: px(MARKS.sofa.x0 - SOFA.chaiseExt / 2),
    z: pz(MARKS.sofa.z0 + SOFA.arm + SOFA.chaiseW / 2),
    hx: SOFA.chaiseExt / 2,
    hz: SOFA.chaiseW / 2,
    top: SOFA.seatTop,
  },
  // The run, the peninsula butted into its south end, and the fridge column
  // that ends it at the bedroom-door end. The column is deeper than the run it bookends, so it gets
  // its own box rather than being folded into it.
  { x: px(3.62), z: pz(3.41), hx: 0.3, hz: 1.21 },
  { x: px(3.595), z: pz(1.9), hx: 0.325, hz: 0.3 },
  // The narrow bookcase between the column and the bedroom door.
  { x: px(3.78), z: pz(1.37), hx: 0.14, hz: 0.2 },
  { x: px(2.83), z: pz(4.32), hx: 0.5, hz: 0.3 },
  // Bedroom: the bed crosswise under the wall units, and the mirrored
  // wardrobe beside it. Both inset a little, so brushing an edge does not stop
  // you in a room this narrow. The box of the over-bed units is for whoever
  // stands on the bed.
  { x: px(5.32), z: pz(1.88), hx: 0.98, hz: 0.66, top: 0.6 },
  { x: px(6.11), z: pz(1.88), hx: 0.19, hz: 0.66 },
  { x: px(5.15), z: pz(2.65), hx: 1.15, hz: 0.05 },
  { x: px(6.01), z: pz(0.605), hx: 0.27, hz: 0.55 },
  // Bathroom: the washing machine, the WC with its duct, and the vanity. The
  // gap between the shower and the WC is the only line through the room, so
  // neither may grow.
  //
  // The shower is its fixed pane only. Boxed to its full extent it was a solid
  // 0.8m block, and a shower you cannot step into is scenery — the two sides
  // that are wall already come from `wallBoxes`, and the fourth is the door.
  { x: px(4.425), z: pz(3.65), hx: 0.425, hz: 0.04 },
  { x: px(4.32), z: pz(3.95), hx: 0.3, hz: 0.3 },
  { x: px(5.96), z: pz(3.1), hx: 0.34, hz: 0.275 },
  { x: px(6.125), z: pz(3.85), hx: 0.175, hz: 0.375 },
  // Entré: the built-in run on one side, the shoe bench and the tall cabinet on
  // the other. Taken from the file that draws them rather than measured off it.
  ...HALL_SOLIDS.map(rectBox),
  // Wall-hung, but its bottom is below head height.
  {
    x: px(REPO_SHELF.x),
    z: pz(REPO_SHELF.z - REPO_SHELF.d / 2),
    hx: REPO_SHELF.w / 2,
    hz: REPO_SHELF.d / 2,
  },
];

// 0.60 across rather than 0.68. The flat is a real one and its bedroom is
// 2.3m wide: at the wider radius the walkway past the bed and the 0.8m
// doorways were passable only along a 10cm knife edge.
const PLAYER_R = 0.3;

/** The highest top under this point that feet at `feet` can stand on. */
function footing(x: number, z: number, feet: number) {
  let floor = 0;
  for (const b of BLOCKERS) {
    if (b.top === undefined || b.top > feet + STEP) continue;
    if (Math.abs(x - b.x) < b.hx + LEDGE && Math.abs(z - b.z) < b.hz + LEDGE) floor = Math.max(floor, b.top);
  }
  return floor;
}

function resolve(x: number, z: number, px: number, pz: number, feet: number, slide: number) {
  let nx = x;
  let nz = z;

  // room bounds
  const bx = FLAT.w / 2 - 0.4;
  const bz = FLAT.d / 2 - 0.4;
  nx = THREE.MathUtils.clamp(nx, -bx, bx);
  nz = THREE.MathUtils.clamp(nz, -bz, bz);

  // blockers: push out along whichever axis the player was already clear on,
  // so sliding along a desk edge feels natural instead of sticking.
  for (const b of BLOCKERS) {
    if (b.top !== undefined && b.top <= feet + STEP) continue;
    const dx = nx - b.x;
    const dz = nz - b.z;
    const ox = b.hx + PLAYER_R - Math.abs(dx);
    const oz = b.hz + PLAYER_R - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      const wasClearX = Math.abs(px - b.x) > b.hx + PLAYER_R;
      const wasClearZ = Math.abs(pz - b.z) > b.hz + PLAYER_R;
      if (wasClearX && !wasClearZ) nx = b.x + Math.sign(dx || 1) * (b.hx + PLAYER_R);
      else if (wasClearZ && !wasClearX) nz = b.z + Math.sign(dz || 1) * (b.hz + PLAYER_R);
      else if (b.top !== undefined) {
        // Down off its edge: slid clear, because a jump to clear is a cut.
        if (ox < oz) nx += Math.sign(dx || 1) * Math.min(ox, slide);
        else nz += Math.sign(dz || 1) * Math.min(oz, slide);
      } else if (ox < oz) nx = b.x + Math.sign(dx || 1) * (b.hx + PLAYER_R);
      else nz = b.z + Math.sign(dz || 1) * (b.hz + PLAYER_R);
    }
  }
  return [nx, nz] as const;
}

/** Analog walk input from the touch stick, -1..1 on each axis. */
export type MoveInput = { x: number; y: number };

/**
 * Is this keystroke meant for a text field rather than the room?
 *
 * The shell on the middle monitor is a real `<input>` living in a drei `Html`
 * portal, so its keydowns bubble all the way to `window` — where the room's
 * global listeners are. Without this check the `preventDefault` below ate every
 * space and arrow key typed into it, which left every multi-word command in the
 * shell impossible to type: `ls certs`, `cat work/<slug>`, `kubectl get nodes`.
 * Single-word commands worked, which is exactly why it survived so long.
 */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return (
    el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable
  );
}

export function FirstPerson({
  enabled,
  /* A ref rather than a prop value: the stick updates every touchmove, and
     re-rendering the scene root at that rate to deliver a number the frame loop
     is about to read anyway is pure waste. */
  move,
}: {
  enabled: boolean;
  move?: React.RefObject<MoveInput>;
}) {
  const { camera } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const vel = useRef(new THREE.Vector3());
  const bob = useRef(0);
  const eye = useRef(EYE);
  /** Height of the feet over the floor, and how fast it is changing. */
  const feet = useRef(0);
  /** Where this left the camera. */
  const last = useRef(new THREE.Vector3());
  const airVel = useRef(0);
  const jump = useRef(false);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const want = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      keys.current[e.code] = true;
      // One hop per press: a held key repeats keydown, and that is not a pogo stick.
      if (e.code === "Space" && !e.repeat) jump.current = true;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    const blur = () => (keys.current = {});
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // eslint-disable-next-line react-hooks/immutability -- the frame loop moves the camera and its scratch vectors in place by design
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05); // never let a stalled tab teleport the camera
    if (!enabled) {
      vel.current.multiplyScalar(0);
      airVel.current = 0;
      // Moved by something else, a seat for example: you stand on whatever is
      // under the place it left you.
      if (Math.hypot(camera.position.x - last.current.x, camera.position.z - last.current.z) > 0.02) {
        feet.current = footing(camera.position.x, camera.position.z, 1);
        last.current.copy(camera.position);
        // eslint-disable-next-line react-hooks/immutability -- see the useFrame above
        camera.userData.footing = feet.current;
      }
      jump.current = false;
      return;
    }
    const k = keys.current;
    const m = move?.current;
    // Keys and stick sum, then get normalised below, so holding both cannot
    // walk faster than either alone.
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (m?.y ?? 0);
    const s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (m?.x ?? 0);
    const crouching = !!k.KeyC;
    const floor = footing(camera.position.x, camera.position.z, feet.current);
    const grounded = feet.current <= floor && airVel.current <= 0;
    if (jump.current && grounded && !crouching) airVel.current = JUMP_V;
    jump.current = false;
    if (feet.current > floor || airVel.current > 0) {
      airVel.current -= GRAVITY * delta;
      feet.current = Math.max(floor, feet.current + airVel.current * delta);
      if (feet.current + eye.current > EYE_MAX) {
        feet.current = Math.max(floor, EYE_MAX - eye.current);
        airVel.current = Math.min(0, airVel.current);
      }
      if (feet.current === floor) airVel.current = 0;
    } else feet.current = Math.min(floor, feet.current + SLIDE * delta);
    // What the feet stand on or fall toward, for `Body`.
    camera.userData.footing = floor;
    const speed = crouching ? CROUCH_WALK : k.ShiftLeft || k.ShiftRight ? RUN : WALK;

    camera.getWorldDirection(fwd);
    // eslint-disable-next-line react-hooks/immutability -- see the useFrame above
    fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();

    want.set(0, 0, 0).addScaledVector(fwd, f).addScaledVector(right, s);
    /* Clamped rather than normalised. Normalising caps diagonals, which is what
       it was for, but it also snaps a half-deflected stick to full speed and
       throws away the only analog control touch has. */
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(speed);

    // critically-damped-ish approach to the wanted velocity, so starting and
    // stopping has weight instead of snapping.
    vel.current.lerp(want, 1 - Math.exp(-(want.lengthSq() > 0 ? ACCEL : DAMP) * delta));

    const px = camera.position.x;
    const pz = camera.position.z;
    const [nx, nz] = resolve(
      px + vel.current.x * delta,
      pz + vel.current.z * delta,
      px,
      pz,
      feet.current,
      SLIDE * delta,
    );
    camera.position.x = nx;
    camera.position.z = nz;

    // head bob, scaled by actual speed so it stops when you stop
    const moving = vel.current.length();
    bob.current += delta * moving * 2.4;
    // Eased rather than snapped, so crouching is a movement and not a cut.
    eye.current = THREE.MathUtils.damp(eye.current, crouching ? CROUCH_EYE : EYE, 10, delta);
    const bobbing = !grounded ? 0 : Math.sin(bob.current * 2) * 0.014 * Math.min(1, moving / WALK);
    camera.position.y = eye.current + feet.current + bobbing;
    last.current.copy(camera.position);
  });

  return null;
}

const look = new THREE.Euler(0, 0, 0, "YXZ");

/**
 * Mouse look without the pointer lock, for the stretch after Esc closes a card,
 * the shell or the camera feed: the browser refuses a lock on Esc, so the view
 * keeps turning with the visible cursor until the next click locks again.
 * Same rate and pitch limit as drei's PointerLockControls at its defaults.
 */
export function FreeLook({ active }: { active: boolean }) {
  const { camera } = useThree();
  useEffect(() => {
    if (!active) return;
    const onMove = (e: MouseEvent) => {
      look.setFromQuaternion(camera.quaternion);
      look.y -= e.movementX * 0.002;
      look.x = THREE.MathUtils.clamp(look.x - e.movementY * 0.002, -Math.PI / 2, Math.PI / 2);
      camera.quaternion.setFromEuler(look);
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [active, camera]);
  return null;
}
