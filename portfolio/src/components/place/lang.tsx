"use client";

import { createContext, useContext } from "react";
import type { Lang } from "@/lib/i18n";

// drei <Html> renders into its own React root and drops context: re-provide it inside.
export const RoomLangContext = createContext<Lang>("en");

export function useRoomLang(): Lang {
  return useContext(RoomLangContext);
}
