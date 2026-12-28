import * as THREE from "three";
import { BIRCH, GRASS, KINDS, STRIDE } from "./plants";
import { boat, cabin, PIER, pier, staveChurch } from "./buildings";
import type { Built, Mesh } from "./build.worker";
import { rng, terrain } from "./land";
import {
  FILES,
  groundMaterial,
  leafMaterial,
  loadTextures,
  pictureMaterial,
  plantMaterial,
  puff,
  sea,
  shared,
  skyDome,
  sun,
  waterfall,
  type Textures,
} from "./look";

/** Only for the visitor's own eyes, not for the mirror in the water. */
const NOT_MIRRORED = 1;
/** Models up to here, pictures from here, in metres. */
const reachOf = (kind: number, small: boolean) =>
  kind >= BIRCH ? (small ? 26 : 45) : kind === GRASS ? (small ? 4.6 : 11) : small ? 4.4 : 8.5;
/** The near plants are picked again after this many metres, or this much of a turn. */
const AGAIN = 1.5,
  TURNED = Math.cos(0.2);
/** Half the view and a margin: what is further to the side than this is left out. */
const SIDE = Math.cos(1.35);

/** The numbers of the fjord, worked out off the main thread. */
function numbers(small: boolean) {
  return new Promise<Built>((done, fail) => {
    const w = new Worker(new URL("./build.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = ({ data }: MessageEvent<Built | { error: string }>) => {
      w.terminate();
      if ("error" in data) fail(new Error(data.error));
      else done(data);
    };
    w.onerror = (e) => {
      w.terminate();
      fail(new Error(e.message));
    };
    w.postMessage({ url: new URL(FILES[0], location.href).href, small });
  });
}
function geometry({ index, attributes }: Mesh) {
  const g = new THREE.BufferGeometry();
  if (index) g.setIndex(new THREE.BufferAttribute(index, 1));
  for (const [k, [a, n]] of Object.entries(attributes)) g.setAttribute(k, new THREE.BufferAttribute(a, n));
  return g;
}
/** Lets the page draw between two heavy steps. */
const breath = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Every plant as a picture, in squares, so that those behind the visitor are not drawn. */
function pictures(
  list: Float32Array,
  side: number,
  material: THREE.Material,
  small: boolean,
  woods: boolean,
) {
  const squares = new Map<string, number[]>();
  for (let i = 0; i < list.length; i += STRIDE) {
    const k = `${Math.floor(list[i] / side)},${Math.floor(list[i + 2] / side)}`;
    const rows = squares.get(k);
    if (rows) rows.push(i);
    else squares.set(k, [i]);
  }
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  return [...squares.values()].map((rows) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.getAttribute("position"));
    g.setAttribute("uv", quad.getAttribute("uv"));
    g.instanceCount = rows.length;
    const place = new Float32Array(rows.length * 4),
      cell = new Float32Array(rows.length * 4),
      range = new Float32Array(rows.length * 2),
      light = new Float32Array(rows.length * 3);
    const box = new THREE.Box3(),
      p = new THREE.Vector3();
    rows.forEach((i, n) => {
      const kind = list[i + 5];
      place.set(list.subarray(i, i + 4), n * 4);
      cell.set([(kind % 4) / 4, Math.floor(kind / 4) / 3, KINDS[kind].wide, KINDS[kind].tall], n * 4);
      range.set([woods ? 0 : reachOf(kind, small), kind === GRASS ? (small ? 45 : 80) : 1e5], n * 2);
      light.set(list.subarray(i + 6, i + 9), n * 3);
      box.expandByPoint(p.set(list[i], list[i + 1], list[i + 2]));
      box.expandByPoint(p.setY(p.y + list[i + 3] * 1.2));
    });
    g.setAttribute("place", new THREE.InstancedBufferAttribute(place, 4));
    g.setAttribute("cell", new THREE.InstancedBufferAttribute(cell, 4));
    g.setAttribute("range", new THREE.InstancedBufferAttribute(range, 2));
    g.setAttribute("light", new THREE.InstancedBufferAttribute(light, 3));
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    g.boundingSphere.radius += 3;
    const m = new THREE.Mesh(g, material);
    if (!woods) m.layers.set(NOT_MIRRORED);
    return m;
  });
}

