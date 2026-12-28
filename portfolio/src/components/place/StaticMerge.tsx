"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WALL_T, ZONES, px, pz } from "./flat";

/**
 * userData that keeps a subtree out of `StaticMerge`. Anything whose transform
 * or material changes after mount needs it, or it freezes in the merged copy.
 * `Interactive` carries it, which covers everything that is picked, hovered,
 * opened or switched.
 */
export const NO_MERGE = { noMerge: true };

/**
 * userData that puts a subtree back into the merge under a NO_MERGE, for the
 * parts of an `Interactive` that never move or change material: a carcass, a
 * frame's print. They stay pickable because the hover raycast ignores
 * `visible`. A NO_MERGE further down excludes its subtree again.
 */
export const MERGE_STATIC = { mergeStatic: true };

/**
 * userData for the group a `Door` or `Drawer` animates. Its meshes are drawn
 * through one BatchedMesh per material shared by every leaf in the flat, and
 * each instance follows its leaf's transform. Nothing in it may change
 * relative to the leaf after mount: the same rule as the static merge, one
 * level down. A NO_MERGE inside excludes its subtree again.
 */
export const MERGE_LEAF = { mergeLeaf: true };

/**
 * userData for a mesh that stays put in the leaf that holds it, or in the room.
 * All of them in the flat share a BatchedMesh per finish, although an
 * `Interactive` sits in between.
 */
export const MERGE_ITEMS = { mergeItems: true };

/**
 * userData for the group that holds a cupboard's doors or drawers and its
 * MERGE_ITEMS. Those are drawn only while one of its leaves is off its rest
 * pose, so what is behind a shut door costs nothing.
 */
export const CUPBOARD = { cupboard: true };

type Cupboard = {
  leaves: { leaf: THREE.Object3D; at: THREE.Vector3; turn: THREE.Quaternion }[];
  /** Shows or hides one thing in it. */
  show: ((open: boolean) => void)[];
  open: boolean;
};

const ajar = ({ leaves }: Cupboard) =>
  leaves.some(({ leaf, at, turn }) => leaf.position.distanceToSquared(at) > 1e-8 || Math.abs(leaf.quaternion.dot(turn)) < 1 - 1e-7);

const KEYED_MAPS = ["map", "normalMap", "roughnessMap", "metalnessMap"] as const;
const UNSUPPORTED_MAPS = [
  "aoMap",
  "alphaMap",
  "bumpMap",
  "displacementMap",
  "emissiveMap",
  "envMap",
  "lightMap",
] as const;

const textureKey = (t: THREE.Texture | null) =>
  t
    ? `${t.source.uuid}:${t.repeat.x},${t.repeat.y}:${t.offset.x},${t.offset.y}:${t.rotation}:${t.wrapS},${t.wrapT}:${t.colorSpace}`
    : "-";

/** Equal for two materials only if they draw identically but for their colour,
 *  which the merge can carry per piece; null for any material this does not know
 *  how to compare, which is then left alone. */
function materialKey(m: THREE.Material): string | null {
  // Exact class: drei's shader-patched subclasses must not pass as plain ones.
  if (m.constructor !== THREE.MeshStandardMaterial) return null;
  const s = m as THREE.MeshStandardMaterial;
  if (s.transparent || s.alphaTest > 0 || !s.depthWrite || s.polygonOffset) return null;
  if (UNSUPPORTED_MAPS.some((k) => s[k])) return null;
  return [
    s.vertexColors && s.color.getHexString(),
    s.emissive.getHexString(),
    s.emissiveIntensity,
    s.roughness,
    s.metalness,
    s.side,
    s.flatShading,
    s.vertexColors,
    s.envMapIntensity,
    s.normalScale.x,
    s.normalScale.y,
    s.normalMapType,
    s.fog,
    s.toneMapped,
    s.wireframe,
    "CLOTH" in (s.defines ?? {}),
    ...KEYED_MAPS.map((k) => textureKey(s[k])),
  ].join("|");
}

function meshKey(mesh: THREE.Mesh): string | null {
  const props = (mesh as unknown as { __r3f?: { props?: object } }).__r3f?.props;
  const g = mesh.geometry;
  if (
    (mesh as THREE.InstancedMesh).isInstancedMesh ||
    (mesh as THREE.SkinnedMesh).isSkinnedMesh ||
    Array.isArray(mesh.material) ||
    mesh.renderOrder !== 0 ||
    mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender ||
    // A `visible` prop means React toggles it, and would un-hide the original.
    (props && "visible" in props) ||
    // Baking a mirrored transform would turn the faces inside out.
    mesh.matrixWorld.determinant() < 0 ||
    Object.keys(g.morphAttributes).length > 0 ||
    g.drawRange.count !== Infinity
  )
    return null;
  const attrs: string[] = [];
  for (const [name, a] of Object.entries(g.attributes)) {
    if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return null;
    const b = a as THREE.BufferAttribute;
    attrs.push(`${name}:${b.itemSize}:${b.array.constructor.name}:${b.normalized}`);
  }
  const material = materialKey(mesh.material as THREE.Material);
  if (material === null) return null;
  return `${material}#${attrs.sort().join(",")}#${g.index ? "i" : "n"}#${mesh.castShadow}${mesh.receiveShadow}`;
}

