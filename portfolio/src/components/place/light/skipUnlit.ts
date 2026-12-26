import * as THREE from "three";

/* three.js works out every point light in full for every pixel, also a lamp that
   is off, out of reach or behind the surface, where the answer is always zero.
   Clearcoat has a normal of its own, so it is only spared the first two. */
const LOOP = /(getPointLightInfo\( pointLight, geometryPosition, directLight \);)([\s\S]*?RE_Direct\([^;]*;)/;
const chunk = THREE.ShaderChunk.lights_fragment_begin;
if (!chunk.includes("SKIP_UNLIT")) {
  if (!LOOP.test(chunk)) throw new Error("lights_fragment_begin has changed in three.js: update skipUnlit.ts");
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(
    LOOP,
    `$1
    // SKIP_UNLIT
    #ifdef USE_CLEARCOAT
    if ( directLight.visible ) {
    #else
    if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0 ) {
    #endif
    $2
    }`,
  );
}
