"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Kbd } from "@/components/primitives/Kbd";
import { LoadingJoke, RoomBackdrop } from "./RoomLoading";
import { useRoomLang } from "./lang";
import { localePath, type Dict } from "@/lib/i18n";

const CONTROLS: Dict<{ keys: string[]; action: string }[]> = {
  en: [
    { keys: ["W", "A", "S", "D"], action: "walk" },
    { keys: ["↑", "←", "↓", "→"], action: "the arrow keys walk too" },
    { keys: ["mouse"], action: "look around" },
    { keys: ["shift"], action: "run" },
    { keys: ["C"], action: "crouch" },
    { keys: ["space"], action: "jump" },
    { keys: ["E"], action: "open what the dot is on, or sit down" },
    { keys: ["L"], action: "change the lights" },
    { keys: ["esc"], action: "close, or free the cursor" },
  ],
  no: [
    { keys: ["W", "A", "S", "D"], action: "gå" },
    { keys: ["↑", "←", "↓", "→"], action: "piltastene fungerer også" },
    { keys: ["mus"], action: "se deg rundt" },
    { keys: ["shift"], action: "løpe" },
    { keys: ["C"], action: "huke deg" },
    { keys: ["mellomrom"], action: "hoppe" },
    { keys: ["E"], action: "åpne det prikken peker på, eller sette deg" },
    { keys: ["L"], action: "endre lyset" },
    { keys: ["esc"], action: "lukke, eller slippe markøren" },
  ],
};

const text: Dict<{
  dialog: string;
  eyebrow: string;
  heading: string;
  intro: string;
  controls: string;
  lookFor: string;
  pins: string;
  eggs: string;
  enter: string;
  site: string;
  loading: string;
}> = {
  en: {
    dialog: "About my place",
    eyebrow: "nordbye.it · my place",
    heading: "A walkable version of this portfolio.",
    intro:
      "Everything on the site also lives somewhere in here, from the case studies and certificates to the CV and the homelab behind it all. Walk around and open whatever catches your eye.",
    controls: "controls",
    lookFor: "what to look for",
    pins: "Everything with portfolio content in it, from case studies and certificates to the CV and the homelab, has a brass pin floating over it. Walk up and press E.",
    eggs: "The rest is not just set dressing either. Look around and you might find a few easter eggs.",
    enter: "click or press any key to enter",
    site: "go to the site instead",
    loading: "loading my place",
  },
  no: {
    dialog: "Om denne siden",
    eyebrow: "nordbye.it · hjemme hos meg",
    heading: "Nettsiden som et hjem du kan gå rundt i.",
    intro:
      "Alt på nettsiden finnes også et sted her inne, fra prosjektene og sertifikatene til CV-en og homelaben bak det hele. Gå rundt og åpne det du blir nysgjerrig på.",
    controls: "kontroller",
    lookFor: "se etter dette",
    pins: "Alt som har innhold fra nettsiden, fra prosjekter og sertifikater til CV-en og homelaben, har en messingnål som svever over seg. Gå bort til den og trykk E.",
    eggs: "Resten er heller ikke bare kulisser. Ser du deg rundt, finner du kanskje noen påskeegg.",
    enter: "klikk eller trykk på en tast for å gå inn",
    site: "gå til nettsiden i stedet",
    loading: "laster inn",
  },
};

/** Keys that must not enter the room: modifiers on their own, focus movement,
 *  and Escape, which everywhere else in the room means back. */
const IGNORED = new Set(["Shift", "Control", "Alt", "Meta", "Tab", "Escape", "CapsLock"]);

/**
 * A loading screen with a rotating joke until the room is ready, then what the
 * room is and how to move in it. Any key or click enters once it is ready. Same backdrop as RoomLoading, so
 * the handover from the dynamic-import fallback is not a visible cut.
 */
