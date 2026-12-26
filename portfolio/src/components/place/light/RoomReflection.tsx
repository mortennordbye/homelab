"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { at } from "../flat";

/** Same size as StudyEnvironment's: another size recompiles every material. */
const SIZE = 128;
/** The map also adds diffuse light, which light.bin already holds. */
const STRENGTH = 0.45;

/** What metal, glass and glaze mirror: the flat itself, photographed from the
 *  middle of the living room, once, and again when a lamp is switched. */
export function RoomReflection({ lamps }: { lamps: string }) {
  const gl = useThree((s) => s.gl);
  const due = useRef(0);
  const [camera, pmrem] = useMemo(() => {
    const target = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType });
    const cube = new THREE.CubeCamera(0.1, 20, target);
    cube.position.set(...at(2.0, 1.45, 3.1));
    return [cube, new THREE.PMREMGenerator(gl)] as const;
  }, [gl]);

  useEffect(() => {
    // Two frames on, so the lamp's own shade has changed too.
    due.current = 2;
  }, [lamps]);

  const map = useRef<THREE.WebGLRenderTarget | null>(null);
  // After the world matrices (0.5) and before anything is hidden for the view (0.6).
  useFrame(({ gl, scene }) => {
    const use = (m: THREE.WebGLRenderTarget) => {
      scene.environment = m.texture;
      scene.environmentIntensity = STRENGTH;
    };
    // StudyEnvironment puts its own map back whenever it renders.
    if (map.current && scene.environment !== map.current.texture) use(map.current);
    if (due.current === 0 || --due.current > 0) return;
    const autoClear = gl.autoClear;
    gl.autoClear = true;
    camera.update(gl, scene);
    const next = pmrem.fromCubemap(camera.renderTarget.texture);
    gl.autoClear = autoClear;
    use(next);
    map.current?.dispose();
    map.current = next;
  }, 0.55);

  useEffect(
    () => () => {
      map.current?.dispose();
      camera.renderTarget.dispose();
      pmrem.dispose();
    },
    [camera, pmrem],
  );
  return null;
}
