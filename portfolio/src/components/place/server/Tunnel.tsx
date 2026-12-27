"use client";

import { useEffect, useState } from "react";

/** Light rays as a wheel of thin wedges. */
const rays = (seed: number) => {
  let v = seed;
  const rnd = () => (v = (v * 16807) % 2147483647) / 2147483647;
  const stops: string[] = [];
  let a = 0;
  while (a < 352) {
    const gap = 2 + rnd() * 11;
    const w = 0.25 + rnd() * 0.9;
    const c = rnd() > 0.5 ? "#ffd9a0" : "#ff9a3c";
    stops.push(`transparent ${a}deg ${a + gap}deg`, `${c} ${a + gap + 0.05}deg ${a + gap + w}deg`);
    a += gap + w;
  }
  return `conic-gradient(from ${seed * 40}deg, ${stops.join(",")}, transparent ${a}deg)`;
};
const LAYERS = [3, 7, 11, 17, 23, 31].map(rays);
const FADE = 420;

/** The way between the flat and the server. CSS transforms only: it must keep
 *  moving while the other scene is built on the main thread. With reduced motion
 *  the rays are hidden in globals.css and this is a plain fade. */
export function Tunnel({ on, back, dark }: { on: boolean; back: boolean; /** No light in it. */ dark: boolean }) {
  // The layers cost the compositor time for as long as they exist, seen or not.
  const [there, setThere] = useState(on);
  if (on && !there) setThere(true);
  useEffect(() => {
    if (on || !there) return;
    const id = setTimeout(() => setThere(false), FADE + 60);
    return () => clearTimeout(id);
  }, [on, there]);
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[300] overflow-hidden bg-[#050302] transition-opacity"
      style={{ opacity: on ? 1 : 0, transitionDuration: on ? "120ms" : `${FADE}ms` }}
    >
      {there && !dark && (
        <>
          {LAYERS.map((l, i) => (
            <div
              key={i}
              className="server-ray"
              style={{
                background: l,
                animationDelay: `${-i * 0.158}s`,
                animationDirection: back ? "reverse" : undefined,
              }}
            />
          ))}
          <div
            className="absolute left-1/2 top-1/2 size-[30vmax] -translate-x-1/2 -translate-y-1/2"
            style={{
              background:
                "radial-gradient(circle, rgba(255,214,150,.75), rgba(255,140,50,.18) 38%, transparent 68%)",
            }}
          />
        </>
      )}
    </div>
  );
}
