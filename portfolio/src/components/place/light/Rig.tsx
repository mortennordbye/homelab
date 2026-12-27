"use client";

import { useFrame, type ThreeElements } from "@react-three/fiber";
import { createContext, use, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CHANNELS, rigOf, type Channel, type Lights, type Rig } from "./scenes";

/** Seconds to go most of the way to a new setting. */
const FADE = 0.16;

/** The light as it is this frame, on its way to a target. */
class RigState {
  now: Rig;
  /** Goes up with every change, for whoever keeps a sum of it. */
  moved = 1;
  constructor(start: Rig) {
    this.now = structuredClone(start);
  }
  /** Of the living room, never zero. */
  brightness() {
    const { lantern, living, fill } = this.now;
    return 0.05 + lantern[0] + lantern[1] + living[0] + living[1] + fill[0];
  }
  step(target: Rig, delta: number) {
    const k = 1 - Math.exp(-delta / FADE);
    let moved = false;
    for (const c of CHANNELS)
      for (let i = 0; i < 3; i++) {
        const gap = target[c][i] - this.now[c][i];
        if (gap === 0) continue;
        this.now[c][i] = Math.abs(gap) < 0.002 ? target[c][i] : this.now[c][i] + gap * k;
        moved = true;
      }
    if (moved) this.moved++;
  }
}

const RigContext = createContext<RigState | null>(null);
export const useRig = () => use(RigContext)!;

/** Everything that glows reads the rig in its own frame callback, so a fade
 *  renders no React. */
export function LightRig({ lights, screens, children }: { lights: Lights; screens: number; children: React.ReactNode }) {
  const target = useMemo(() => rigOf(lights, screens), [lights, screens]);
  const [rig] = useState(() => new RigState(target));
  useFrame((_, delta) => rig.step(target, delta), -1);
  return <RigContext value={rig}>{children}</RigContext>;
}

const base = new THREE.Color();

/** A point light on a channel. `bake` keeps what it is at full, which is what
 *  the bounced light is computed from. */
export function Lamp({
  channel,
  intensity,
  color,
  ...props
}: Omit<ThreeElements["pointLight"], "ref" | "intensity" | "color"> & { channel: Channel; intensity: number; color: string }) {
  const ref = useRef<THREE.PointLight>(null);
  const rig = useRig();
  const full = useMemo(() => ({ bakeLayer: channel, bake: { intensity, color } }), [channel, intensity, color]);
  useFrame(({ scene }) => {
    const l = ref.current;
    if (!l || scene.userData.baking) return;
    const [r, g, b] = rig.now[channel];
    const k = Math.max(r, g, b);
    l.intensity = intensity * k;
    base.set(color);
    if (k > 0) l.color.setRGB((base.r * r) / k, (base.g * g) / k, (base.b * b) / k);
  });
  return <pointLight ref={ref} intensity={0} color={color} userData={full} {...props} />;
}

/** The lit part of a fitting. A shade stays strong in the eye when its lamp is
 *  dimmed, so it falls slower than the light. */
export function GlowMaterial({
  channel,
  strength,
  paper = false,
  ...props
}: Omit<ThreeElements["meshStandardMaterial"], "ref"> & {
  channel: Channel;
  strength: number;
  /** A shade deepens the colour of the lamp behind it. A number says how much. */
  paper?: boolean | number;
}) {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  const rig = useRig();
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const [r, g, b] = rig.now[channel];
    const k = Math.max(r, g, b);
    m.emissiveIntensity = strength * Math.min(k, 1.2) ** 0.7;
    if (k === 0) return;
    const p = !paper ? 1.6 : r !== k ? 2 : paper === true ? 5 : paper;
    m.emissive.setRGB((r / k) ** p, (g / k) ** p, (b / k) ** p);
  });
  return <meshStandardMaterial ref={ref} emissiveIntensity={0} {...props} />;
}

/** Tells the paper that is drawn as DOM how the living room is lit. */
export function PaperLight() {
  const rig = useRig();
  const seen = useRef(0);
  useFrame(({ gl, events }) => {
    if (seen.current === rig.moved) return;
    seen.current = rig.moved;
    const { lantern, living, kitchen, fill } = rig.now;
    // The room's own shoulder, by eye: as bright as the white fronts beside it.
    const lit = [0, 1, 2].map((i) => {
      const e = 0.35 * (lantern[i] + kitchen[i]) + 1.2 * living[i] + 0.25 * fill[i];
      return Math.round(255 * Math.max(0.22, (1 - Math.exp(-2.2 * e)) ** 1.3));
    });
    // Where drei puts the DOM of an `Html`.
    const layer = (events.connected ?? gl.domElement.parentNode) as HTMLElement;
    layer.style.setProperty("--lamp", `rgb(${lit})`);
  });
  return null;
}

/** Light from everywhere, kept low: it flattens the shapes that lamps draw. */
export function FillLight() {
  const ambient = useRef<THREE.AmbientLight>(null);
  const sky = useRef<THREE.HemisphereLight>(null);
  const rig = useRig();
  useFrame(() => {
    const [r, g, b] = rig.now.fill;
    ambient.current?.color.set("#f3ebe0").multiply(base.setRGB(r, g, b));
    sky.current?.color.set("#e6e8e4").multiply(base);
    sky.current?.groundColor.set("#a39b90").multiply(base);
  });
  return (
    <>
      <ambientLight ref={ambient} intensity={0.1} />
      <hemisphereLight ref={sky} intensity={0.26} />
    </>
  );
}