export function RoomIntro({
  progress,
  ready,
  entered,
  onEnter,
}: {
  progress: number;
  ready: boolean;
  entered: boolean;
  /** `byPointer` is true for a click, which is what may take the pointer lock. */
  onEnter: () => void;
}) {
  /* Unmounted after the fade for the reason RoomLoading is: a full-viewport
     image at opacity 0 is still a compositing layer over the canvas. */
  const lang = useRoomLang();
  const t = text[lang];
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!entered) return;
    const t = setTimeout(() => setGone(true), 760);
    return () => clearTimeout(t);
  }, [entered]);

  useEffect(() => {
    if (!ready || entered) return;
    const onKey = (e: KeyboardEvent) => {
      if (IGNORED.has(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLAnchorElement) return;
      // Capture on window runs ahead of every other key handler in the room,
      // so the key that enters does not also walk, press E or toggle the HUD.
      e.stopImmediatePropagation();
      e.preventDefault();
      onEnter();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [ready, entered, onEnter]);

  if (gone) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.dialog}
      className={`fixed inset-0 z-[120] overflow-y-auto overflow-x-hidden bg-bg transition-opacity duration-700 ${
        entered ? "pointer-events-none" : ready ? "cursor-pointer" : ""
      }`}
      style={{ opacity: entered ? 0 : 1 }}
      onClick={(e) => {
        if (!ready || entered || (e.target as Element).closest("a")) return;
        onEnter();
      }}
    >
      {/* Fixed and clipped: the poster's drift scales it past the viewport, and
          inside this scroll container that overflow becomes a scrollbar. */}
      <div className="fixed inset-0 overflow-hidden">
        <RoomBackdrop />
      </div>

      <div className="relative flex min-h-full items-center justify-center px-6 py-12">
        <div className="relative w-full max-w-[44rem]">
          {/* Falloff behind the copy rather than a panel: the poster stays the
              ground, it just goes darker where there is text to read. */}
          <span
            aria-hidden
            className="pointer-events-none absolute -inset-16"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(4,7,10,0.85) 0%, rgba(4,7,10,0.62) 52%, rgba(4,7,10,0) 80%)",
            }}
          />

          {ready ? (
            <div className="relative">
              <p className="eyebrow mb-5 text-[0.65rem] text-snow/35">{t.eyebrow}</p>
              <h1 className="font-mono text-xl leading-snug text-fg">
                {t.heading}
              </h1>
              <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-snow/70">
                {t.intro}
              </p>

              <span
                aria-hidden
                className="mt-7 block h-px w-full"
                style={{ background: "linear-gradient(to right, rgba(185,143,78,0.7), rgba(127,90,47,0))" }}
              />

              <div className="mt-7 grid gap-8 sm:grid-cols-[auto_1fr] sm:gap-12">
                <section>
                  <p className="eyebrow mb-3 text-[0.6rem] text-snow/35">{t.controls}</p>
                  <ul className="space-y-2.5">
                    {CONTROLS[lang].map((c) => (
                      <li key={c.action} className="flex items-center gap-3">
                        <span className="flex gap-1">
                          {c.keys.map((k) => (
                            <Kbd key={k}>{k}</Kbd>
                          ))}
                        </span>
                        <span className="font-mono text-[11px] text-fg-3">{c.action}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <p className="eyebrow mb-3 text-[0.6rem] text-snow/35">{t.lookFor}</p>
                  <div className="flex gap-4">
                    {/* The in-room Marker drawn flat: brass ball over a cone, tip down. */}
                    <svg aria-hidden viewBox="0 0 20 34" className="mt-0.5 h-9 w-5 shrink-0">
                      <circle cx="10" cy="8" r="7" fill="#b98f4e" />
                      <path d="M4 13 L16 13 L10 33 Z" fill="#a8742e" />
                    </svg>
                    <div className="space-y-3 text-[13px] leading-5 text-snow/60">
                      <p>
                        {t.pins}
                      </p>
                      <p>
                        {t.eggs}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
                <button type="button" className="focus-ring font-mono text-xs text-fg">
                  {t.enter}
                </button>
                <Link
                  href={localePath(lang, "/")}
                  className="focus-ring font-mono text-xs text-fg-3 underline-offset-4 transition-colors hover:text-fg hover:underline"
                >
                  {t.site}
                </Link>
              </div>
            </div>
          ) : (
            <div className="relative flex flex-col items-center">
              <p className="eyebrow mb-6 text-center text-[0.65rem] text-fg-3">{t.eyebrow}</p>
              <div className="h-[3px] w-[260px] overflow-hidden rounded-full bg-fg/10">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                  style={{ width: `${Math.max(4, Math.round(progress))}%` }}
                />
              </div>
              <p className="mt-4 text-center font-mono text-[11px] tabular-nums text-fg-3">
                {t.loading} · {Math.round(progress)}%
              </p>
              <LoadingJoke />
              <Link
                href={localePath(lang, "/")}
                className="focus-ring mt-10 font-mono text-xs text-fg-3 underline-offset-4 transition-colors hover:text-fg hover:underline"
              >
                {t.site}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