/* The two rooms with walls all round, and the entré with the coat alcove in its
   east wall. The rest of the flat is seen as one. */
const ROOMS = [ZONES.bedroom, ZONES.bath, { ...ZONES.hall, x1: 7 }].map(
  (r) =>
    new THREE.Box3(
      new THREE.Vector3(px(r.x0) - WALL_T / 2, -Infinity, pz(r.z0) - WALL_T / 2),
      new THREE.Vector3(px(r.x1) + WALL_T / 2, Infinity, pz(r.z1) + WALL_T / 2),
    ),
);
const bounds = new THREE.Box3();

/** Which of those a mesh is wholly in, or -1. The merge keeps them apart, so a
 *  wall or the edge of the view can hide a whole room (see wallCull.ts). */
function roomOf(mesh: THREE.Mesh) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
  return ROOMS.findIndex((r) => r.containsBox(bounds));
}

/** One thing in a BatchedMesh, following the leaf it belongs to. */
type Piece = { cupboard: Cupboard | null; mesh: THREE.Mesh; leaf: THREE.Object3D; inLeaf: THREE.Matrix4; paint: THREE.Color };

const piece = (mesh: THREE.Mesh, leaf: THREE.Object3D, cupboard: Cupboard | null): Piece => ({
  cupboard,
  mesh,
  leaf,
  inLeaf: leaf.matrixWorld.clone().invert().multiply(mesh.matrixWorld),
  paint: paintOf(mesh),
});

const paintOf = (m: THREE.Mesh) => (m.material as THREE.MeshStandardMaterial).color;

/** One material for pieces that are finished like `mesh`: its own when they are
 *  all of its colour, or a white copy that takes the colour of each piece. A copy, because React and
 *  other meshes still own the original. */
function sharedMaterial(mesh: THREE.Mesh, colours: THREE.Color[], made: THREE.Material[]) {
  const first = mesh.material as THREE.MeshStandardMaterial;
  if (colours.every((c) => c.equals(first.color))) return { material: first, mixed: false };
  const material = first.clone();
  material.color.set("#ffffff");
  made.push(material);
  return { material, mixed: true };
}

