"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

/**
 * The frame of the desk computer: menu bar, dock, windows, icons and wallpaper,
 * in the style of a Mac. Everything is drawn here. Apple's own logo, icons and
 * wallpapers are not ours to publish.
 *
 * No backdrop-filter: the desktop is a DOM layer inside the 3D scene, and a blur
 * there is redrawn on every frame the camera moves.
 */

export type ScreenId = "wide" | "tall";
/** The two screens in their own pixels. Only the wide one has the dock. */
export const SCREENS: Record<ScreenId, { w: number; h: number; dock: number }> = {
  wide: { w: 1280, h: 752, dock: 90 },
  tall: { w: 620, h: 1056, dock: 0 },
};
export const MENU = 28;
/** Above any window: window z counts up by one per focus. */
const SHELL_Z = 1_000_000;

export const UI = {
  view: "#1e1e20",
  bar: "#2c2c2f",
  box: "#2b2b2e",
  line: "#3a3a3e",
  fg: "#ffffff",
  dim: "#9d9da3",
  accent: "#4aa3ff",
  on: "#32c759",
  pick: "rgba(255,255,255,0.12)",
};

export type AppId = "files" | "web" | "room" | "mines" | "snake" | "editor" | "terminal";
export type Win = { id: AppId; screen: ScreenId; x: number; y: number; z: number; hidden?: boolean; large?: boolean };

/** `fixed` windows hold a board of one size, so their green button is off. */
export const APPS: Record<AppId, { w: number; h: number; fixed?: boolean }> = {
  files: { w: 700, h: 440 },
  web: { w: 900, h: 560 },
  room: { w: 400, h: 350 },
  editor: { w: 600, h: 460 },
  mines: { w: 340, h: 420, fixed: true },
  snake: { w: 560, h: 440, fixed: true },
  // Holds 60 characters of the shell on one row. Its help is columns, which a wrap breaks.
  terminal: { w: 576, h: 470 },
};
/** Narrower where the screen is, and its own width again on the way back. */
export const widthOn = (id: AppId, screen: ScreenId) => Math.min(APPS[id].w, SCREENS[screen].w - 24);
export const DOCK: AppId[] = ["files", "web", "room", "editor", "mines", "snake", "terminal"];

/* ---------------------------------------------------------------- icons -- */

const TILE: Record<AppId, [string, string]> = {
  files: ["#7cc4ff", "#2f7fe0"],
  web: ["#f7fafc", "#cfdbe6"],
  room: ["#8d939b", "#4a4f57"],
  editor: ["#ffffff", "#e3e5e8"],
  mines: ["#5b626d", "#23272e"],
  snake: ["#4fd08a", "#12804a"],
  terminal: ["#2a2e38", "#14171d"],
};

const GLYPH: Record<AppId, React.ReactNode> = {
  files: (
    <>
      <path d="M22 34q0-5 5-5h15l6 6h25q5 0 5 5v29q0 5-5 5H27q-5 0-5-5z" fill="#dff0ff" />
      <path d="M22 45h56v24q0 5-5 5H27q-5 0-5-5z" fill="#fff" />
    </>
  ),
  web: (
    <>
      <circle cx="50" cy="50" r="36" fill="#2b8ef0" />
      {Array.from({ length: 36 }, (_, i) => (
        <path key={i} d={i % 3 ? "M50 17V21" : "M50 16V23"} stroke="#cfe5fa" strokeWidth="1.3" transform={`rotate(${i * 10} 50 50)`} />
      ))}
      <path d="M71 29 55 55 45 45z" fill="#ff4b3e" />
      <path d="M29 71 45 45 55 55z" fill="#fff" />
    </>
  ),
  room: (
    <>
      <path d="M28 36h44M28 50h44M28 64h44" stroke="#f3f4f6" strokeWidth="5" strokeLinecap="round" />
      <g fill="#fff" stroke="#5a6068" strokeWidth="2">
        <circle cx="60" cy="36" r="7" />
        <circle cx="38" cy="50" r="7" />
        <circle cx="64" cy="64" r="7" />
      </g>
    </>
  ),
  editor: (
    <>
      <path d="M22 26h56M22 36h56M22 46h40M22 56h50M22 66h34" stroke="#b9bec6" strokeWidth="3" />
      <path d="M80 34 52 72l-9 5 2-10 28-38q5 0 7 5z" fill="#f3b43c" stroke="#c98519" strokeWidth="1.5" />
      <path d="M43 77l2-10 7 5z" fill="#3b3b3b" />
    </>
  ),
  mines: (
    <>
      <path d="M48 28v54M21 55h54M29 36l38 38M67 36 29 74" stroke="#0f1114" strokeWidth="6" strokeLinecap="round" />
      <circle cx="48" cy="55" r="20" fill="#0f1114" />
      <circle cx="41" cy="48" r="5.5" fill="#fff" fillOpacity="0.85" />
      <path d="M67 36l7-9" stroke="#e8a13a" strokeWidth="4" />
      <circle cx="75" cy="25" r="5" fill="#ff7a2e" />
    </>
  ),
  snake: (
    <>
      <path d="M26 68h26q9 0 9-9t-9-9H42q-9 0-9-9t9-9h26" fill="none" stroke="#eafff2" strokeWidth="10" strokeLinecap="round" />
      <circle cx="69" cy="30" r="1.9" fill="#0d5a33" />
      <circle cx="74" cy="66" r="6" fill="#ff5a4d" />
    </>
  ),
  terminal: (
    <g fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 34l15 13-15 13" stroke="#7ee787" />
      <path d="M47 64h24" stroke="#fff" />
    </g>
  ),
};

