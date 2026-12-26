import * as THREE from "three";
import { CROUCH_EYE, EYE } from "./FirstPerson";
import { GRIP, type BodyRig, type Pose, SIDES, pitched } from "./bodyRig";

/**
 * What the body does, in its own frame: the origin on the floor under the eye,
 * +z the way it faces and +x its left. Metres and radians.
 */

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;

/** The neck joint from the eye. */
const NECK = { y: -0.13, z: -0.11 };
/** How much further back the neck goes as the visitor looks down, so the view
 *  finds the chest and the feet and not the inside of the collar. */
const LOOK_BACK = 0.19;

const v = new THREE.Vector3();
const w = new THREE.Vector3();
const palm = new THREE.Vector3();
const neck = new THREE.Vector3();

/** A hand at `at`, with the fingers along and the palm toward the given ways. */
function put(rig: BodyRig, p: Pose, i: 0 | 1, at: THREE.Vector3, along: THREE.Vector3, face: THREE.Vector3) {
  p.hands[i].at.copy(at);
  rig.hand(SIDES[i], along, face, p.hands[i].turn);
}

/** An arm that hangs from the shoulder, swung forward by `swing`. */
function hang(rig: BodyRig, p: Pose, i: 0 | 1, swing: number, bent: number) {
  const s = SIDES[i];
  rig.root(p, "UpperArm", s, v);
  const elbow = lerp(0.12, 1.5, bent);
  w.set(s * 0.13, -Math.cos(swing), Math.sin(swing)).normalize();
  const at = v.clone().addScaledVector(w, rig.arm * lerp(0.975, 0.74, bent));
  w.set(-s * 0.05 * (1 + bent * 3), -Math.cos(swing + elbow), Math.sin(swing + elbow));
  put(rig, p, i, at, w, palm.set(-s, 0, -0.25));
  p.hands[i].pole.set(s * 0.25, 0, -1);
  p.curl[i] = lerp(0.35, 0.85, bent);
}

export type Motion = {
  /** Eye height. */
  y: number;
  /** Speed to the left and forward. */
  vx: number;
  vz: number;
  /** Turns once for every two steps. */
  phase: number;
  /** 0 to 1 as the visitor looks from level to straight down. */
  down: number;
  time: number;
};

/** One full cycle covers this much floor at the given speed. */
export const stride = (speed: number) => lerp(0.75, 1.9, clamp((speed - 0.4) / 2.8, 0, 1));

export function upright(rig: BodyRig, p: Pose, m: Motion) {
  const speed = Math.hypot(m.vx, m.vz);
  const go = smoothstep(speed, 0.05, 0.7);
  const run = smoothstep(speed, 2.1, 3);
  const crouch = clamp((EYE - m.y) / (EYE - CROUCH_EYE), 0, 1);
  const air = m.y > EYE + 0.03 ? m.y - EYE : 0;
  const breath = Math.sin(m.time * 1.6) * 0.008;

  const swing = Math.sin(m.phase) * go;
  pitched(p.pelvis, swing * -0.09, 0.02 + run * 0.1 + crouch * 0.75);
  pitched(p.chest, swing * 0.12, 0.02 + run * 0.16 + crouch * 0.85 - breath);
  neck.set(0, m.y + NECK.y, NECK.z - m.down * LOOK_BACK);
  rig.hangFrom(p, neck);

  const length = stride(speed);
  const duty = lerp(0.6, 0.38, run);
  const [ux, uz] = speed > 0.01 ? [m.vx / speed, m.vz / speed] : [0, 1];
  SIDES.forEach((s, i) => {
    const t = (((m.phase / TAU + (s === 1 ? 0 : 0.5)) % 1) + 1) % 1;
    const half = (duty * length) / 2;
    const planted = t < duty;
    // Planted, the foot goes back exactly as fast as the body goes on.
    const u = planted ? t / duty : (t - duty) / (1 - duty);
    const along = planted ? lerp(half, -half, u) : lerp(-half, half, u * u * (3 - 2 * u));
    const lift = planted ? 0 : Math.sin(u * Math.PI) * lerp(0.07, 0.2, run);
    const roll = planted ? smoothstep(u, 0.6, 1) * 0.6 - (1 - smoothstep(u, 0, 0.2)) * 0.25 : lerp(0.6, -0.25, u);
    const pitch = roll * go * Math.max(0.3, uz) + crouch * 0.35 + (air ? 0.5 : 0);
    const foot = p.feet[i];
    foot.at.set(
      s * lerp(0.125, 0.085, go) + ux * along * go,
      rig.ankleHeight + lift * go + air + Math.max(0, pitch) * 0.12,
      p.hips.z * (1 - crouch * 0.45) + uz * along * go + (s === 1 ? 0.03 : -0.02) * (1 - go) + crouch * s * 0.1,
    );
    pitched(foot.turn, s * 0.13, pitch);
    foot.pole.set(s * (0.12 + crouch * 0.25), 0, 1);
    // The arm goes with the other leg.
    hang(rig, p, i as 0 | 1, -s * Math.cos(m.phase) * go * lerp(0.4, 0.75, run) + 0.06 + crouch * 0.5, Math.max(run * 0.9, crouch * 0.35));
  });
}

