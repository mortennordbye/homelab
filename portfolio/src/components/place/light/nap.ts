import * as THREE from "three";

/* The nap of cloth: loose fibres catch light at a flat angle, so folds and
   edges glow a little. `cloth()` sets CLOTH. In the shared shader and not in a
   MeshPhysicalMaterial with sheen, which StaticMerge would draw piece by piece.
   Patches a shader chunk, as skipUnlit.ts does: check both after each three.js update. */
const START = "#if defined( RE_IndirectDiffuse )";
const chunk = THREE.ShaderChunk.lights_fragment_end;
if (!chunk.includes("CLOTH")) {
  if (!chunk.includes(START)) throw new Error("lights_fragment_end has changed in three.js: update nap.ts");
  THREE.ShaderChunk.lights_fragment_end = chunk.replace(
    START,
    `#ifdef CLOTH
      float nap = pow3( 1.0 - saturate( dot( normal, geometryViewDir ) ) );
      reflectedLight.directDiffuse *= 1.0 + nap * 1.4;
      irradiance *= 1.0 + nap * 2.2;
    #endif
    ${START}`,
  );
}