function AppIcon({ id }: { id: AppId }) {
  return (
    <svg viewBox="0 0 100 100" width={60} height={60}>
      <defs>
        <linearGradient id={`desk-tile-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={TILE[id][0]} />
          <stop offset="1" stopColor={TILE[id][1]} />
        </linearGradient>
      </defs>
      <rect x="6" y="9" width="88" height="88" rx="21" fill="#000" fillOpacity="0.22" />
      <rect x="6" y="6" width="88" height="88" rx="21" fill={`url(#desk-tile-${id})`} />
      <rect x="6.7" y="6.7" width="86.6" height="86.6" rx="20.4" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="1.2" />
      {GLYPH[id]}
    </svg>
  );
}

/** What stands in a Files window. */
export function FileIcon({ kind }: { kind: "folder" | "page" | "seal" }) {
  if (kind === "folder")
    return (
      <svg viewBox="0 0 100 80" width={74}>
        <path d="M6 14q0-6 6-6h24l8 9h44q6 0 6 6v43q0 6-6 6H12q-6 0-6-6z" fill="#4c9fe6" />
        <path d="M6 27h88v39q0 6-6 6H12q-6 0-6-6z" fill="#7cc0f7" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 80" width={74}>
      <path d="M26 4h34l16 16v56H26z" fill="#f4f4f6" />
      <path d="M60 4v16h16z" fill="#c9ccd2" />
      {kind === "page" ? (
        <path d="M34 30h34M34 39h34M34 48h34M34 57h22" stroke="#b4b8c0" strokeWidth="3" />
      ) : (
        <>
          <path d="M46 52l-4 18 9-5 9 5-4-18z" fill="#c98519" />
          <circle cx="51" cy="43" r="13" fill="#f0b43f" />
          <circle cx="51" cy="43" r="8" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

/** A fjord at dusk. */
export function Wallpaper() {
  const g = (id: string, stops: [number, string][]) => (
    <linearGradient id={`desk-${id}`} x1="0" y1="0" x2="0" y2="1">
      {stops.map(([at, c]) => (
        <stop key={at} offset={at} stopColor={c} />
      ))}
    </linearGradient>
  );
  return (
    <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 1280 752" preserveAspectRatio="xMidYMax slice">
      <defs>
        {g("sky", [[0, "#1f2f4d"], [0.35, "#7d5f7c"], [0.6, "#ee9b62"], [0.78, "#ffd08e"]])}
        {g("far", [[0, "#a7646a"], [1, "#d98a62"]])}
        {g("mid", [[0, "#5f4460"], [1, "#9c5f5e"]])}
        {g("near", [[0, "#2f2f4b"], [1, "#54405a"]])}
        {g("water", [[0, "#f0a56c"], [1, "#2b3350"]])}
      </defs>
      <rect width="1280" height="752" fill="url(#desk-sky)" />
      <circle cx="720" cy="432" r="34" fill="#fff0cf" />
      <path d="M0 420C140 330 230 300 330 352S520 440 640 430 860 330 980 300s210 60 300 20V560H0z" fill="url(#desk-far)" />
      <path d="M0 380C110 300 200 330 290 400s230 90 330 92 250-40 350-110 220-70 310-30V570H0z" fill="url(#desk-mid)" />
      <path d="M0 548H1280V752H0z" fill="url(#desk-water)" />
      <path d="M0 330c90 0 150 70 230 130s200 88 310 90H0zM1280 300c-80 20-140 90-220 150s-190 96-300 100h520z" fill="url(#desk-near)" />
      <path d="M690 560h60v3h-60zM670 578h96v3h-96zM700 600h50v3h-50zM655 626h120v3H655zM690 660h70v3h-70z" fill="#ffe6b8" opacity="0.5" />
      <path d="M0 640c200-40 330 10 520 50s500 20 760-50v112H0z" fill="#171b30" />
    </svg>
  );
}

/* ------------------------------------------------------------- menu bar -- */

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function MenuBar({
  app,
  locale,
  stepBack,
  leave,
  controls,
  onExit,
  onControls,
}: {
  /** The app in front. */
  app: string;
  locale: string;
  /** Shown while the visitor is at the computer. */
  stepBack: string | null;
  leave: string;
  controls: string;
  onExit: () => void;
  onControls: () => void;
}) {
  const now = useClock();
  const day = now.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  const time = now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return (
    <div
      className="absolute inset-x-0 top-0 flex items-center justify-between px-2"
      style={{ height: MENU, background: "rgba(24,27,46,0.72)", fontSize: 14, zIndex: SHELL_Z }}
    >
      <span className="flex items-center gap-2">
        <button type="button" onClick={onExit} aria-label={leave} title={leave} className="rounded-md px-2 py-1 hover:bg-white/15">
          <svg viewBox="0 0 20 20" width={15}>
            <path d="M3 17V3l14 14V3" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </button>
        <b>{app}</b>
      </span>
      <span className="flex items-center gap-2">
        {stepBack && (
          <button type="button" onClick={onExit} className="rounded-md px-2 hover:bg-white/15" style={{ fontSize: 12, color: "#d5d5dc" }}>
            {stepBack}
          </button>
        )}
        <svg viewBox="0 0 24 24" width={17} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
          <path d="M2 9a15 15 0 0 1 20 0M5.5 13a10 10 0 0 1 13 0M9 16.7a5 5 0 0 1 6 0M12 20h.01" />
        </svg>
        <button type="button" onClick={onControls} aria-label={controls} title={controls} className="rounded-md px-1.5 py-1 hover:bg-white/15">
          <svg viewBox="0 0 24 24" width={16} fill="none" stroke="#fff" strokeWidth="2.2">
            <path d="M4 8h16M4 16h16" />
            <circle cx="9" cy="8" r="2.6" fill="#fff" />
            <circle cx="15" cy="16" r="2.6" fill="#fff" />
          </svg>
        </button>
        <span className="px-1.5">
          {day} {time}
        </span>
      </span>
    </div>
  );
}

/* ----------------------------------------------------------------- dock -- */

export function Dock({ open, titles, onLaunch }: { open: AppId[]; titles: Record<AppId, string>; onLaunch: (id: AppId) => void }) {
  return (
    <div
      className="absolute bottom-[9px] left-1/2 flex -translate-x-1/2 gap-[7px] rounded-[24px] px-[9px] pb-[9px] pt-[7px]"
      style={{
        background: "linear-gradient(rgba(190,180,205,0.42), rgba(150,140,170,0.36))",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.28), 0 10px 30px rgba(0,0,0,0.3)",
        zIndex: SHELL_Z,
      }}
    >
      {DOCK.map((id) => (
        <button key={id} type="button" onClick={() => onLaunch(id)} aria-label={titles[id]} className="group relative size-[60px]">
          <span className="pointer-events-none absolute -top-14 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md px-2.5 py-1 group-hover:block" style={{ background: "rgba(40,38,50,0.94)", fontSize: 13 }}>
            {titles[id]}
          </span>
          <span className="block origin-bottom transition-transform duration-150 group-hover:scale-[1.28] group-active:brightness-75 motion-reduce:transition-none">
            <AppIcon id={id} />
          </span>
          <span className="absolute -bottom-1.5 left-7 size-1 rounded-full" style={{ background: open.includes(id) ? "#fff" : "transparent" }} />
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- windows -- */

type BarProps = Pick<
  React.HTMLAttributes<HTMLDivElement>,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onDoubleClick"
>;
/** Moves a window. Points are in the browser's pixels. */
export type Drag = { start: (x: number, y: number) => void; move: (x: number, y: number) => void; end: () => void };
const BarContext = createContext<BarProps>({});

/** The top of a window, which moves it. An app with a toolbar of its own puts it in here. */
export function Bar({ className = "", style, children }: { className?: string; style?: React.CSSProperties; children?: React.ReactNode }) {
  return (
    <div {...useContext(BarContext)} className={`flex shrink-0 cursor-default items-center ${className}`} style={{ touchAction: "none", ...style }}>
      {children}
    </div>
  );
}

/** Room in a toolbar for the three buttons. */
export const LIGHTS_W = 82;

export function BackForward({ back, forward, labels }: { back?: () => void; forward?: () => void; labels: [string, string] }) {
  return (
    <span className="flex gap-1">
      {[back, forward].map((go, i) => (
        <button
          key={i}
          type="button"
          onClick={go}
          disabled={!go}
          aria-label={labels[i]}
          className="grid size-7 place-content-center rounded-md enabled:hover:bg-white/10 disabled:opacity-30"
        >
          <svg viewBox="0 0 12 12" width={13} fill="none" stroke="#e8e8ec" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={i ? "M4 1.5 8.5 6 4 10.5" : "M8 1.5 3.5 6 8 10.5"} />
          </svg>
        </button>
      ))}
    </span>
  );
}

export function Window({
  win,
  title,
  bare,
  focused,
  labels,
  onFocus,
  onClose,
  onHide,
  onLarge,
  drag,
  children,
}: {
  win: Win;
  title: string;
  /** The app draws its own `Bar`. */
  bare: boolean;
  focused: boolean;
  labels: { close: string; hide: string; large: string };
  onFocus: () => void;
  onClose: () => void;
  onHide: () => void;
  onLarge: () => void;
  drag: Drag;
  children: React.ReactNode;
}) {
  const A = APPS[win.id];
  const { w, h, dock } = SCREENS[win.screen];
  const held = useRef(false);
  const drop = () => {
    if (!held.current) return;
    held.current = false;
    drag.end();
  };
  const bar: BarProps = {
    onPointerDown: (e) => {
      // A captured pointer takes the click away from the button under it.
      if (win.large || (e.target as HTMLElement).closest("button")) return;
      held.current = true;
      drag.start(e.clientX, e.clientY);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (held.current) drag.move(e.clientX, e.clientY);
    },
    onPointerUp: drop,
    onPointerCancel: drop,
    onDoubleClick: (e) => {
      if (!A.fixed && !(e.target as HTMLElement).closest("button")) onLarge();
    },
  };
  const buttons: [string, string, (() => void) | undefined, string][] = [
    ["#ff5f57", labels.close, onClose, "M3 3l4 4M7 3 3 7"],
    ["#febc2e", labels.hide, onHide, "M2.5 5h5"],
    ["#28c840", labels.large, A.fixed ? undefined : onLarge, "M5 2.5v5M2.5 5h5"],
  ];
  return (
    <div
      role="dialog"
      aria-label={title}
      className="absolute flex flex-col overflow-hidden"
      style={{
        ...(win.large
          ? { left: 0, top: MENU, width: w, height: h - MENU - dock }
          : { left: win.x, top: win.y, width: widthOn(win.id, win.screen), height: A.h }),
        borderRadius: win.large ? 0 : 16,
        // Hidden and not unmounted, so that what is scrolled stays scrolled.
        display: win.hidden ? "none" : undefined,
        zIndex: win.z,
        background: UI.view,
        boxShadow: `0 0 0 1px rgba(0,0,0,0.6), 0 26px 60px rgba(0,0,0,${focused ? 0.5 : 0.3})`,
      }}
      onPointerDown={onFocus}
    >
      <BarContext value={bar}>
        {!bare && (
          <Bar style={{ height: 40, paddingLeft: LIGHTS_W }}>
            <b style={{ fontSize: 14 }}>{title}</b>
          </Bar>
        )}
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
      </BarContext>
      <span className="group absolute left-[13px] flex" style={{ top: bare ? 14 : 9 }}>
        {buttons.map(([color, label, go, mark]) => (
          <button key={color} type="button" aria-label={label} title={label} disabled={!go} onClick={go} className="grid h-[23px] w-[21px] place-content-center">
            <span className="grid size-[13px] place-content-center rounded-full" style={{ background: go && focused ? color : "#56565b" }}>
              <svg viewBox="0 0 10 10" width={9} className={go ? "opacity-0 group-hover:opacity-100" : "opacity-0"} stroke="rgba(0,0,0,0.6)" strokeWidth="1.3" strokeLinecap="round">
                <path d={mark} />
              </svg>
            </span>
          </button>
        ))}
      </span>
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ borderRadius: "inherit", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.13)" }} />
    </div>
  );
}
