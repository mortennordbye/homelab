"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { at } from "../flat";
import { useRig } from "./Rig";

/** Same size as StudyEnvironment's: another size recompiles every material. */
const SIZE = 128;
/** The map also adds diffuse light, which light.bin already holds. */
const STRENGTH = 0.45;

/** What metal, glass and glaze mirror: the flat itself, photographed from the
 *  middle of the living room, once, and again when a lamp is switched. */
export function RoomReflection({ lamps }: { lamps: string }) {
  const gl = useThree((s) => s.gl);
  const rig = useRig();
  const wait = useRef(0.05);
  const [camera, pmrem] = useMemo(() => {
    const target = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType });
    const cube = new THREE.CubeCamera(0.1, 20, target);
    cube.position.set(...at(2.0, 1.45, 3.1));
    return [cube, new THREE.PMREMGenerator(gl)] as const;
  }, [gl]);

  const started = useRef(false);
  useEffect(() => {
    if (!started.current) return void (started.current = true);
    // After the fade.
    wait.current = 0.9;
  }, [lamps]);

  const map = useRef<THREE.WebGLRenderTarget | null>(null);
  const taken = useRef(1);
  // After the world matrices (0.5) and before anything is hidden for the view (0.6).
  useFrame(({ gl, scene }, delta) => {
    // StudyEnvironment puts its own map back whenever it renders.
    if (map.current) scene.environment = map.current.texture;
    // Until the next picture is taken, the old one dims with the lamps.
    scene.environmentIntensity = scene.userData.baking ? 0 : STRENGTH * Math.min(rig.brightness() / taken.current, 2);
    if (wait.current === 0) return;
    wait.current = Math.max(0, wait.current - delta);
    if (wait.current > 0) return;
    const autoClear = gl.autoClear;
    gl.autoClear = true;
    camera.update(gl, scene);
    // Into the same target: a new texture makes every lit material look up its program again.
    const next = pmrem.fromCubemap(
      camera.renderTarget.texture,
      // Typed as a cube target, which it neither makes nor needs.
      map.current as THREE.WebGLCubeRenderTarget | null,
    );
    gl.autoClear = autoClear;
    scene.environment = next.texture;
    scene.environmentIntensity = STRENGTH;
    taken.current = rig.brightness();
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
