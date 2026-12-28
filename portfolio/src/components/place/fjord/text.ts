import type { Dict } from "@/lib/i18n";

/** Site copy rule: no colons, semicolons or em dashes in either language. */
export const text: Dict<{ behind: string; stepIn: string; back: string; controls: string; credit: string }> =
  {
    en: {
      behind: "behind the coats",
      stepIn: "step in",
      back: "Back to the room",
      controls: "Click to look around. WASD to walk, Shift to run, space to jump, C to crouch.",
      credit: "Mountains from height data © Kartverket, CC BY 4.0",
    },
    no: {
      behind: "bak frakkene",
      stepIn: "gå inn",
      back: "Tilbake til rommet",
      controls: "Klikk for å se deg rundt. Gå med WASD, løp med Shift, hopp med mellomrom, huk deg med C.",
      credit: "Fjellene er laget av høydedata © Kartverket, CC BY 4.0",
    },
  };
