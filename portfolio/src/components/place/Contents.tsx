"use client";

import { Interactive, useSay } from "./interaction";
import { useRoomLang } from "./lang";
import type { Dict } from "@/lib/i18n";

const STUFF: Dict<{ label: string; verb: string; telling: string }> = {
  en: {
    label: "my stuff",
    verb: "take",
    telling: "why are you trying to steal my stuff? this is not my portfolio",
  },
  no: {
    label: "tingene mine",
    verb: "ta",
    telling: "hvorfor prøver du å stjele tingene mine? dette er ikke porteføljen min",
  },
};

/** Household stuff, as opposed to portfolio content: pickable, and E gets told off. */
export function MyStuff({ children }: { children: React.ReactNode }) {
  const say = useSay();
  const t = STUFF[useRoomLang()];
  return (
    <Interactive label={t.label} verb={t.verb} onActivate={() => say(t.telling)}>
      {children}
    </Interactive>
  );
}
