"use client";

import { useEffect, useRef, useState } from "react";
import { Kbd } from "@/components/primitives/Kbd";
import { cn } from "@/lib/cn";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "./lang";
import {
  SCENES,
  SCENE_IDS,
  dimRoom,
  roomOn,
  setScene,
  switchRoom,
  type LightRoom,
  type Lights,
  type MoodRoom,
} from "./light/scenes";

const text: Dict<{
  lights: string;
  close: string;
  off: string;
  on: string;
  scenes: (room: string) => string;
  brightness: (room: string) => string;
  hint: string;
  rooms: Record<LightRoom, string>;
}> = {
  en: {
    lights: "Lights",
    close: "close",
    off: "Off",
    on: "On",
    scenes: (room) => `${room} scenes`,
    brightness: (room) => `${room} brightness`,
    hint: "Change the light in every room",
    rooms: { living: "Living room", kitchen: "Kitchen", bedroom: "Bedroom", bath: "Bathroom" },
  },
  no: {
    lights: "Lys",
    close: "lukk",
    off: "Av",
    on: "På",
    scenes: (room) => `Stemning i ${room.toLowerCase()}`,
    brightness: (room) => `Lysstyrke i ${room.toLowerCase()}`,
    hint: "Endre lyset i alle rommene",
    rooms: { living: "Stua", kitchen: "Kjøkkenet", bedroom: "Soverommet", bath: "Badet" },
  },
};

const ROOMS: LightRoom[] = ["living", "kitchen", "bedroom", "bath"];
const KITCHEN_DOT = "#ffcf94";
const FACE = { fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" };

/** Always in the corner, on a plate of its own: the walls behind it are light.
 *  It says what it does until it has been opened once. */
export function LightsButton({
  open,
  fresh,
  touch,
  onClick,
}: {
  open: boolean;
  fresh: boolean;
  touch: boolean;
  onClick: () => void;
}) {
  const t = text[useRoomLang()];
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      style={FACE}
      className={cn(
        "focus-ring absolute right-20 top-4 z-40 flex items-center gap-2.5 rounded-full border bg-black/75 py-2 pl-3 pr-3 text-[13px] text-snow transition-colors hover:border-[#ffb25e]",
        fresh ? "room-lights-fresh border-[#ffb25e]/70" : "border-snow/20",
      )}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="#ffb25e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 17.5h6M10 20.5h4M8.6 14.6A6 6 0 1 1 15.4 14.6c-.7.6-1 1.3-1 2.1h-4.8c0-.8-.3-1.5-1-2.1Z" />
      </svg>
      <span className={cn(fresh && "max-sm:hidden")}>{fresh ? t.hint : t.lights}</span>
      {fresh && <span className="sm:hidden">{t.lights}</span>}
      {!touch && <Kbd className="border-snow/40 text-snow">L</Kbd>}
    </button>
  );
}

function Switch({ on, label, dot, onClick }: { on: boolean; label: string; dot: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className="focus-ring relative h-[27px] w-[46px] shrink-0 rounded-full transition-colors duration-200"
      style={{ background: on ? dot : "rgba(255,255,255,0.2)" }}
    >
      <span
        className="absolute left-[3px] top-[3px] h-[21px] w-[21px] rounded-full bg-white transition-transform duration-200"
        style={{ transform: on ? "translateX(19px)" : "none" }}
      />
    </button>
  );
}

/** The flat's lights, room by room, as they are controlled at home. */
export function LightPanel({
  lights,
  onChange,
  onClose,
  touch,
}: {
  lights: Lights;
  onChange: React.Dispatch<React.SetStateAction<Lights>>;
  onClose: () => void;
  touch: boolean;
}) {
  const lang = useRoomLang();
  const t = text[lang];
  const [room, setRoom] = useState<MoodRoom>("living");
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);

  return (
    <>
      {/* A click beside the panel closes it, and carries the pointer lock. */}
      <div aria-hidden className="absolute inset-0 z-30" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-label={t.lights}
        tabIndex={-1}
        style={FACE}
        className="absolute right-6 top-[68px] z-40 max-h-[calc(100dvh-92px)] w-[min(400px,calc(100vw-32px))] overflow-y-auto rounded-[26px] border border-white/10 bg-[rgba(18,16,13,0.88)] p-5 text-white shadow-[0_20px_60px_rgba(0,0,0,0.45)] outline-none max-sm:right-4"
      >
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="text-[20px] font-semibold">{t.lights}</h2>
          <button type="button" onClick={onClose} className="focus-ring flex items-center gap-2 rounded-full px-2 py-1 text-[13px] text-white/70 hover:text-white">
            {!touch && <Kbd className="border-white/30 text-white/80">L</Kbd>}
            {t.close}
          </button>
        </div>

        <ul className="space-y-2">
          {ROOMS.map((r) => {
            const on = roomOn(lights, r);
            const mood = r === "kitchen" ? null : lights.mood[r];
            const dot = mood ? SCENES[mood.scene].dot : KITCHEN_DOT;
            const pct = mood ? Math.round(mood.level * 100) : 100;
            const chosen = r === room;
            return (
              <li
                key={r}
                className={cn("rounded-[18px] border px-4 py-3 transition-colors", chosen ? "border-white/35" : "border-transparent")}
                style={{ background: on ? `linear-gradient(100deg, ${dot}5c, rgba(255,255,255,0.07) 85%)` : "rgba(255,255,255,0.07)" }}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={!mood}
                    aria-pressed={mood ? chosen : undefined}
                    onClick={() => r !== "kitchen" && setRoom(r)}
                    className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
                  >
                    <span
                      aria-hidden
                      className="h-9 w-9 shrink-0 rounded-full"
                      style={on ? { background: dot, boxShadow: `0 0 18px ${dot}` } : { background: "rgba(255,255,255,0.12)" }}
                    />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold leading-5">{t.rooms[r]}</span>
                      <span className="block text-[13px] leading-5 text-white/75">
                        {!on ? t.off : mood ? `${SCENES[mood.scene].name[lang]} · ${pct}%` : t.on}
                      </span>
                    </span>
                  </button>
                  <Switch on={on} label={t.rooms[r]} dot={dot} onClick={() => onChange((l) => switchRoom(l, r, !on))} />
                </div>
                {r !== "kitchen" && (
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={on ? pct : 1}
                    aria-label={t.brightness(t.rooms[r])}
                    onPointerDown={() => setRoom(r)}
                    onChange={(e) => {
                      const level = Number(e.target.value) / 100;
                      onChange((l) => dimRoom(l, r, level));
                    }}
                    className="room-dimmer mt-2.5 block w-full"
                    style={{ "--at": `${on ? pct : 0}%` } as React.CSSProperties}
                  />
                )}
              </li>
            );
          })}
        </ul>

        <h3 className="mb-2.5 mt-5 text-[14px] font-semibold">{t.scenes(t.rooms[room])}</h3>
        <div className="grid grid-cols-5 gap-x-1 gap-y-3">
          {SCENE_IDS.map((id) => {
            const active = roomOn(lights, room) && lights.mood[room].scene === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange((l) => setScene(l, room, id))}
                className="focus-ring group rounded-lg py-1 text-center text-[11.5px] leading-[14px] text-white/85 hover:text-white"
              >
                <span
                  aria-hidden
                  className="mx-auto mb-1.5 block h-10 w-10 rounded-full transition-transform group-hover:scale-105"
                  style={{ background: SCENES[id].dot, boxShadow: active ? "0 0 0 3px rgb(26,23,19), 0 0 0 5px #fff" : "none" }}
                />
                {SCENES[id].name[lang]}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
