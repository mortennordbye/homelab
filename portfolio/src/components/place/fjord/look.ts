import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { SUN } from "./land";

/* What everything in the fjord is made of. All of it goes through `AIR`, so that near and far belong together. */

const PLACE = "/place/fjord/";
/** Everything to download, the heights first. */
export const FILES = [
  "land.bin",
  ...[
    "rock",
    "rock-n",
    "stone",
    "stone-n",
    "grass",
    "trail",
    "plank",
    "plank-n",
    "plants",
    "twigs",
    "sky",
  ].map((f) => `${f}.webp`),
].map((f) => PLACE + f);
export const sun = new THREE.Vector3(...SUN);
/** Shared by every material: the seconds, the sun, and where the visitor stands. */
export const shared = {
  uTime: { value: 0 },
  uSun: { value: sun },
  uEye: { value: new THREE.Vector3() },
};

export const NOISE = `
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.53;}return s;}`;
/** Distance: blue in the shade, gold towards the sun, and thicker near the water. */
const AIR = `vec3 air(vec3 c,vec3 at,vec3 cam,vec3 sun){vec3 v=at-cam;float d=length(v);
  float k=1.-exp(-d*.00013*(1.25-.75*smoothstep(0.,520.,at.y)));
  k=max(k,(1.-exp(-d*.0007))*.42*exp(-max(at.y,0.)*.03));
  return mix(c,mix(vec3(.20,.24,.42),vec3(1.05,.50,.24),pow(max(dot(v/d,sun),0.),3.)),clamp(k,0.,1.));}`;

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
/** Puts a material in the air. `more` changes the shader after that. */
export function airy<M extends THREE.Material>(m: M, key: string, more?: (s: Shader) => void) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vAt;uniform float uTime;uniform vec3 uEye;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 at=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        at=instanceMatrix*at;
        #endif
        vAt=(modelMatrix*at).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vAt;uniform float uTime;uniform vec3 uSun;${AIR}`,
      )
      .replace(
        "#include <tonemapping_fragment>",
        "gl_FragColor.rgb=air(gl_FragColor.rgb,vAt,cameraPosition,uSun);\n#include <tonemapping_fragment>",
      );
    more?.(s);
  };
  m.customProgramCacheKey = () => `fjord-${key}`;
  return m;
}

export type Textures = Record<
  "rock" | "rockN" | "stone" | "stoneN" | "grass" | "trail" | "plank" | "plankN" | "plants" | "twigs" | "sky",
  THREE.Texture
>;
export async function loadTextures(): Promise<Textures> {
  const loader = new THREE.TextureLoader();
  const one = async (file: string, colour: boolean, repeat = true) => {
    const t = await loader.loadAsync(`${PLACE}${file}.webp`);
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const [rock, rockN, stone, stoneN, grass, trail, plank, plankN, plants, twigs, sky] = await Promise.all([
    one("rock", true),
    one("rock-n", false),
    one("stone", true),
    one("stone-n", false),
    one("grass", true),
    one("trail", true),
    one("plank", true),
    one("plank-n", false),
    one("plants", true, false),
    one("twigs", true, false),
    one("sky", false),
  ]);
  sky.wrapT = THREE.ClampToEdgeWrapping;
  return { rock, rockN, stone, stoneN, grass, trail, plank, plankN, plants, twigs, sky };
}

/** The ground: gneiss, heather, meadow, shore and path from the `kind` of the vertex. */
export function groundMaterial(t: Textures) {
  return airy(new THREE.MeshStandardMaterial({ roughness: 0.96 }), "ground", (s) => {
    Object.assign(s.uniforms, {
      tRock: { value: t.rock },
      nRock: { value: t.rockN },
      tStone: { value: t.stone },
      nStone: { value: t.stoneN },
      tGrass: { value: t.grass },
      tTrail: { value: t.trail },
    });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 kind;attribute float shore;varying vec4 vKind;varying float vShore;varying vec3 vN;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvKind=kind;vShore=shore;vN=normal;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vKind;varying float vShore;varying vec3 vN;
        uniform sampler2D tRock,nRock,tStone,nStone,tGrass,tTrail;${NOISE}
        vec3 tri(sampler2D t,vec3 p,vec3 b,float k){return texture2D(t,p.zy*k).rgb*b.x+texture2D(t,p.xz*k).rgb*b.y+texture2D(t,p.xy*k).rgb*b.z;}
        float lum(vec3 c){return dot(c,vec3(.3,.6,.1));}`,
      )
      .replace(
        "#include <color_fragment>",
        `vec3 N0=normalize(vN),b=pow(abs(N0),vec3(4.));b/=b.x+b.y+b.z;
        float away=length(cameraPosition-vAt);
        float big=fbm(vAt.xz*.011),mid=fbm(vAt.xz*.06+vAt.y*.02),fine=fbm(vAt.xz*.9);
        vec3 r1=tri(tRock,vAt,b,.017),r2=tri(tRock,vAt+31.,b,.0041);
        vec3 rock=mix(vec3(lum(r1)),r1,.12)*mix(vec3(1.),vec3(lum(r2))*3.4,.6);
        if(away<90.){vec3 r3=tri(tStone,vAt,b,.16);rock=mix(rock,mix(vec3(lum(r3)),r3,.5)*.9,smoothstep(90.,15.,away)*.75);}
        rock*=vec3(.98,1.02,1.06)*(.65+fbm(vec2((vAt.x+vAt.z)*.09,vAt.y*.008)));
        vec3 g=mix(texture2D(tGrass,vAt.xz*.33).rgb,texture2D(tGrass,vAt.xz*.071).rgb,.45);
        vec3 meadow=vec3(.09,.165,.028)*(.35+2.3*lum(g))*mix(vec3(1.),vec3(1.5,1.2,.7),smoothstep(.35,.7,mid));
        vec3 heath=mix(vec3(.075,.115,.03),vec3(.16,.13,.05),mid)*(.5+lum(r1)*1.9);
        float up=N0.y+(lum(r1)-.28)*.7+(mid-.5)*.22;
        vec3 c=mix(rock,heath,smoothstep(.50,.66,up)*(1.-smoothstep(430.,640.,vAt.y+big*160.)*.8));
        c=mix(c,vec3(.022,.040,.014)*(.5+fine*1.1),smoothstep(.2,.7,vKind.w+(fine-.5)*.3)*.92);
        c=mix(c,meadow,vKind.x);
        vec3 pebbles=texture2D(tTrail,vAt.xz*.4).rgb;
        c=mix(c,mix(rock*.75,pebbles*.5,.5)*.8,smoothstep(5.5,1.2,vShore+fine*2.));
        c=mix(pebbles*vec3(.62,.56,.50),c,smoothstep(.45,1.,abs(vKind.y)+(fine-.5)*.7));
        diffuseColor.rgb=c;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `{vec3 q=(tri(nRock,vAt,b,.017)*2.-1.)*.9;
        if(away<120.)q+=(tri(nStone,vAt,b,.16)*2.-1.)*smoothstep(120.,20.,away)*.7;
        float k=1.-vKind.x*.8;
        normal=normalize((viewMatrix*vec4(normalize(N0+vec3(q.x,0.,q.y)*k*.75+vec3(0.,q.x*.35,0.)*k),0.)).xyz);}`,
      )
      .replace(
        "#include <lights_fragment_begin>",
        "#include <lights_fragment_begin>\nreflectedLight.directDiffuse*=vKind.z;reflectedLight.directSpecular*=vKind.z*.3;",
      );
  });
}

/* The sky is a photograph. It is turned so that its sun stands where ours does. */
const TURN = Math.atan2(SUN[2], SUN[0]) / (2 * Math.PI) + 0.5 - 0.668;
export function skyDome(t: Textures, small: boolean) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { ...shared, tSky: { value: t.sky } },
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    // The file holds the square root of the light, for the top 0.56 of the picture.
    fragmentShader: `varying vec3 d;uniform vec3 uSun;uniform sampler2D tSky;
      void main(){vec3 v=normalize(d);
        vec2 u=vec2(fract(atan(v.z,v.x)*.15915494+.5-(${TURN.toFixed(5)})),asin(clamp(v.y*.93+.012,-1.,1.))*.31830989+.5);
        vec3 c=textureGrad(tSky,vec2(u.x,clamp((u.y-.4404)/.5596,.004,.996)),vec2(.0006,0.),vec2(0.,.001)).rgb;c*=c;
        float s=max(dot(v,uSun),0.),low=exp(-max(v.y,0.)*5.);
        c=pow(c,vec3(1.35));c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.7);
        c*=mix(vec3(.78,.80,1.12),vec3(1.50,.80,.60),low*.85+s*s*.35);
        c+=vec3(1.,.36,.10)*pow(s,14.)*.55*(low*.8+.2);
        gl_FragColor=vec4(max(c,0.)*1.1+vec3(1.,.72,.38)*smoothstep(.99962,.99990,dot(v,uSun))*9.,1.);
        #include <tonemapping_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(5000, small ? 24 : 40, small ? 16 : 24), m);
}

