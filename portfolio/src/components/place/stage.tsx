"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/** What the two scenes outside the flat share: the server and the forest. */

export const SHADE = { textShadow: "0 0 8px rgba(0,0,0,0.95)" };
export const BUTTON =
  "focus-ring absolute top-6 z-20 font-mono text-xs text-fg-2 transition-colors hover:text-fg";
export const TAP = "rounded-full border border-snow/25 bg-black/55 px-4 py-3";

/** Compiles the scene in the background, then says when it has drawn. */
export function Ready({ onCompiled, onDrawn }: { onCompiled: () => void; onDrawn: () => void }) {
  const get = useThree((s) => s.get);
  const frames = useRef(0);
  useEffect(() => {
    let mounted = true;
    const { gl, scene, camera } = get();
    const target = new THREE.WebGLRenderTarget(1, 1);
    const before = gl.getRenderTarget();
    gl.setRenderTarget(target);
    const work = gl.compileAsync(scene, camera);
    gl.setRenderTarget(before);
    void work.finally(() => {
      target.dispose();
      if (mounted) onCompiled();
    });
    return () => {
      mounted = false;
    };
  }, [get, onCompiled]);
  useFrame(() => {
    if (++frames.current === 4) onDrawn();
  });
  return null;
}

/** Nothing in here that casts a shadow moves once the lamps have come on. */
export function StillShadows() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { shadowMap } = get().gl;
    shadowMap.autoUpdate = false;
    const id = setInterval(() => (shadowMap.needsUpdate = true), 250);
    const stop = setTimeout(() => clearInterval(id), 3000);
    return () => {
      clearInterval(id);
      clearTimeout(stop);
    };
  }, [get]);
  return null;
}

export function OnContextLost({ run }: { run: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener("webglcontextlost", run);
    return () => el.removeEventListener("webglcontextlost", run);
  }, [gl, run]);
  return null;
}
