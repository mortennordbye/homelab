import * as THREE from "three";
import { LightProbeGridWebGL } from "three/examples/jsm/lighting/LightProbeGridWebGL.js";
import { at } from "../flat";
import { FLOATS, GRIDS, GRID_H, LAYERS, SOURCES, probesIn, type Layer } from "./grids";

/** Bounces after the first. White walls need them: each one returns about 80 %. */
const BOUNCES = 2;
const OPTIONS = { cubemapSize: 16, near: 0.04, far: 14 };
/** A probe with most of its rays this short is inside a wall or a cabinet. */
const BURIED = 0.22;

/** Development only. Computes one layer of `light.bin` from the live scene, as
 *  PROBES x FLOATS numbers. `null` gives what the flat emits with every lamp
 *  off (screens, shades), which the caller subtracts from each layer. */
export async function bakeLayer(gl: THREE.WebGLRenderer, scene: THREE.Scene, layer: Layer | null) {
  const undo: (() => void)[] = [];
  const hide = (o: THREE.Object3D) => {
    if (!o.visible) return;
    o.visible = false;
    undo.push(() => void (o.visible = true));
  };
  const solid: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const light = o as THREE.PointLight;
    if (light.isLight) {
      if (!light.isPointLight || o.userData.bakeLayer !== layer) hide(o);
      else {
        const { bake } = o.userData;
        if (bake) {
          light.intensity = bake.intensity;
          light.color.set(bake.color);
        }
        if (!light.castShadow) {
          light.castShadow = true;
          light.shadow.normalBias = 0.03;
          undo.push(() => void (light.castShadow = false));
        }
      }
    } else if (mesh.isMesh) {
      const reflector = !(mesh as unknown as THREE.BatchedMesh).isBatchedMesh && mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender;
      if (reflector || (mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) hide(o);
      else if (o.visible && !(mesh as unknown as THREE.BatchedMesh).isBatchedMesh) solid.push(mesh);
    }
  });
  const lamps = SOURCES.filter((s) => s.layer === layer).map((s) => {
    const plane = typeof s.size !== "number";
    const [a, b] = plane ? (s.size as [number, number]) : [s.size as number, 0];
    const m = new THREE.Mesh(
      plane ? new THREE.PlaneGeometry(a, b) : new THREE.SphereGeometry(a, 24, 16),
      new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }),
    );
    // Radiance that gives the wanted candela from this much visible area.
    m.material.color.set(s.color).multiplyScalar(s.intensity / (plane ? a * b : Math.PI * a * a));
    m.position.set(...s.position);
    if (s.down) m.rotation.x = Math.PI / 2;
    scene.add(m);
    m.updateMatrixWorld(true);
    return m;
  });
  const grids = GRIDS.map((g, i) => {
    const w = g.x[1] - g.x[0];
    const d = g.z[1] - g.z[0];
    const p = new LightProbeGridWebGL(w, GRID_H, d, ...g.n);
    p.position.set(...at((g.x[0] + g.x[1]) / 2, GRID_H / 2, (g.z[0] + g.z[1]) / 2));
    p.priority = i;
    p.updateBoundingBox();
    scene.add(p);
    return p;
  });

  for (let pass = 0; pass <= BOUNCES; pass++)
    for (const g of grids) {
      const n = g.resolution.x * g.resolution.y * g.resolution.z;
      for (let start = 0; start < n; start += 21) {
        g.bake(gl, scene, { ...OPTIONS, pass, start, count: Math.min(21, n - start) });
        await new Promise((r) => setTimeout(r));
      }
    }

  const out: number[] = [];
  const ctx = gl.getContext() as WebGL2RenderingContext;
  grids.forEach((g, gi) => {
    const [nx, ny, nz] = GRIDS[gi].n;
    const n = probesIn(GRIDS[gi]);
    const sh = new Float32Array(n * FLOATS);
    const slice = new Float32Array(nx * ny * 4);
    const target = (g as unknown as { _renderTarget: THREE.WebGLRenderTarget })._renderTarget;
    for (let v = 0; v < 7; v++)
      for (let z = 0; z < nz; z++) {
        gl.setRenderTarget(target, v * (nz + 2) + 1 + z);
        ctx.readPixels(0, 0, nx, ny, ctx.RGBA, ctx.FLOAT, slice);
        for (let i = 0; i < nx * ny; i++)
          for (let c = 0; c < 4; c++)
            if (v * 4 + c < FLOATS) sh[(z * nx * ny + i) * FLOATS + v * 4 + c] = slice[i * 4 + c];
      }
    gl.setRenderTarget(null);
    // A later grid owns the space it covers, so its light must not leak into this one.
    const owned = grids.slice(gi + 1).map((o) => o.boundingBox);
    fillBuried(g, sh, solid, owned);
    out.push(...sh);
    g.dispose();
    scene.remove(g);
  });
  lamps.forEach((m) => {
    scene.remove(m);
    m.geometry.dispose();
    m.material.dispose();
  });
  undo.forEach((f) => f());
  gl.shadowMap.needsUpdate = true;
  return out;
}

