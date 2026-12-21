"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Dict, Lang } from "@/lib/i18n";

type Labels = { idle: string; done: string; aria: string };
const LABELS: Dict<{ code: Labels; link: Labels; failed: string }> = {
  en: {
    code: { idle: "Copy", done: "Copied", aria: "Copy code to clipboard" },
    link: { idle: "Copy link", done: "Link copied", aria: "Copy the link to this post" },
    failed: "Failed",
  },
  no: {
    code: { idle: "Kopier", done: "Kopiert", aria: "Kopier koden" },
    link: { idle: "Kopier lenke", done: "Lenken er kopiert", aria: "Kopier lenken til dette innlegget" },
    failed: "Feilet",
  },
};

const noSubscribe = () => () => {};

/**
 * `code` copies the text of the code block the button sits in; `link` copies the
 * page URL without its hash. Hidden until mounted: without the clipboard API the
 * button would do nothing, and the code is still selectable.
 */
export function CopyButton({
  what,
  className = "post-copy",
  lang = "en",
}: {
  what: "code" | "link";
  className?: string;
  lang?: Lang;
}) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<number>(0);
  const canCopy = useSyncExternalStore(noSubscribe, () => !!navigator.clipboard, () => false);
  const l = LABELS[lang][what];

  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!canCopy) return null;

  const copy = (e: React.MouseEvent<HTMLButtonElement>) => {
    const text =
      what === "code"
        ? (e.currentTarget.closest(".post-code")?.querySelector("pre")?.innerText ?? "")
        : `${location.origin}${location.pathname}`;
    navigator.clipboard.writeText(text).then(
      () => setState("done"),
      () => setState("failed"),
    );
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };

  return (
    <button type="button" className={className} data-state={state} aria-label={l.aria} onClick={copy}>
      {state === "done" ? l.done : state === "failed" ? LABELS[lang].failed : l.idle}
    </button>
  );
}
