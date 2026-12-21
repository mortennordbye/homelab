"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { POST_APPEARANCE_EVENT, readPostAppearance, type PostAppearance } from "@/lib/post-appearance";

/** Applies the stored reading mode after a client-side navigation, before paint. */
export function PostAppearanceSync() {
  useLayoutEffect(() => {
    document.querySelector<HTMLElement>(".post-page")?.setAttribute("data-appearance", readPostAppearance());
  }, []);
  return null;
}

const subscribe = (onChange: () => void) => {
  document.addEventListener(POST_APPEARANCE_EVENT, onChange);
  return () => document.removeEventListener(POST_APPEARANCE_EVENT, onChange);
};

/** The stored reading mode; "dark" on the server and until hydration. */
export function usePostAppearance(): PostAppearance {
  return useSyncExternalStore(subscribe, readPostAppearance, () => "dark");
}
