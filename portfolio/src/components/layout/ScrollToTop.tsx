"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/lib/reduced-motion";
import { cn } from "@/lib/cn";
import type { Dict, Lang } from "@/lib/i18n";

const text: Dict<{ aria: string; label: string }> = {
  en: { aria: "Scroll to top", label: "TOP" },
  no: { aria: "Til toppen", label: "TOPP" },
};

const SHOW_AFTER_PX = 600;
// A finger never holds the page quite still; less than this is not a direction.
const DIRECTION_SLOP_PX = 8;

export function ScrollToTop({ lang = "en" }: { lang?: Lang }) {
  const [visible, setVisible] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    let frame = 0;
    let lastY = window.scrollY;
    let up = false;
    // On a phone the button covers content, so it waits until the reader turns back up.
    const phone = window.matchMedia("(max-width: 767px)");
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        if (Math.abs(y - lastY) > DIRECTION_SLOP_PX) {
          up = y < lastY;
          lastY = y;
        }
        setVisible(y > SHOW_AFTER_PX && (up || !phone.matches));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    // Always mounted and faded with CSS; hidden from focus and the
    // accessibility tree while it is out of view.
    <button
      type="button"
      aria-label={text[lang].aria}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: reduce ? "auto" : "smooth",
        })
      }
      className={cn(
        "focus-ring fixed bottom-20 right-5 z-40 min-w-11 rounded-[2px] border border-fg bg-bg p-2.5 font-mono text-[11px] leading-none tracking-[0.12em] text-fg transition-[color,border-color,opacity,transform] duration-[250ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-copper hover:text-copper md:bottom-24 md:right-6 md:px-3.5 md:py-2 md:leading-normal",
        visible ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0",
      )}
    >
      <span className="max-md:text-base">↑</span>
      <span className="max-md:hidden"> {text[lang].label}</span>
    </button>
  );
}
