"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { wallDistance } from "./interaction";
import { hideBehindWalls, unhide } from "./wallCull";

const frustum = new THREE.Frustum();
const viewProj = new THREE.Matrix4();
const sphere = new THREE.Sphere();
const centre = new THREE.Vector3();
const normal = new THREE.Vector3();
const toCamera = new THREE.Vector3();
const ray = new THREE.Ray();
const corner = new THREE.Vector3();

/** Whether any of the pane's centre and four corners has a clear line to the
 *  eye through the interior walls. */
function unwalled(m: THREE.Mesh, eye: THREE.Vector3) {
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  const { min, max } = m.geometry.boundingBox!;
  const points: [number, number][] = [
    [(min.x + max.x) / 2, (min.y + max.y) / 2],
    [min.x, min.y],
    [max.x, min.y],
    [min.x, max.y],
    [max.x, max.y],
  ];
  return points.some(([x, y]) => {
    corner.set(x, y, 0).applyMatrix4(m.matrixWorld);
    const d = eye.distanceTo(corner);
    ray.set(eye, corner.sub(eye).normalize());
    return wallDistance(ray) >= d;
  });
}

/**
 * True while the pane could be in the picture: in front of it, within `reach`,
 * inside the view frustum, and not wholly behind an interior wall. So a mirror
 * is live from any angle it can be seen, through a doorway included.
 */
export function useSeen(ref: React.RefObject<THREE.Mesh | null>, reach = 8) {
  const [seen, setSeen] = useState(false);
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    sphere.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
    m.getWorldPosition(centre);
    normal.set(0, 0, 1).transformDirection(m.matrixWorld);
    toCamera.subVectors(camera.position, centre);
    viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProj);
    const now =
      toCamera.dot(normal) > 0 &&
      toCamera.length() < reach &&
      frustum.intersectsSphere(sphere) &&
      unwalled(m, camera.position);
    if (now !== seen) setSeen(now);
  });
  return seen;
}

/** The reflector's surface: the mirrored picture times the glass's tint. Unlit,
 *  because the picture already is the light. */
class MirrorMaterial extends THREE.MeshBasicMaterial {
  readonly picture = { value: null as THREE.Texture | null };
  readonly projector = { value: new THREE.Matrix4() };

  constructor() {
    super({ color: "#dfe4e1", fog: false });
  }

  onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
    shader.uniforms.picture = this.picture;
    shader.uniforms.projector = this.projector;
    shader.vertexShader = `uniform mat4 projector;\nvarying vec4 vPicture;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvPicture = projector * vec4(position, 1.0);",
    );
    shader.fragmentShader = `uniform sampler2D picture;\nvarying vec4 vPicture;\n${shader.fragmentShader}`.replace(
      "#include <map_fragment>",
      "diffuseColor.rgb *= texture2DProj(picture, vPicture).rgb;",
    );
  }
}

const NDC_TO_UV = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const crop = new THREE.Matrix4();
const plane = new THREE.Plane();
const clip = new THREE.Vector4();
const q = new THREE.Vector4();
const reflection = new THREE.Matrix4();
const screen = new THREE.Vector2();

/** The rectangle of the picture the pane covers, in target pixels with one to
 *  spare for filtering, or null when it covers none. */
function paneRect(m: THREE.Mesh, eye: THREE.PerspectiveCamera, across: number, up: number) {
  const { min, max } = m.geometry.boundingBox!;
  let [x0, y0, x1, y1] = [1, 1, -1, -1];
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      clip.set(x, y, 0, 1).applyMatrix4(m.matrixWorld);
      clip.applyMatrix4(eye.matrixWorldInverse).applyMatrix4(eye.projectionMatrix);
      // A corner beside or behind the eye has no place in the picture: take all of it.
      if (clip.w < 0.01) return [0, 0, across, up] as const;
      x0 = Math.min(x0, clip.x / clip.w);
      x1 = Math.max(x1, clip.x / clip.w);
      y0 = Math.min(y0, clip.y / clip.w);
      y1 = Math.max(y1, clip.y / clip.w);
    }
  }
  const px = (v: number, size: number) => (v * 0.5 + 0.5) * size;
  const left = Math.max(0, Math.floor(px(x0, across)) - 1);
  const low = Math.max(0, Math.floor(px(y0, up)) - 1);
  const right = Math.min(across, Math.ceil(px(x1, across)) + 1);
  const top = Math.min(up, Math.ceil(px(y1, up)) + 1);
  return right > left && top > low ? ([left, low, right, top] as const) : null;
}

/**
 * Renders the flat into `target` as the pane mirrors it. Only the part of the
 * picture the pane covers is drawn, through a frustum just as narrow, so what
 * the pane cannot show is culled. The pixels land where a full picture would
 * have them.
 */
function renderMirror(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  m: THREE.Mesh,
  eye: THREE.PerspectiveCamera,
  target: THREE.WebGLRenderTarget,
) {
  const material = m.material as MirrorMaterial;
  material.picture.value = target.texture;
  const { width: across, height: up } = target;
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();

  normal.set(0, 0, 1).transformDirection(m.matrixWorld);
  centre.setFromMatrixPosition(m.matrixWorld);
  plane.setFromNormalAndCoplanarPoint(normal, centre);
  if (plane.distanceToPoint(toCamera.setFromMatrixPosition(camera.matrixWorld)) <= 0) return;

  /* The camera reflected in the plane, then flipped on its own x so it stays
     right-handed and the faces keep their winding. */
  const { x, y, z } = normal;
  const d = plane.constant;
  reflection.set(
    1 - 2 * x * x, -2 * x * y, -2 * x * z, -2 * d * x,
    -2 * x * y, 1 - 2 * y * y, -2 * y * z, -2 * d * y,
    -2 * x * z, -2 * y * z, 1 - 2 * z * z, -2 * d * z,
    0, 0, 0, 1,
  );
  eye.matrixWorld.copy(camera.matrixWorld).premultiply(reflection).scale(corner.set(-1, 1, 1));
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
  eye.projectionMatrix.copy(camera.projectionMatrix);

  material.projector.value
    .copy(NDC_TO_UV)
    .multiply(eye.projectionMatrix)
    .multiply(eye.matrixWorldInverse)
    .multiply(m.matrixWorld);

  const rect = paneRect(m, eye, across, up);
  if (!rect) return;
  const [left, low, right, top] = rect;
  const w = right - left;
  const h = top - low;
  target.viewport.set(left, low, w, h);
  target.scissor.set(left, low, w, h);
  const p = eye.projectionMatrix.premultiply(
    crop.set(across / w, 0, 0, (across - left - right) / w, 0, up / h, 0, (up - low - top) / h, 0, 0, 1, 0, 0, 0, 0, 1),
  ).elements;

  /* The near plane moved onto the glass, or the wall behind it fills the
     picture: http://www.terathon.com/code/oblique.html */
  plane.applyMatrix4(eye.matrixWorldInverse);
  clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  clip.multiplyScalar(2 / clip.dot(q));
  p[2] = clip.x;
  p[6] = clip.y;
  p[10] = clip.z + 1;
  p[14] = clip.w;

  plane.setFromNormalAndCoplanarPoint(normal, centre);
  const hidden = hideBehindWalls(gl, scene, corner.setFromMatrixPosition(eye.matrixWorld), plane);
  m.visible = false;
  gl.setRenderTarget(target);
  gl.state.buffers.depth.setMask(true);
  if (!gl.autoClear) gl.clear();
  gl.render(scene, eye);
  gl.setRenderTarget(null);
  m.visible = true;
  unhide(hidden);
}

/**
 * A mirror pane you are meant to see yourself in: live while it can be seen,
 * and dim glass when it cannot. Each live one renders the flat again every
 * frame. Hidden, never unmounted, so its program is compiled behind the
 * loading screen. The stand-in stays in the scene graph either way, so its
 * world matrix is what the visibility test reads.
 */
export function LiveMirror({
  geometry,
  position,
  resolution = 1536,
  fallback,
}: {
  /** A plane facing local +z. */
  geometry: THREE.BufferGeometry;
  position?: [number, number, number];
  /** The most pixels each way for the whole view, of which the pane takes its
   *  share. Never more than the screen has. */
  resolution?: number;
  /** The stand-in's material, when dim glass is wrong for the frame it sits in. */
  fallback?: React.ReactNode;
}) {
  const standIn = useRef<THREE.Mesh>(null);
  const pane = useRef<THREE.Mesh>(null);
  const live = useSeen(standIn);

  const material = useMemo(() => new MirrorMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  const eye = useMemo(() => {
    const c = new THREE.PerspectiveCamera();
    c.matrixWorldAutoUpdate = false;
    return c;
  }, []);
  const target = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(resolution, resolution, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false });
    t.scissorTest = true;
    return t;
  }, [resolution]);
  useEffect(() => () => target.dispose(), [target]);

  useFrame(({ gl, scene, camera }) => {
    if (!live || !pane.current) return;
    gl.getDrawingBufferSize(screen);
    const across = Math.min(resolution, screen.x);
    const up = Math.min(resolution, screen.y);
    if (target.width !== across || target.height !== up) target.setSize(across, up);
    renderMirror(gl, scene, camera, pane.current, eye, target);
  });

  return (
    <>
      <mesh ref={pane} geometry={geometry} position={position} material={material} visible={live} />
      <mesh ref={standIn} geometry={geometry} position={position} visible={!live}>
        {fallback ?? (
          <meshStandardMaterial color="#4a5057" roughness={0.06} metalness={0.6} envMapIntensity={2.2} />
        )}
      </mesh>
    </>
  );
}

/** The same cull for the visitor's own view: hidden after everything has moved
 *  (0.5) and back before anything else renders the scene (2). */
export function WallCull() {
  const hidden = useRef<THREE.Object3D[]>([]);
  useFrame(({ gl, scene, camera }) => {
    hidden.current = hideBehindWalls(gl, scene, camera.position);
  }, 0.6);
  useFrame(() => unhide(hidden.current), 1.5);
  return null;
}
