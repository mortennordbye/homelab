"use client";

import { useSyncExternalStore } from "react";
import { Search } from "@/components/icons";
import type { Lang } from "@/lib/i18n";
import { Kbd } from "@/components/primitives/Kbd";
import { cn } from "@/lib/cn";

const noSubscribe = () => () => {};

export function PaletteLauncher({
  className,
  compact = false,
  lang = "en",
}: {
  className?: string;
  compact?: boolean;
  lang?: Lang;
}) {
  const name = lang === "no" ? "Åpne kommandopaletten" : "Open command palette";
  // "Ctrl K" is the default because most visitors are not on a Mac; the mark
  // swaps after mount, where the platform is knowable without a hydration
  // mismatch. The palette itself already listens for both modifiers.
  const mac = useSyncExternalStore(
    noSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );

  const shortcut = mac ? "⌘ K" : "Ctrl K";

  const onClick = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("palette:open"));
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        aria-label={`${name} (${shortcut})`}
        onClick={onClick}
        className={cn(
          "focus-ring inline-flex items-center justify-center rounded-[2px] border border-line-2 p-2 text-fg-2 transition-colors hover:border-copper hover:text-copper",
          className,
        )}
      >
        <Search size={16} aria-hidden />
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-label={`${name} (${shortcut})`}
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex items-center text-fg-3 transition-colors hover:text-fg",
        className,
      )}
    >
      <Kbd>{shortcut}</Kbd>
    </button>
  );
}