/** The colour of a piece on every one of its vertices. */
function painted(g: THREE.BufferGeometry, { r, g: green, b }: THREE.Color) {
  const n = g.getAttribute("position").count;
  const colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set([r, green, b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return g;
}

/**
 * Draws its static children as one mesh per finish and room instead of one
 * mesh per piece. The flat was bound by draw-call submission, and almost none of
 * its hundreds of boards, panels and fronts ever change after mount.
 *
 * Runs once, after the subtree mounts. The originals are hidden, not removed,
 * so React still owns them; anything mounted later draws on its own as usual.
 * The trap is a mesh whose transform or material changes afterwards without
 * a `visible` prop or an `Interactive` above it: tag it with NO_MERGE, or the
 * merged copy keeps the pose it had at mount.
 */
export function StaticMerge({ children }: { children: React.ReactNode }) {
  const root = useRef<THREE.Group>(null);
  const cupboards = useRef<Cupboard[]>([]);

  useFrame(() => {
    for (const c of cupboards.current) {
      const open = ajar(c);
      if (open === c.open) continue;
      c.open = open;
      for (const show of c.show) show(open);
    }
  });

  useLayoutEffect(() => {
    const group = root.current;
    if (!group) return;
    group.updateWorldMatrix(true, true);
    const toRoot = group.matrixWorld.clone().invert();

    const buckets = new Map<string, THREE.Mesh[]>();
    const leafBuckets = new Map<string, Piece[]>();
    // A NO_MERGE subtree is still walked, since a MERGE_STATIC part may sit inside it.
    // `holder` is the leaf that carries this, a NO_MERGE in between or not.
    const visit = (o: THREE.Object3D, blocked: boolean, leaf: THREE.Object3D | null, holder: THREE.Object3D, cupboard: Cupboard | null) => {
      if (!o.visible) return;
      if (o.userData.cupboard) {
        cupboard = { leaves: [], show: [], open: false };
        cupboards.current.push(cupboard);
      }
      if (o.userData.noMerge) {
        blocked = true;
        leaf = null;
      } else if (o.userData.mergeLeaf) {
        blocked = false;
        // Not a leaf on a leaf: the pin on the fridge door bobs all the time.
        if (holder === group) cupboard?.leaves.push({ leaf: o, at: o.position.clone(), turn: o.quaternion.clone() });
        leaf = holder = o;
      } else if (o.userData.mergeStatic && !leaf) blocked = false;
      const items = !!o.userData.mergeItems;
      if ((!blocked || items) && (o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        const key = meshKey(mesh);
        const mover = items ? holder : leaf;
        if (key && mover) leafBuckets.set(key, [...(leafBuckets.get(key) ?? []), piece(mesh, mover, items ? cupboard : null)]);
        else if (key) {
          const bucket = `${roomOf(mesh)}#${key}`;
          buckets.set(bucket, [...(buckets.get(bucket) ?? []), mesh]);
        } else if (items && cupboard) {
          // See-through, so it is drawn on its own.
          mesh.visible = false;
          cupboard.show.push((open) => (mesh.visible = open));
        }
      }
      o.children.forEach((c) => visit(c, blocked, leaf, holder, cupboard));
    };
    group.children.forEach((c) => visit(c, false, null, group, null));

    const made: THREE.Mesh[] = [];
    const hidden: THREE.Mesh[] = [];
    const paints: THREE.Material[] = [];
    const local = new THREE.Matrix4();
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue;
      const { material, mixed } = sharedMaterial(meshes[0], meshes.map(paintOf), paints);
      if (mixed) material.vertexColors = true;
      const parts = meshes.map((m) => {
        const g = m.geometry.clone().applyMatrix4(local.multiplyMatrices(toRoot, m.matrixWorld));
        return mixed ? painted(g, paintOf(m)) : g;
      });
      const geometry = mergeGeometries(parts);
      parts.forEach((p) => p.dispose());
      if (!geometry) continue;
      const merged = new THREE.Mesh(geometry, material);
      merged.castShadow = meshes[0].castShadow;
      merged.receiveShadow = meshes[0].receiveShadow;
      group.add(merged);
      made.push(merged);
      for (const m of meshes) {
        m.visible = false;
        hidden.push(m);
      }
    }

    for (const parts of leafBuckets.values()) {
      if (parts.length < 2) continue;
      const geometries = [...new Set(parts.map((p) => p.mesh.geometry))];
      const { material, mixed } = sharedMaterial(parts[0].mesh, parts.map((p) => p.paint), paints);
      const batch = new THREE.BatchedMesh(
        parts.length,
        geometries.reduce((n, g) => n + g.getAttribute("position").count, 0),
        geometries.reduce((n, g) => n + (g.getIndex()?.count ?? 0), 0),
        material,
      );
      const ids = new Map(geometries.map((g) => [g, batch.addGeometry(g)]));
      const instances = parts.map(({ mesh, leaf, inLeaf }) => ({
        id: batch.addInstance(ids.get(mesh.geometry)!),
        leaf,
        inLeaf,
        at: new THREE.Matrix4().makeScale(0, 0, 0),
      }));
      parts.forEach(({ cupboard }, i) => {
        if (!cupboard) return;
        batch.setVisibleAt(instances[i].id, false);
        cupboard.show.push((open) => batch.setVisibleAt(instances[i].id, open));
      });
      if (mixed) instances.forEach(({ id }, i) => batch.setColorAt(id, parts[i].paint));
      /* In onBeforeRender, not useFrame: only there is every matrixWorld
         current, and onBeforeShadow calls it before each shadow pass. It runs
         after the renderer culls the batch as a whole, so that cull stays off
         and instances are culled one by one. */
      const sync = () => {
        for (const i of instances) {
          if (i.at.equals(i.leaf.matrixWorld)) continue;
          i.at.copy(i.leaf.matrixWorld);
          batch.setMatrixAt(i.id, local.multiplyMatrices(toRoot, i.at).multiply(i.inLeaf));
        }
      };
      batch.onBeforeRender = (...args) => {
        sync();
        THREE.BatchedMesh.prototype.onBeforeRender.apply(batch, args);
      };
      batch.frustumCulled = false;
      batch.castShadow = parts[0].mesh.castShadow;
      batch.receiveShadow = parts[0].mesh.receiveShadow;
      group.add(batch);
      made.push(batch);
      for (const { mesh } of parts) {
        mesh.visible = false;
        hidden.push(mesh);
      }
    }

    return () => {
      for (const c of cupboards.current) for (const show of c.show) show(true);
      cupboards.current = [];
      for (const m of made) {
        group.remove(m);
        if (m instanceof THREE.BatchedMesh) m.dispose();
        else m.geometry.dispose();
      }
      for (const m of paints) m.dispose();
      for (const m of hidden) m.visible = true;
    };
  }, []);

  return <group ref={root}>{children}</group>;
}
