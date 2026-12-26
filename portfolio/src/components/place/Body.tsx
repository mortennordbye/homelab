"use client";

import { useGLTF } from "@react-three/drei";
import { createPortal, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BodyRig, copyPose, mixPose, newPose, pitched } from "./bodyRig";
import { DESK } from "./flat";
import { RemoteModel } from "./furniture/living";
import { atDesk, hold, inBed, onSofa, stride, upright, type SeatPose } from "./poses";
import { SEATS, type SeatId } from "./Room";

/** Provenance in docs/apps/portfolio/brand/assets.md. */
const URL = "/models/place/visitor/body.glb";

/** How the body sits in each seat, and which way it faces there. The keyboard
 *  and the mouse are the ones in Room.tsx. */
const SITS: Record<SeatId, { yaw: number; pose: SeatPose }> = {
  desk: { yaw: 0, pose: atDesk(DESK.top, [0.14, 0.15], [-0.33, 0.15]) },
  sofa: { yaw: -Math.PI / 2, pose: onSofa },
  bed: { yaw: -Math.PI / 2, pose: inBed(0.64) },
};

/** How far the head turns before the shoulders and the feet follow. */
const FOLLOW = 0.6;
/** And how far it turns from the chest at all. */
const NECK_TURN = 1.3;

/** One rig for each loaded model: its rest pose can only be read once. */
const rigs = new WeakMap<THREE.Object3D, BodyRig>();
function rigOf(model: THREE.Object3D) {
  let rig = rigs.get(model);
  if (!rig) rigs.set(model, (rig = new BodyRig(model)));
  return rig;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const { clamp, damp } = THREE.MathUtils;

const gaze = new THREE.Euler(0, 0, 0, "YXZ");
const turn = new THREE.Quaternion();
const eye = new THREE.Vector3();

/**
 * The visitor's own body, so looking down finds a chest, hands and feet, and
 * the mirrors find a person. Driven off the camera while standing. In a seat
 * the body stays in the seat, and only the head and a held remote follow.
 * No shadow: the shadow map is drawn on demand, and a caster that moves every
 * frame would make it redraw every frame.
 */
export function Body({
  hidden,
  seat,
  holding,
  whole = false,
}: {
  hidden: boolean;
  seat: SeatId | null;
  /** The TV remote, in the right hand. */
  holding: boolean;
  /** Keeps the head on for the main view too, while something other than the
   *  visitor's eye is drawing the frame. */
  whole?: boolean;
}) {
  const { scene } = useGLTF(URL);
  const rig = useMemo(() => rigOf(scene), [scene]);
  const head = useMemo(() => scene.getObjectByName("Head") ?? null, [scene]);
  const grip = useMemo(() => rig.grip(), [rig]);
  const root = useRef<THREE.Group>(null);
  const me = useRef({
    pose: newPose(),
    stand: newPose(),
    sit: newPose(),
    held: newPose(),
    /** The seat it is in or getting up from, and how far into it. */
    seat: null as SeatId | null,
    seated: 0,
    holding: 0,
    yaw: null as number | null,
    phase: 0,
    last: new THREE.Vector3(),
    speed: new THREE.Vector2(),
  });

  useEffect(() => {
    scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      // Skinned bounds are the rest pose's: a leg on the sofa leaves them and culls.
      m.frustumCulled = false;
      m.raycast = () => {};
    });
  }, [scene]);

  /* Headless in the visitor's own view, whole in the mirrors: the camera is
     inside the head. The mirrors render at priority 0 and the frame after 0.5. */
  const showHead = (on: boolean) => {
    // eslint-disable-next-line react-hooks/immutability -- the loaded model is posed in place
    if (head) head.visible = on;
  };
  useFrame(() => showHead(true), -1);
  useFrame(() => showHead(whole), 0.5);

  // After the walk has moved the eye (0) and before the matrices update (0.5).
  useFrame(({ camera, clock }, rawDelta) => {
    const g = root.current;
    if (!g) return;
    const s = me.current;
    const dt = clamp(rawDelta, 1e-4, 0.05);
    const p = camera.position;
    const floor: number = camera.userData.footing ?? 0;
    gaze.setFromQuaternion(camera.quaternion);
    const look = gaze.y + Math.PI;
    const down = clamp(-gaze.x / 1.3, 0, 1);

    const dx = (p.x - s.last.x) / dt;
    const dz = (p.z - s.last.z) / dt;
    s.last.copy(p);
    s.yaw ??= look;
    // A teleport (the intro) is not a sprint, and being lowered into a seat is not a walk.
    const still = Math.hypot(dx, dz) > 8 || seat !== null;
    const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    s.speed.x = damp(s.speed.x, still ? 0 : dx * cos - dz * sin, 9, dt);
    s.speed.y = damp(s.speed.y, still ? 0 : dx * sin + dz * cos, 9, dt);
    const speed = s.speed.length();

    const off = wrap(look - s.yaw);
    // Looking down at yourself, you stand straight under your own eyes.
    const spare = speed > 0.2 ? 0 : FOLLOW * (1 - down);
    const over = Math.sign(off) * Math.max(0, Math.abs(off) - spare);
    const turned = over * (1 - Math.exp(-14 * dt));
    s.yaw += turned;
    // Turning on the spot takes small steps.
    const stepping = Math.max(speed, Math.min(0.45, Math.abs(turned / dt) * 0.25));
    s.phase += ((stepping * dt) / stride(stepping)) * Math.PI * 2 * (s.speed.y < -0.1 ? -1 : 1);

    const vz = s.speed.y + (speed < 0.2 ? stepping - speed : 0);
    // Walking backward runs the cycle backward, along the same line.
    const back = s.speed.y < -0.1 ? -1 : 1;
    upright(rig, s.stand, {
      y: p.y - floor,
      vx: s.speed.x * back,
      vz: vz * back,
      phase: s.phase,
      down,
      time: clock.elapsedTime,
    });

    if (seat) s.seat = seat;
    s.seated = damp(s.seated, seat ? 1 : 0, 6, dt);
    const k = THREE.MathUtils.smoothstep(s.seated, 0.02, 0.98);
    let yaw = s.yaw;
    g.position.set(p.x, floor, p.z);
    if (s.seat && k > 0) {
      const { yaw: faces, pose } = SITS[s.seat];
      const at = SEATS[s.seat].pos;
      pose(rig, s.sit, down, clock.elapsedTime);
      mixPose(s.pose, s.stand, s.sit, k);
      yaw = s.yaw + wrap(faces - s.yaw) * k;
      g.position.set(p.x + (at[0] - p.x) * k, floor * (1 - k), p.z + (at[2] - p.z) * k);
    } else copyPose(s.pose, s.stand);
    g.rotation.y = yaw;

    const side = wrap(look - yaw);
    pitched(s.pose.head, side, -gaze.x);
    const angle = s.pose.chest.angleTo(s.pose.head);
    if (angle > NECK_TURN) s.pose.head.slerpQuaternions(s.pose.chest, turn.copy(s.pose.head), NECK_TURN / angle);

    s.holding = damp(s.holding, holding ? 1 : 0, 10, dt);
    if (s.holding > 0.01) {
      copyPose(s.held, s.pose);
      eye.copy(p).sub(g.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
      hold(rig, s.held, eye, pitched(turn, clamp(side, -0.9, 0.9), clamp(-gaze.x, -0.5, 0.7)));
      mixPose(s.pose, copyPose(s.sit, s.pose), s.held, s.holding);
    }
    rig.apply(s.pose);
  }, 0.4);

  return (
    <group ref={root} visible={!hidden} userData={VISITOR}>
      <primitive object={scene} />
      {holding &&
        createPortal(
          <group position={grip.position} quaternion={grip.quaternion}>
            <RemoteModel />
          </group>,
          grip.bone,
        )}
    </group>
  );
}

/** Marks what belongs to the visitor, which is not a surface to put things on. */
const VISITOR = { visitor: true };

export const preloadBody = () => useGLTF.preload(URL);
