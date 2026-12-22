import { useEffect, useState, type RefObject } from "react";
import { warmOnIdle } from "@/lib/warm";

export type SceneMode = "loading" | "skip" | "static" | "webgl";

/**
 * Decides when a below-the-fold WebGL object may load. three.js is ~600 KB, so
 * it needs all of: a wide viewport, full motion, the section near the
 * viewport, and a real input. The input keeps headless runs from ever pulling
 * the scene in.
 *
 * `warm` fetches the chunk and the pictures while the visitor is still above
 * the section. Pass a module-level function: a new identity restarts the wait.
 */
export function useSceneGate(
  hostRef: RefObject<HTMLElement | null>,
  warm: () => void,
): { mode: SceneMode; near: boolean } {
  const [mode, setMode] = useState<SceneMode>("loading");
  const [near, setNear] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- matchMedia is client-only; reading it during render would break hydration
    if (window.matchMedia("(max-width: 1023px)").matches) return setMode("skip");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setMode("skip");
    setMode("static");
  }, []);

  // Runs in "skip" too: callers hang their own fetches off `near`. A screenful
  // and a half of lead, so the scene build and the shader compile happen before
  // the section is on screen.
  useEffect(() => {
    const el = hostRef.current;
    if (!el || mode === "loading" || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), {
      rootMargin: "1200px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hostRef, mode, near]);

  // Listen from the start rather than waiting for `near`: otherwise the upgrade
  // is lost when the pointer is still by the time the section scrolls into view.
  useEffect(() => {
    if (mode !== "static" || touched) return;
    const wake = () => setTouched(true);
    const events = ["pointermove", "pointerdown", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, wake));
  }, [mode, touched]);

  useEffect(() => {
    if (mode !== "static" || !touched || near) return;
    return warmOnIdle(warm);
  }, [mode, touched, near, warm]);

  if (mode === "static" && near && touched) setMode("webgl");

  return { mode, near };
}
