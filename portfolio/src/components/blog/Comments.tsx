"use client";

import { useEffect, useRef } from "react";
import type { Dict, Lang } from "@/lib/i18n";
import { POST_APPEARANCE_EVENT, readPostAppearance, type PostAppearance } from "@/lib/post-appearance";

const GISCUS = "https://giscus.app";
const NOSCRIPT: Dict<string> = {
  en: "Comments need JavaScript. They live in GitHub Discussions on mortennordbye/homelab.",
  no: "Kommentarene trenger JavaScript. De ligger i GitHub Discussions på mortennordbye/homelab.",
};
const theme = (mode: PostAppearance) => (mode === "light" ? "light" : "transparent_dark");

/**
 * giscus: comments in GitHub Discussions on mortennordbye/homelab, one discussion
 * per post. `term` is what giscus's "pathname" mapping gives the English page
 * (path without the leading slash), so the Norwegian page joins the same thread. The script is added on mount because React does not run a
 * <script> it renders, and giscus itself defers the iframe until it nears view.
 */
export function Comments({ term, lang = "en" }: { term: string; lang?: Lang }) {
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
      mapping: "specific",
      term,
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

    // The iframe is cross-origin, so a mode change reaches it only as a message, and
    // only once giscus has loaded in it. Its first message says it has; the theme is
    // sent again then, because the mode may have changed while the lazy iframe waited.
    let loaded = false;
    const send = () => {
      el.querySelector<HTMLIFrameElement>("iframe.giscus-frame")?.contentWindow?.postMessage(
        { giscus: { setConfig: { theme: theme(readPostAppearance()) } } },
        GISCUS,
      );
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== GISCUS || loaded) return;
      loaded = true;
      if (theme(readPostAppearance()) !== data.theme) send();
    };
    const onMode = () => {
      if (loaded) send();
    };
    window.addEventListener("message", onMessage);
    document.addEventListener(POST_APPEARANCE_EVENT, onMode);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener(POST_APPEARANCE_EVENT, onMode);
      el.replaceChildren();
    };
  }, [term]);

  return (
    <div ref={box} className="post-comments">
      <noscript>{NOSCRIPT[lang]}</noscript>
    </div>
  );
}
