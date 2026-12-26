import * as THREE from "three";
import { FLAT, wallBoxes } from "./flat";

/** Drawn in by a hair, so a thing that touches a wall's end is never "behind" it. */
const EDGE = 0.005;
/** The stubs beside a doorway hide nothing worth the test. */
const WALLS = wallBoxes()
  .filter((b) => Math.max(b.hx, b.hz) > 0.25)
  .map((b) => ({
    x0: b.x - b.hx + EDGE,
    x1: b.x + b.hx - EDGE,
    z0: b.z - b.hz + EDGE,
    z1: b.z + b.hz - EDGE,
  }));
type Wall = (typeof WALLS)[number];

/** Nearer than this, the camera's near plane can cut through the wall and show
 *  what is behind it. */
const TOO_CLOSE = 0.25;

type Bounds = { geometry: THREE.BufferGeometry; at: THREE.Matrix4; box: THREE.Box3 };
/** World boxes, with what each was worked out from. */
const boxes = new WeakMap<THREE.Mesh, Bounds>();
const sphere = new THREE.Sphere();

function worldBox(m: THREE.Mesh) {
  let b = boxes.get(m);
  if (!b) boxes.set(m, (b = { geometry: m.geometry, at: new THREE.Matrix4(), box: new THREE.Box3() }));
  if (m instanceof THREE.InstancedMesh) {
    // Never kept: the instances can move under an unchanged matrix.
    if (!m.boundingSphere) m.computeBoundingSphere();
    return sphere.copy(m.boundingSphere!).applyMatrix4(m.matrixWorld).getBoundingBox(b.box);
  }
  if (b.box.isEmpty() || b.geometry !== m.geometry || !b.at.equals(m.matrixWorld)) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.geometry = m.geometry;
    b.at.copy(m.matrixWorld);
    b.box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
  }
  return b.box;
}

/** Whether the line from the eye to a plan point crosses the wall. With a
 *  mirror, only the part of the wall in front of its plane counts: the eye is
 *  behind the glass, and nothing there is drawn. */
function crosses(eye: THREE.Vector3, x: number, z: number, w: Wall, mirror: THREE.Plane | null) {
  let from = 0;
  let to = 1;
  if (mirror) {
    const a = mirror.distanceToPoint(eye);
    const b = mirror.normal.x * x + mirror.normal.y * eye.y + mirror.normal.z * z + mirror.constant;
    if (a >= 0 || b <= 0) return false;
    from = a / (a - b);
  }
  const dx = x - eye.x;
  const dz = z - eye.z;
  if (Math.abs(dx) < 1e-6) {
    if (eye.x < w.x0 || eye.x > w.x1) return false;
  } else {
    const p = (w.x0 - eye.x) / dx;
    const q = (w.x1 - eye.x) / dx;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  if (Math.abs(dz) < 1e-6) {
    if (eye.z < w.z0 || eye.z > w.z1) return false;
  } else {
    const p = (w.z0 - eye.z) / dz;
    const q = (w.z1 - eye.z) / dz;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  return from < to;
}

/** A wall's shadow is convex, so four hidden corners mean a hidden box. */
function behindWall(eye: THREE.Vector3, b: THREE.Box3, mirror: THREE.Plane | null) {
  for (const w of WALLS) {
    if (
      eye.x > w.x0 - TOO_CLOSE && eye.x < w.x1 + TOO_CLOSE &&
      eye.z > w.z0 - TOO_CLOSE && eye.z < w.z1 + TOO_CLOSE
    )
      continue;
    if (
      crosses(eye, b.min.x, b.min.z, w, mirror) &&
      crosses(eye, b.max.x, b.max.z, w, mirror) &&
      crosses(eye, b.min.x, b.max.z, w, mirror) &&
      crosses(eye, b.max.x, b.min.z, w, mirror)
    )
      return true;
  }
  return false;
}

const lists = new WeakMap<THREE.Scene, { at: number; meshes: THREE.Mesh[] }>();

/** The scene's drawn meshes, listed once a second: the walk costs more than the
 *  test. A mesh too new for the list is only drawn when it need not be. */
function drawn(scene: THREE.Scene) {
  let list = lists.get(scene);
  if (!list || performance.now() - list.at > 1000) {
    const meshes: THREE.Mesh[] = [];
    scene.traverseVisible((o) => {
      if ((o as THREE.Mesh).isMesh && !o.children.length) meshes.push(o as THREE.Mesh);
    });
    list = { at: performance.now(), meshes };
    lists.set(scene, list);
  }
  return list.meshes;
}

/**
 * Hides every mesh that stands wholly behind one interior wall as seen from
 * `eye`, and returns what it hid for `unhide`. The walls run floor to ceiling,
 * so this is a test in plan. Doorways are holes whether the leaf is open or
 * shut, so nothing pops when a door moves.
 *
 * Always unhide right after the render: React and the shadow map must see the
 * real `visible`. A render that also draws the shadow map hides nothing,
 * because every caster has to be in it.
 */
export function hideBehindWalls(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  eye: THREE.Vector3,
  mirror: THREE.Plane | null = null,
): THREE.Object3D[] {
  const hidden: THREE.Object3D[] = [];
  if (gl.shadowMap.needsUpdate || eye.y < 0 || eye.y > FLAT.h) return hidden;
  for (const m of drawn(scene)) {
    if (!m.visible || !m.frustumCulled || !behindWall(eye, worldBox(m), mirror)) continue;
    m.visible = false;
    hidden.push(m);
  }
  return hidden;
}

export function unhide(hidden: THREE.Object3D[]) {
  for (const o of hidden) o.visible = true;
}
