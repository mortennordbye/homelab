"use client";

import { useRef, useState, type ReactNode } from "react";

/** The bordered control of every fold on the CV: a label and an arrow that
 *  turns when the fold it sits in is open. */
export function FoldFace({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-3 rounded-[2px] border border-[rgba(58,46,29,0.55)] bg-[rgba(58,46,29,0.05)] px-5 py-3.5 font-mono text-[0.68rem] tracking-[0.16em] text-[color:var(--paper-ink)] uppercase transition-colors duration-200 hover:border-[rgba(58,46,29,0.9)] hover:bg-[rgba(58,46,29,0.11)] sm:gap-3.5 sm:px-7 sm:text-[0.72rem] sm:tracking-[0.18em] sm:whitespace-nowrap">
      {children}
      {/* The nod lives on the wrapper so it does not fight the flip: the
          arrow's rotation and its bob would otherwise be the same property on
          the same element. */}
      <span aria-hidden className="fold-arrow">
        <svg
          width="17"
          height="17"
          viewBox="0 0 16 16"
          fill="none"
          className="transition-transform duration-300 group-open:-rotate-180 group-data-open/fold:-rotate-180"
        >
          <circle cx="8" cy="8" r="7.2" stroke="currentColor" strokeOpacity="0.5" />
          <path
            d="M4.9 6.7 8 9.8l3.1-3.1"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}

/**
 * A fold that exists below sm only. Not a <details>: CSS cannot hold one open
 * on desktop in every browser, and there the full text must always show. The
 * caller marks what a closed fold hides with `group-not-data-open/fold:hidden`.
 */
export function PhoneFold({ more, less, children }: { more: string; less: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    setOpen(!open);
    // Closing removes screens of text above the button; keep the reader at it.
    if (open) requestAnimationFrame(() => button.current?.scrollIntoView({ block: "center", behavior: "instant" }));
  };
  return (
    <div className="group/fold" data-open={open || undefined}>
      {children}
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="focus-ring mx-auto mt-7 block max-w-full cursor-pointer sm:hidden"
      >
        <FoldFace>{open ? less : more}</FoldFace>
      </button>
    </div>
  );
}