export function sea(small: boolean) {
  const water = new Reflector(new THREE.PlaneGeometry(9000, 9000), {
    textureWidth: small ? 512 : 1280,
    textureHeight: small ? 512 : 720,
    clipBias: 0.01,
    multisample: 0,
    shader: {
      name: "FjordSea",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uTime: { value: 0 },
        uSun: { value: sun },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 u;varying vec3 at;
        void main(){u=textureMatrix*vec4(position,1.);at=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 uSun;uniform float uTime;varying vec4 u;varying vec3 at;${NOISE}${AIR}
        float swell(vec2 q,vec2 w){return fbm(q*vec2(.22,.5)+w*.6)*.75+fbm(q*1.3-w)*.25;}
        void main(){float d=length(cameraPosition-at);vec2 p=at.xz,w=vec2(uTime*.22,uTime*.13);
          float wind=smoothstep(.38,.62,fbm(p*vec2(.006,.011)+w*.02));
          float e=.09,a=swell(p,w);
          vec2 g=vec2(swell(p+vec2(e,0.),w)-a,swell(p+vec2(0.,e),w)-a)/e*mix(.35,1.,wind)/(1.+d*.006);
          vec3 n=normalize(vec3(-g.x*.22,1.,-g.y*.22)),v=normalize(cameraPosition-at);
          float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
          vec4 q=u;q.x+=n.x*q.w*.10;q.y+=abs(n.z)*q.w*.16;
          vec3 c=mix(vec3(.008,.055,.060),texture2DProj(tDiffuse,q).rgb,clamp(f*1.1+.10,0.,1.));
          c+=vec3(1.,.62,.32)*pow(max(dot(n,normalize(v+uSun)),0.),700.)*2.5*wind;
          gl_FragColor=vec4(air(c,at,cameraPosition,uSun),1.);
          #include <tonemapping_fragment>
        }`,
    },
  });
  water.rotation.x = -Math.PI / 2;
  const mirror = water.onBeforeRender;
  water.onBeforeRender = (...a) => {
    (water.material as THREE.ShaderMaterial).uniforms.uTime.value = shared.uTime.value;
    mirror.apply(water, a);
  };
  return water;
}

export function waterfall() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: shared,
    // Drawn a little towards the visitor, clear of the rock behind it.
    vertexShader: `attribute vec2 part;varying vec2 u,pt;varying vec3 at;
      void main(){u=uv;pt=part;at=position;vec3 q=position+normalize(cameraPosition-position)*min(14.,distance(cameraPosition,position)*.05);
      gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `varying vec2 u,pt;varying vec3 at;uniform float uTime;uniform vec3 uSun;${NOISE}${AIR}
      void main(){float x=u.x-(fbm(vec2(u.y*.03+pt.y*7.,pt.y))-.5)*.45;
        float th=fbm(vec2(x*5.+pt.y*9.,u.y*.018-uTime*.35)),fi=fbm(vec2(x*15.,u.y*.07-uTime*1.3)),lump=fbm(vec2(x*1.6+pt.y,u.y*.05-uTime*.9));
        float body=1.-smoothstep(.15,1.,abs(x)+(th-.5)*.9),s=th*.6+fi*.5;
        float a=min(.93,body*smoothstep(.34,.68,s+body*.18)*(.63+.69*lump)*smoothstep(0.,.04,pt.x));
        vec3 c=mix(vec3(.36,.38,.50),vec3(.88,.84,.90),smoothstep(.35,.85,s*body+lump*.25));
        gl_FragColor=vec4(air(c,at,cameraPosition,uSun),a);
        #include <tonemapping_fragment>
      }`,
  });
}

/** Cuts the edge of a picture to one pixel, whatever its size on the screen. */
const EDGE = `diffuseColor.a=clamp((diffuseColor.a-.35)/max(fwidth(diffuseColor.a),.001)+.5,0.,1.);if(diffuseColor.a<.5)discard;`;

/** Models up close: they are gone beyond `uReach`, where the picture takes over. */
const NEAR = (reach: number) =>
  `if(distance(instanceMatrix[3].xyz,uEye)>${reach.toFixed(1)})transformed*=0.;`;
export function plantMaterial(reach: number) {
  return airy(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
    `plant${reach}`,
    (s) => {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float glow;varying float vGlow;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>\nvGlow=glow;
          transformed.x+=sin(uTime*1.1+instanceMatrix[3].x*1.7+instanceMatrix[3].z)*.06*position.y*position.y;
          ${reach ? NEAR(reach) : ""}`,
        );
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGlow;")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vGlow;");
    },
  );
}
/** Leaves and needles. They let the sun through and never shine. */
export function leafMaterial(t: Textures, reach: number) {
  return airy(
    new THREE.MeshLambertMaterial({
      map: t.twigs,
      vertexColors: true,
      side: THREE.DoubleSide,
      alphaTest: 0.35,
    }),
    "leaf",
    (s) => {
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n${NEAR(reach)}`,
      );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <normal_fragment_begin>",
          "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
        )
        .replace("#include <alphatest_fragment>", EDGE)
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS>0
          reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*(.10+.30*pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.));
          #endif`,
        );
    },
  );
}
/** Pictures of the plants from `from` metres to `to`, turned to the visitor. */
export function pictureMaterial(t: Textures) {
  return airy(
    new THREE.MeshBasicMaterial({ map: t.plants, side: THREE.DoubleSide, alphaTest: 0.3 }),
    "picture",
    (s) => {
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec4 place;attribute vec4 cell;attribute vec2 range;attribute vec3 light;varying vec3 vLight;",
        )
        .replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\nvMapUv=cell.xy+(uv*.992+.004)*vec2(.25,.33333);vLight=light;",
        )
        .replace(
          "#include <project_vertex>",
          `vec2 f=normalize(cameraPosition.xz-place.xz);float far=distance(place.xyz,uEye);
          vec3 q=vec3(f.y*position.x*cell.z,position.y*cell.w,-f.x*position.x*cell.z)*place.w;
          if(far<range.x||far>range.y)q*=0.;
          vAt=place.xyz+q;vec4 mvPosition=viewMatrix*vec4(vAt,1.);gl_Position=projectionMatrix*mvPosition;`,
        )
        .replace(/vec4 at=vec4\(transformed,1\.\);[\s\S]*?vAt=\(modelMatrix\*at\)\.xyz;/, "");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vLight;")
        .replace("#include <color_fragment>", "diffuseColor.rgb*=vLight;")
        .replace("#include <alphatest_fragment>", EDGE.replaceAll(".35", ".34"));
    },
  );
}

/** One soft cloud, for mist and spray. */
export function puff(random: () => number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 70; i++) {
    const a = random() * 6.28,
      q = random() ** 0.7 * 70,
      s = 20 + random() * 38;
    const x = 128 + Math.cos(a) * q,
      y = 128 + Math.sin(a) * q * 0.6;
    const f = g.createRadialGradient(x, y, 0, x, y, s);
    f.addColorStop(0, "rgba(255,255,255,.10)");
    f.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = f;
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}