/** Real models for the plants round the visitor. Everything else is a picture. */
function models(built: Built, t: Textures, small: boolean) {
  const { plants } = built;
  const rows: number[][] = KINDS.map(() => []);
  for (let i = 0; i < plants.length; i += STRIDE) rows[plants[i + 5]].push(i);
  const o = new THREE.Object3D();
  const leaves = leafMaterial(t, reachOf(BIRCH, small));
  const meshes = built.models.map((m, kind) => {
    const tree = kind >= BIRCH;
    const most = tree ? rows[kind].length : Math.min(rows[kind].length, kind === GRASS ? 9000 : 1500);
    const mesh = new THREE.InstancedMesh(
      geometry(m),
      tree ? leaves : plantMaterial(reachOf(kind, small)),
      Math.max(1, most),
    );
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = tree;
    mesh.layers.set(NOT_MIRRORED);
    return mesh;
  });
  const put = (kind: number, n: number, i: number) => {
    o.position.set(plants[i], plants[i + 1], plants[i + 2]);
    o.rotation.set(0, plants[i + 4], 0);
    o.scale.setScalar(plants[i + 3]);
    o.updateMatrix();
    meshes[kind].setMatrixAt(n, o.matrix);
  };
  const last = new THREE.Vector3(1e9, 0, 0),
    faced = new THREE.Vector2();
  return {
    meshes,
    /** All the trees at once, for the one time that the shadows are drawn. */
    allTrees() {
      last.x = 1e9;
      meshes.forEach((mesh, kind) => {
        if (kind < BIRCH) return void (mesh.count = 0);
        rows[kind].forEach((i, n) => put(kind, n, i));
        mesh.count = rows[kind].length;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
    follow(eye: THREE.Vector3, look: THREE.Vector3) {
      const l = Math.hypot(look.x, look.z) || 1,
        fx = look.x / l,
        fz = look.z / l;
      if (last.distanceToSquared(eye) < AGAIN * AGAIN && fx * faced.x + fz * faced.y > TURNED) return;
      last.copy(eye);
      faced.set(fx, fz);
      meshes.forEach((mesh, kind) => {
        const r = (reachOf(kind, small) + AGAIN) ** 2;
        const most = mesh.instanceMatrix.count;
        let n = 0;
        for (const i of rows[kind]) {
          const x = plants[i] - eye.x,
            z = plants[i + 2] - eye.z;
          const d = x * x + z * z;
          if (d > r || n === most) continue;
          if (d < 16 || x * fx + z * fz > SIDE * Math.sqrt(d)) put(kind, n++, i);
        }
        mesh.count = n;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

/** The files and the numbers, asked for when the wardrobe opens. */
let early: Promise<[Built, Textures]> | undefined;
const load = (small: boolean) => Promise.all([numbers(small), loadTextures()]);
/** Starts the work that needs no canvas. A phone only downloads: the flat still fills its memory. */
export function prepare(small: boolean) {
  if (small) {
    for (const f of FILES)
      void fetch(f)
        .then((r) => r.arrayBuffer())
        .catch(() => {});
    return;
  }
  if (early) return;
  early = load(false);
  // The way in tries again.
  early.catch(() => (early = undefined));
}

export type Fjord = Awaited<ReturnType<typeof makeFjord>>;
/** The whole place. `small` is for a phone. */
export async function makeFjord(gl: THREE.WebGLRenderer, small: boolean) {
  const loading = early ?? load(small);
  // Used once: the fjord throws its textures away at the end.
  early = undefined;
  const [built, t] = await loading;
  const land = terrain(built.grids);
  const { church, cabin: hut } = land;
  const root = new THREE.Group();
  for (const x of Object.values(t)) {
    gl.initTexture(x);
    await breath();
  }

  const dome = skyDome(t, small);
  const inside = new THREE.Scene();
  inside.add(dome);
  const pmrem = new THREE.PMREMGenerator(gl);
  const environment = pmrem.fromScene(inside, 0.02, 1, 7000);
  pmrem.dispose();
  await breath();

  const rock = groundMaterial(t);
  const water = sea(small);
  root.add(dome, water);
  for (const m of built.land) {
    const mesh = new THREE.Mesh(geometry(m), rock);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  await breath();

  const picture = pictureMaterial(t);
  root.add(...pictures(built.woods, 300, picture, small, true));
  await breath();
  root.add(...pictures(built.plants, 45, picture, small, false));
  await breath();
  const near = models(built, t, small);
  root.add(...near.meshes);
  await breath();

  const house = cabin(t, (blades) => {
    const m = new THREE.InstancedMesh(near.meshes[GRASS].geometry, plantMaterial(0), blades.length);
    blades.forEach((b, i) => m.setMatrixAt(i, b));
    m.receiveShadow = true;
    m.layers.set(NOT_MIRRORED);
    return m;
  });
  house.position.set(hut.x, hut.y, hut.z);
  house.rotation.y = -0.45;
  const tower = staveChurch(t);
  tower.position.set(church.x, church.y - 0.1, church.z);
  tower.rotation.y = 0.25;
  const jetty = { x: land.at(3.6, hut.z + 9), z: hut.z + 9 };
  const boards = pier(t);
  boards.position.set(jetty.x, 0, jetty.z);
  const rowing = boat(t);
  rowing.position.set(jetty.x + PIER.long - 3.1, 0, jetty.z - PIER.half - 0.95);
  rowing.rotation.y = 0.05;
  root.add(house, tower, boards, rowing);
  await breath();

  const falling = waterfall();
  for (const m of built.falls) root.add(new THREE.Mesh(geometry(m), falling));
  const r = rng(7);
  const cloud = puff(r);
  const mist = (x: number, y: number, z: number, w: number, h: number, opacity: number, color: string) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false, opacity, color }),
    );
    s.position.set(x, y, z);
    s.scale.set(w, h, 1);
    root.add(s);
  };
  built.feet.forEach(([x, , z], k) => {
    const close = k === built.feet.length - 1;
    for (let q = 0; q < (close ? 2 : 3); q++)
      if (close) mist(x + (q - 1) * 6, 3 + q * 3, z, 30, 22, 0.16, "#d8c6cc");
      else mist(x - 8 + q * 5, 7 + q * 14, z + (r() - 0.5) * 14, 70 - q * 8, 44, 0.26 - q * 0.05, "#cdbccb");
  });
  for (let i = 0; i < (small ? 10 : 22); i++) {
    const z = -250 - r() * 1300;
    mist(
      land.at(-60 - r() * 260, z),
      12 + r() * 34 + (r() < 0.3 ? 120 : 0),
      z,
      260 + r() * 260,
      34 + r() * 30,
      0.16 + r() * 0.16,
      r() < 0.5 ? "#f0b7a0" : "#c9bcd8",
    );
  }
  // Pollen in the low light.
  const motes = new Float32Array((small ? 250 : 700) * 3);
  for (let i = 0; i < motes.length; i += 3) {
    const z = 2 - r() * 70,
      x = land.path(z) + (r() - 0.5) * 40;
    motes.set([x, land.height(x, z) + 0.4 + r() * 3.5, z], i);
  }
  const pollen = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(motes, 3)),
    new THREE.PointsMaterial({
      size: 0.03,
      map: cloud,
      color: "#ffdfa5",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  pollen.layers.set(NOT_MIRRORED);
  root.add(pollen);

  const low = new THREE.DirectionalLight("#ffb27a", 4.4);
  low.target.position.set(land.path(-90), 8, -100);
  low.position.copy(sun).multiplyScalar(400).add(low.target.position);
  low.castShadow = true;
  Object.assign(low.shadow.camera, { left: -130, right: 130, top: 60, bottom: -60, near: 10, far: 900 });
  low.shadow.mapSize.set(small ? 2048 : 4096, small ? 1024 : 2048);
  low.shadow.bias = -0.0008;
  low.shadow.normalBias = 0.12;
  root.add(low, low.target, new THREE.HemisphereLight("#b9b4e8", "#4a5230", 0.55));
  // Drawn once, with every tree in it.
  gl.shadowMap.autoUpdate = false;
  near.allTrees();
  gl.shadowMap.needsUpdate = true;
  let shaded = false;
  const ahead = new THREE.Vector3();

  const onPier = (x: number, z: number, edge: number) =>
    Math.abs(z - jetty.z) < PIER.half - edge && x > jetty.x && x < jetty.x + PIER.long - edge;
  const canStand = (x: number, z: number) =>
    onPier(x, z, 0.15) ||
    (land.open(x, z) &&
      z < 9 &&
      Math.hypot(x - church.x, z - church.z) > 7.6 &&
      Math.hypot(x - hut.x, z - hut.z) > 4 &&
      !built.trunks.some(([a, b]) => Math.abs(x - a) < 0.42 && Math.abs(z - b) < 0.42));

  return {
    root,
    environment: environment.texture,
    /** Where the wardrobe stands. */
    door: { x: land.path(0), z: 0 },
    canStand,
    ground: (x: number, z: number) =>
      onPier(x, z, 0) ? Math.max(PIER.high, land.height(x, z)) : land.height(x, z),
    frame(camera: THREE.Camera, seconds: number) {
      const eye = camera.position;
      shared.uTime.value = seconds;
      shared.uEye.value.copy(eye);
      rowing.position.y = Math.sin(seconds * 0.9) * 0.018;
      rowing.rotation.x = Math.sin(seconds * 0.7) * 0.022;
      if (gl.shadowMap.needsUpdate && !shaded) return void (shaded = true);
      near.follow(eye, camera.getWorldDirection(ahead));
    },
    dispose() {
      root.traverse((n) => {
        const m = n as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material) for (const q of [m.material].flat()) q.dispose();
        if (n instanceof THREE.InstancedMesh) n.dispose();
      });
      water.dispose();
      low.dispose();
      cloud.dispose();
      environment.dispose();
      Object.values(t).forEach((x) => x.dispose());
    },
  };
}
