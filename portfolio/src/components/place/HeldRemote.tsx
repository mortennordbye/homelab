"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { isTyping } from "./FirstPerson";
import { RemoteModel } from "./furniture/living";
import { useSay } from "./interaction";
import { useRoomLang } from "./lang";
import { IN_HAND } from "./poses";
import type { Dict } from "@/lib/i18n";

const NO_SURFACE: Dict<string> = { en: "nowhere flat to put it there", no: "ingen flat plass å legge den der" };

/** The body faces +z and the camera -z. */
const CAMERA = new THREE.Vector3(-1, 1, -1);

/** As far as the hand reaches: the same as the crosshair's. */
const REACH = 2.4;

const THROW_SPEED = 6.5;
const THROW_LIFT = 1.6;
const GRAVITY = 9.8;
/** How much speed a bounce off a wall keeps. */
const BOUNCE = 0.35;

/** Where a put-down remote lies, in world space. */
export type RemotePlace = { position: [number, number, number]; yaw: number };

const raycaster = new THREE.Raycaster(undefined, undefined, 0, REACH);
const centre = new THREE.Vector2(0, 0);
const normal = new THREE.Vector3();
const instance = new THREE.Matrix4();
const look = new THREE.Vector3();

/** Not somewhere to put things: the visitor's own body and the remote in hand. */
function skip(o: THREE.Object3D, held?: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (p === held || p.userData.visitor) return true;
  }
  return false;
}

/** What the visitor can do with the remote in hand. `Body` draws the hand and
 *  the remote. */
export function HeldRemote({
  onPutDown,
  onThrow,
}: {
  onPutDown: (at: RemotePlace) => void;
  /** T: let go of it at speed, from where the hand is. */
  onThrow: (from: THREE.Vector3, velocity: THREE.Vector3) => void;
}) {
  const say = useSay();
  const lang = useRoomLang();
  const { camera, scene } = useThree();

  /* Q lays it on the first upward-facing surface the crosshair finds within
     reach, turned the way the visitor faces. A wall, or nothing, keeps it in
     hand. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.code === "KeyT") {
        const from = IN_HAND.clone().multiply(CAMERA).applyQuaternion(camera.quaternion).add(camera.position);
        camera.getWorldDirection(look);
        onThrow(from, look.multiplyScalar(THROW_SPEED).add(new THREE.Vector3(0, THROW_LIFT, 0)));
        return;
      }
      if (e.code !== "KeyQ") return;
      raycaster.setFromCamera(centre, camera);
      const hit = raycaster
        .intersectObject(scene, true)
        .find((h) => h.face && !skip(h.object));
      if (hit?.face) {
        normal.copy(hit.face.normal);
        const mesh = hit.object as THREE.InstancedMesh;
        if (mesh.isInstancedMesh && hit.instanceId !== undefined) {
          mesh.getMatrixAt(hit.instanceId, instance);
          normal.transformDirection(instance);
        }
        normal.transformDirection(hit.object.matrixWorld);
        if (normal.y > 0.75) {
          camera.getWorldDirection(look);
          onPutDown({
            position: [hit.point.x, hit.point.y + 0.001, hit.point.z],
            yaw: Math.atan2(look.x, look.z),
          });
          return;
        }
      }
      say(NO_SURFACE[lang], 1800);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [camera, scene, say, lang, onPutDown, onThrow]);

  return null;
}

const step = new THREE.Vector3();
const flyRay = new THREE.Raycaster();
const hitNormal = new THREE.Vector3();
const hitInstance = new THREE.Matrix4();

/**
 * The remote in flight after a throw. Gravity, a spin, and a ray along each
 * frame's step: an upward face (floor, table, sofa) is where it lands, any
 * other face bounces it back with most of its speed gone. The ray only runs
 * while it flies, which is never more than a couple of seconds.
 */
export function ThrownRemote({
  from,
  velocity,
  onLand,
}: {
  from: THREE.Vector3;
  velocity: THREE.Vector3;
  onLand: (at: RemotePlace) => void;
}) {
  const g = useRef<THREE.Group>(null);
  const { scene } = useThree();
  const pos = useRef(from.clone());
  const vel = useRef(velocity.clone());
  const age = useRef(0);
  const landed = useRef(false);

  useFrame((_, rawDelta) => {
    const r = g.current;
    if (!r || landed.current) return;
    const dt = Math.min(rawDelta, 0.04);
    age.current += dt;
    vel.current.y -= GRAVITY * dt;
    step.copy(vel.current).multiplyScalar(dt);
    const len = step.length();
    const land = (p: THREE.Vector3) => {
      landed.current = true;
      onLand({ position: [p.x, p.y + 0.001, p.z], yaw: Math.atan2(vel.current.x, vel.current.z) });
    };

    if (len > 1e-5) {
      flyRay.set(pos.current, step.clone().normalize());
      flyRay.far = len + 0.02;
      const hit = flyRay
        .intersectObject(scene, true)
        .find((h) => h.face && !skip(h.object, r));
      if (hit?.face) {
        hitNormal.copy(hit.face.normal);
        const mesh = hit.object as THREE.InstancedMesh;
        if (mesh.isInstancedMesh && hit.instanceId !== undefined) {
          mesh.getMatrixAt(hit.instanceId, hitInstance);
          hitNormal.transformDirection(hitInstance);
        }
        hitNormal.transformDirection(hit.object.matrixWorld);
        if (hitNormal.y > 0.6) {
          land(hit.point);
          return;
        }
        // Off the wall: reflect, lose most of the speed, step clear of the face.
        vel.current.reflect(hitNormal).multiplyScalar(BOUNCE);
        pos.current.copy(hit.point).addScaledVector(hitNormal, 0.02);
      } else {
        pos.current.add(step);
      }
    }
    // Belt and braces: the floor, and a throw that somehow never comes down.
    if (pos.current.y <= 0 || age.current > 4) {
      pos.current.y = 0;
      land(pos.current);
      return;
    }
    r.position.copy(pos.current);
    r.rotation.x += dt * 9;
    r.rotation.y += dt * 4;
  });

  return (
    <group ref={g} position={from}>
      <RemoteModel />
    </group>
  );
}