/** Gives a probe that sits inside something the mean of its open neighbours.
 *  Left alone it stays black and leaks a dark stain onto the nearest wall. */
function fillBuried(g: LightProbeGridWebGL, sh: Float32Array, solid: THREE.Mesh[], owned: THREE.Box3[]) {
  const { x: nx, y: ny, z: nz } = g.resolution;
  const ray = new THREE.Raycaster();
  ray.far = BURIED;
  const dirs = Array.from({ length: 26 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 26;
    const a = i * 2.39996;
    const r = Math.sqrt(1 - y * y);
    return new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
  });
  const sides = new Map<THREE.Material, THREE.Side>();
  for (const m of solid)
    for (const mat of [m.material].flat())
      if (!sides.has(mat)) {
        sides.set(mat, mat.side);
        mat.side = THREE.DoubleSide;
      }
  const open: boolean[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < nx * ny * nz; i++) {
    g.getProbePosition(i % nx, Math.floor(i / nx) % ny, Math.floor(i / (nx * ny)), p);
    if (owned.some((b) => b.containsPoint(p))) {
      open.push(false);
      continue;
    }
    const near = dirs.filter((d) => (ray.set(p, d), ray.intersectObjects(solid, false).length > 0)).length;
    open.push(near < 17);
  }
  sides.forEach((side, mat) => (mat.side = side));
  for (let left = open.filter((o) => !o).length, round = 0; left > 0 && round < 9; round++) {
    const next = open.slice();
    open.forEach((o, i) => {
      if (o) return;
      const x = i % nx;
      const y = Math.floor(i / nx) % ny;
      const z = Math.floor(i / (nx * ny));
      const from = [
        [x - 1, y, z], [x + 1, y, z], [x, y - 1, z], [x, y + 1, z], [x, y, z - 1], [x, y, z + 1],
      ]
        .filter(([a, b, c]) => a >= 0 && b >= 0 && c >= 0 && a < nx && b < ny && c < nz)
        .map(([a, b, c]) => a + nx * (b + ny * c))
        .filter((k) => open[k]);
      if (!from.length) return;
      for (let f = 0; f < FLOATS; f++) sh[i * FLOATS + f] = from.reduce((s, k) => s + sh[k * FLOATS + f], 0) / from.length;
      next[i] = true;
      left--;
    });
    next.forEach((o, i) => (open[i] = o));
  }
}

/** Every layer, packed as `light.bin` stores it, in base64. */
export async function bakeAll(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  // Holds the rig still: a layer is one lamp at full, whatever is on now.
  scene.userData.baking = true;
  const own = await bakeLayer(gl, scene, null);
  const half: number[] = [];
  for (const layer of LAYERS) {
    const sh = await bakeLayer(gl, scene, layer);
    for (let i = 0; i < sh.length; i++) half.push(THREE.DataUtils.toHalfFloat(sh[i] - own[i]));
  }
  scene.userData.baking = false;
  const bytes = new Uint8Array(new Uint16Array(half).buffer);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
