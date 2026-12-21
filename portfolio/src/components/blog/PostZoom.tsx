"use client";

import { useEffect, useRef, useState } from "react";

// Figures and the cover zoom; badges and inline marks do not.
const ZOOMABLE = ".post-figure:not(.post-figure--mark) img, .post-cover img";

/** Click a figure or the cover to see it full screen. Escape, a click or the button closes it. */
export function PostZoom() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [img, setImg] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element).closest?.(ZOOMABLE) as HTMLImageElement | null;
      if (!el || el.closest("a")) return;
      setImg({ src: el.currentSrc || el.src, alt: el.alt });
      dialog.current?.showModal();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <dialog ref={dialog} className="post-zoom" aria-label="Image, full screen" onClick={() => dialog.current?.close()}>
      <button type="button" className="post-zoom__close" aria-label="Close">
        Close
      </button>
      {img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img.src} alt={img.alt} />
      )}
    </dialog>
  );
}