/** Leans the back until the neck stands at `z`, with the hips held where they are. */
function leanTo(rig: BodyRig, p: Pose, z: number, share: number) {
  let lean = 0;
  for (let k = 0; k < 4; k++) {
    pitched(p.pelvis, 0, lean * share);
    pitched(p.chest, 0, lean);
    const at = rig.neck(p);
    lean += (z - at.z) / Math.max(0.2, rig.neckHeight - rig.hipHeight);
  }
}

/**
 * Seated, for each seat: where the hips are from the eye, where the feet stand
 * and what the hands rest on. Hips and feet do not move while the head turns.
 */
export type SeatPose = (rig: BodyRig, p: Pose, down: number, time: number) => void;

function chair(rig: BodyRig, p: Pose, hips: [number, number], feet: number, down: number, time: number) {
  p.hips.set(0, hips[0], hips[1]);
  leanTo(rig, p, NECK.z - down * LOOK_BACK * 0.6 + Math.sin(time * 1.5) * 0.002, 0.7);
  SIDES.forEach((s, i) => {
    p.feet[i].at.set(s * 0.15, rig.ankleHeight, hips[1] + feet + (s === 1 ? 0 : 0.05));
    pitched(p.feet[i].turn, s * 0.16, 0);
    p.feet[i].pole.set(s * 0.14, 1, 0.35);
  });
}

/** Keyboard under the left hand, mouse under the right. Offsets from the eye. */
export const atDesk =
  (deskTop: number, left: [number, number], right: [number, number]): SeatPose =>
  (rig, p, down, time) => {
    chair(rig, p, [0.555, -0.25], 0.44, down, time);
    [left, right].forEach(([x, z], i) => {
      const s = SIDES[i];
      put(rig, p, i as 0 | 1, v.set(x, deskTop + 0.052, z), w.set(-s * 0.15 * (1 - i), -0.2, 1), palm.set(0, -1, 0));
      p.hands[i].pole.set(s * 0.7, -0.6, -0.5);
      p.curl[i] = 0.3;
    });
  };

export const onSofa: SeatPose = (rig, p, down, time) => {
  chair(rig, p, [0.54, 0.14], 0.46, down, time);
  SIDES.forEach((s, i) => {
    // Above the thigh, a hand short of the knee.
    put(rig, p, i as 0 | 1, v.set(s * 0.15, p.hips.y + 0.115, p.hips.z + 0.21), w.set(-s * 0.2, -0.12, 1), palm.set(-s * 0.1, -1, 0));
    p.hands[i].pole.set(s * 0.9, -0.5, -0.4);
    p.curl[i] = 0.32;
  });
};

/** On the back on top of the duvet, with the head on the pillow. */
export const inBed =
  (duvet: number): SeatPose =>
  (rig, p, _down, time) => {
    const back = duvet + 0.095;
    pitched(p.pelvis, 0, -Math.PI / 2 + 0.03);
    pitched(p.chest, 0, -1.36 - Math.sin(time * 1.3) * 0.006);
    rig.hangFrom(p, neck.set(0, back + 0.05, 0.14));
    p.hips.y = back;
    SIDES.forEach((s, i) => {
      p.feet[i].at.set(s * 0.12, duvet + 0.055, p.hips.z + rig.leg * 0.985);
      pitched(p.feet[i].turn, s * 0.35, -1.15);
      p.feet[i].pole.set(s * 0.3, 1, 0);
      put(rig, p, i as 0 | 1, v.set(s * 0.31, duvet + 0.045, p.hips.z + 0.06), w.set(0, -0.04, 1), palm.set(0, -1, 0));
      p.hands[i].pole.set(s, -0.15, 0);
      p.curl[i] = 0.3;
    });
  };

/** Where a held thing is, from the eye: down and to the right, a forearm out. */
export const IN_HAND = new THREE.Vector3(-0.17, -0.25, 0.42);

/** Brings the right hand up in front of the eye. `gaze` is the way the visitor
 *  looks, in the body's frame, and `eye` where from. */
export function hold(rig: BodyRig, p: Pose, eye: THREE.Vector3, gaze: THREE.Quaternion) {
  const at = v.copy(IN_HAND).applyQuaternion(gaze).add(eye);
  // The wrist is a palm behind what it holds.
  // The fingers point to the left, so that what lies across them points ahead.
  w.set(Math.sin(GRIP), 0.12, Math.cos(GRIP)).applyQuaternion(gaze).normalize();
  at.addScaledVector(w, -0.07);
  put(rig, p, 1, at, w, palm.set(0.3, 1, -0.35).applyQuaternion(gaze));
  p.hands[1].pole.set(-0.5, -1, -0.2);
  p.curl[1] = 0.8;
}
