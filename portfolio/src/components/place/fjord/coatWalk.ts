import * as THREE from "three";
import { coat } from "./coats";
import { lerp, rng, ss } from "./land";
import { NOISE } from "./look";
import { meadowPlants } from "./plants";

/* The way from the wardrobe to the fjord, and the loading screen of it. The coats
   get larger and brighter, flowers grow on them, and the floor turns to grass. */

const LONG = 26;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const bend = (z: number) => Math.sin(-z * 0.16) * 1.5 * ss(-z, 3, 14);
const grow = (t: number) => 1 + 1.5 * ss(t, 0.18, 0.95);
const wide = (t: number) => lerp(0.6, 0.95, t) * lerp(1, 1.3, ss(t, 0.4, 1));
const OLD = ["#4a3226", "#33453d", "#8a6844", "#2f3a4d", "#6e3232", "#57544f", "#9a8767", "#262a2a"];
const NEW = ["#d81e6a", "#1c4fc4", "#e8541a", "#6a2fc0", "#0f8a6a", "#e8a71a", "#c4161f"];

export type CoatWalk = ReturnType<typeof coatWalk>;
export function coatWalk() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d0908");
  scene.fog = new THREE.FogExp2("#3a1c16", 0.018);
  scene.add(new THREE.HemisphereLight("#ffd9b0", "#3a2418", 0.4));
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 80);
  const uTime = { value: 0 };
  const o = new THREE.Object3D();

  const wool = new THREE.MeshStandardMaterial({ roughness: 0.93, side: THREE.DoubleSide });
  wool.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float trim;varying vec3 vL;varying float vT,vS,vTrim;uniform float uTime;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvL=position;vTrim=trim;vT=clamp(-instanceMatrix[3].z/${LONG.toFixed(1)},0.,1.);vS=fract(instanceMatrix[3].z*37.7);
        transformed.x+=sin(uTime*1.3+instanceMatrix[3].z*2.)*.02*position.y;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vL;varying float vT,vS,vTrim;${NOISE}
        vec4 sewn(vec2 p,float size,float k,float seed){vec2 q=p*size,c=floor(q),f=fract(q)-.5;
          float n=5.+floor(h2(c+seed+3.)*4.),a=atan(f.y,f.x)+h2(c+7.)*6.,r=length(f),e=.2+.17*abs(cos(a*n*.5));
          float m=smoothstep(e,e-.03,r),h=h2(c+seed+5.);
          vec3 col=h<.25?vec3(1.,.82,.25):h<.5?vec3(1.,.30,.55):h<.75?vec3(1.,.95,.88):vec3(.35,.75,1.);
          col=mix(col*(.65+.6*r/e),vec3(1.,.75,.2),smoothstep(.09,.07,r));
          float vine=smoothstep(.05,.02,abs(f.x+sin(q.y*3.)*.12))*(1.-m)*.8;
          return vec4(mix(col,vec3(.35,.65,.25),vine),max(m,vine)*step(1.-k,h2(c+seed)));}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float k=smoothstep(.22,.6,vT)*step(vTrim,.4);
        diffuseColor.rgb*=.82+.36*n2(vL.xy*vec2(160.,260.));
        vec4 e=sewn(vec2(vL.x+vS,vL.y),15.,k*.5,floor(vS*30.)),e2=sewn(vec2(vL.x+vS+.31,vL.y+.13),27.,k*.42,floor(vS*50.));
        float thread=.82+.25*step(.5,fract((vL.x+vL.y)*420.));
        diffuseColor.rgb=mix(mix(diffuseColor.rgb,e2.rgb*thread,e2.a*step(.01,k)),e.rgb*thread,e.a*step(.01,k));
        if(vTrim>.7)diffuseColor.rgb=mix(vec3(.10,.07,.05),vec3(.75,.52,.20),smoothstep(.2,.5,vT));
        else if(vTrim>.2)diffuseColor.rgb*=.72;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance+=diffuseColor.rgb*k*(.10+.22*max(e.a,e2.a));",
      );
  };
  const r = rng(6);
  type Hung = { m: THREE.Matrix4; c: THREE.Color };
  const hung: Hung[][] = [[], [], []];
  let n = 0;
  for (const side of [-1, 1])
    for (const tier of [0, 1])
      for (let z = 0.2; z > -LONG;) {
        const t = Math.max(0, -z / LONG),
          g = grow(t);
        if (tier && t < 0.12) {
          z -= 0.3;
          continue;
        }
        const c = new THREE.Color(OLD[Math.floor(r() * 8)]).lerp(
          new THREE.Color(NEW[Math.floor(r() * 7)]),
          ss(t + (r() - 0.5) * 0.16, 0.14, 0.4),
        );
        o.position.set(
          bend(z) + side * (wide(t) + tier * 0.12 * g + r() * 0.05),
          (2 + tier * 1.28 * (0.7 + t * 0.6)) * g * lerp(1, 0.96, r()),
          z,
        );
        o.rotation.set(0, side * -0.32 * ss(t, 0.1, 0.4) + (r() - 0.5) * 0.35, side * tier * 0.06);
        const s = g * (0.96 + r() * 0.12);
        o.scale.set(s, g * (0.92 + r() * 0.24), s);
        o.updateMatrix();
        hung[n++ % 3].push({ m: o.matrix.clone(), c });
        z -= (0.1 + r() * 0.05) * g * (1 + 0.5 * ss(t, 0.2, 0.5));
      }
  const many = (g: THREE.BufferGeometry, m: THREE.Material, list: Hung[]) => {
    const mesh = new THREE.InstancedMesh(g, m, list.length);
    list.forEach((q, i) => {
      mesh.setMatrixAt(i, q.m);
      mesh.setColorAt(i, q.c);
    });
    scene.add(mesh);
  };
  hung.forEach((list, i) => many(coat(i * 11 + 11), wool, list));

  const brass = new THREE.MeshStandardMaterial({ color: "#c89a58", metalness: 0.6, roughness: 0.35 });
  for (const side of [-1, 1])
    for (const tier of [0, 1]) {
      const pts = Array.from({ length: 30 }, (_, i) => {
        const z = 0.3 - (i / 29) * LONG,
          t = Math.max(0, -z / LONG),
          g = grow(t);
        return V(
          bend(z) + side * (wide(t) + tier * 0.12 * g),
          (2 + tier * 1.28 * (0.7 + t * 0.6)) * g + 0.02,
          z,
        );
      }).slice(tier ? 4 : 0);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.014, 8), brass));
    }

  const floor = new THREE.PlaneGeometry(14, LONG + 6, 56, 100)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -LONG / 2 - 1);
  const p = floor.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend(p.getZ(i)));
  const boards = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  boards.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vL;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vL;${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `float t=clamp(-vL.z/${LONG.toFixed(1)},0.,1.),k=smoothstep(.26,.5,t+(fbm(vL.xz*2.)-.5)*.4),b=floor(vL.x*7.);
        vec3 oak=mix(vec3(.20,.10,.045),vec3(.42,.24,.11),fbm(vec2(vL.x*42.,vL.z*1.6+b*9.)))*(.75+.35*h2(vec2(b,3.)))*smoothstep(.0,.05,fract(vL.x*7.));
        diffuseColor.rgb=mix(oak,mix(vec3(.08,.17,.04),vec3(.26,.34,.08),fbm(vL.xz*9.)),k);`,
      );
  };
  scene.add(new THREE.Mesh(floor, boards));

  const green = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  green.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glow;varying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=glow;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vGlow;");
  };
  const white = new THREE.Color(1, 1, 1);
  const grown: Hung[][] = Array.from({ length: 8 }, () => []);
  const plant = (kind: number, x: number, z: number, s: number) => {
    o.position.set(x, 0, z);
    o.rotation.set(0, r() * 6, 0);
    o.scale.setScalar(s);
    o.updateMatrix();
    grown[kind].push({ m: o.matrix.clone(), c: white });
  };
  for (let i = 0; i < 520; i++) {
    const t = 0.3 + r() ** 0.8 * 0.72,
      z = -t * LONG;
    const x = bend(z) + (r() < 0.5 ? -1 : 1) * (0.42 + r() * 0.75) * lerp(0.9, 1.35, t);
    plant(Math.floor(r() * 7), x, z, 0.45 + r() * 0.75 * t);
  }
  for (let i = 0; i < 1500; i++) {
    const t = 0.27 + r() * 0.75,
      z = -t * LONG,
      a = (r() - 0.5) * 2;
    plant(7, bend(z) + Math.sign(a) * (0.25 + Math.abs(a)) * 1.2, z, 0.35 + r() * 0.6 * t);
  }
  meadowPlants().forEach((g, i) => many(g, green, grown[i]));

  // The evening at the end of it.
  const end = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 20),
    new THREE.ShaderMaterial({
      depthWrite: false,
      vertexShader: `varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 u;void main(){float d=length((u-vec2(0.,-.22))*vec2(1.5,1.));
        vec3 c=mix(vec3(1.,.88,.62),mix(vec3(1.,.56,.30),mix(vec3(.88,.36,.46),vec3(.22,.13,.30),smoothstep(.5,1.,d)),smoothstep(.15,.6,d)),smoothstep(.02,.25,d));
        c=mix(c,vec3(.012,.008,.007),max(smoothstep(.45,.95,abs(u.x)),smoothstep(.25,.85,u.y)));gl_FragColor=vec4(c*1.05,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }),
  );
  end.position.set(bend(-LONG), 3.4, -LONG - 3.5);
  scene.add(end);
  for (const [c, power, reach, y, z] of [
    ["#ffc58a", 6, 6, 2.3, 0.7],
    ["#ffb070", 7, 7, 2.4, -5],
    ["#ffa880", 11, 9, 3.1, -11],
    ["#ffb080", 11, 11, 3.6, -17],
    ["#ffb46a", 34, 20, 3.2, -LONG + 1],
  ] as const) {
    const l = new THREE.PointLight(c, power, reach, 1.6);
    l.position.set(z > 0 ? 0 : bend(z), y, z);
    scene.add(l);
  }

  return {
    scene,
    camera,
    /** `t` from 0 in the wardrobe to 1 at the light. */
    frame(t: number, seconds: number, aspect: number) {
      const z = 0.7 - t * (LONG - 1);
      uTime.value = seconds;
      camera.aspect = aspect;
      camera.position.set(bend(z), 1.62 + Math.sin(t * 40) * 0.02 + t * 0.4, z);
      camera.lookAt(bend(z - 4), 1.7 + t * 0.9, z - 4);
      camera.updateProjectionMatrix();
    },
    dispose() {
      scene.traverse((q) => {
        const m = q as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material) for (const x of [m.material].flat()) x.dispose();
        if (q instanceof THREE.InstancedMesh) q.dispose();
      });
    },
  };
}
