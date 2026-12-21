"use client";

import { useEffect, useRef } from "react";
import { POST_APPEARANCE_EVENT, readPostAppearance, type PostAppearance } from "@/lib/post-appearance";

const GISCUS = "https://giscus.app";
const theme = (mode: PostAppearance) => (mode === "light" ? "light" : "transparent_dark");

/**
 * giscus: comments in GitHub Discussions on mortennordbye/homelab, one discussion
 * per pathname. The script is added on mount because React does not run a
 * <script> it renders, and giscus itself defers the iframe until it nears view.
 */
export function Comments() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const s = document.createElement("script");
    s.src = `${GISCUS}/client.js`;
    s.async = true;
    s.crossOrigin = "anonymous";
    const data: Record<string, string> = {
      repo: "mortennordbye/homelab",
      repoId: "R_kgDOOEXL5g",
      category: "Announcements",
      categoryId: "DIC_kwDOOEXL5s4C06qE",
      mapping: "pathname",
      strict: "1",
      reactionsEnabled: "1",
      emitMetadata: "0",
      inputPosition: "top",
      theme: theme(readPostAppearance()),
      lang: "en",
      loading: "lazy",
    };
    for (const [k, v] of Object.entries(data)) s.dataset[k] = v;
    el.appendChild(s);

    // The iframe is cross-origin, so a mode change reaches it only as a message.
    const onMode = (e: Event) => {
      const frame = el.querySelector<HTMLIFrameElement>("iframe.giscus-frame");
      frame?.contentWindow?.postMessage(
        { giscus: { setConfig: { theme: theme((e as CustomEvent<PostAppearance>).detail) } } },
        GISCUS,
      );
    };
    document.addEventListener(POST_APPEARANCE_EVENT, onMode);
    return () => {
      document.removeEventListener(POST_APPEARANCE_EVENT, onMode);
      el.replaceChildren();
    };
  }, []);

  return (
    <div ref={box} className="post-comments">
      <noscript>Comments need JavaScript. They live in GitHub Discussions on mortennordbye/homelab.</noscript>
    </div>
  );
}
