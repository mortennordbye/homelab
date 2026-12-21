"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const noSubscribe = () => () => {};

/**
 * How far through the post body the reader is, as a line along the bottom edge
 * of the site header. Portalled into the header, which is `fixed` and so is the
 * containing block for the absolute bar.
 */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const header = useSyncExternalStore(
    noSubscribe,
    () => document.querySelector<HTMLElement>("body > header"),
    () => null,
  );
  const [ratio, setRatio] = useState(0);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = target.getBoundingClientRect();
      const scrollable = r.height - window.innerHeight;
      const done = scrollable > 0 ? -r.top / scrollable : r.top < 0 ? 1 : 0;
      setRatio(Math.min(1, Math.max(0, done)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [targetId]);

  if (!header) return null;
  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none absolute right-0 -bottom-px left-0 h-[2px] origin-left bg-copper"
      style={{ transform: `scaleX(${ratio})` }}
    />,
    header,
  );
}
