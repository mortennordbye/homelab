"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

export const SHARPNESS = [2, 1.5, 1.25, 1];
/** Slower than this for a typical frame, in seconds, and the picture steps down. */
const TOO_SLOW = 1 / 48;
const SAMPLE = 90;

/** Lowers the resolution when the machine cannot keep up. It never raises it
 *  again: each change rebuilds the picture's buffers, and going back and forth
 *  would show as a stutter. */
export function Sharpness({ onSlow }: { onSlow: () => void }) {
  const times = useRef<number[]>([]);
  useFrame((_, delta) => {
    // A hidden tab or a blocking load, not a slow picture.
    if (delta > 0.25) return void (times.current = []);
    if (times.current.push(delta) < SAMPLE) return;
    const typical = times.current.sort((a, b) => a - b)[SAMPLE / 2];
    times.current = [];
    if (typical > TOO_SLOW) onSlow();
  });
  return null;
}
