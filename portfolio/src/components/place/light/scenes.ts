import type { Dict } from "@/lib/i18n";
import { LAYERS, type Layer } from "./grids";

/** Linear RGB, 1 being the lamp as it was baked. */
export type Tint = [number, number, number];

export type SceneId =
  | "relax" | "rest" | "nightlight" | "read" | "nighttime"
  | "energize" | "concentrate" | "dusk" | "chinatown" | "pensive";

type LightScene = {
  name: Dict<string>;
  /** The dot in the panel. */
  dot: string;
  level: number;
  lamp: Tint;
  spot: Tint;
  /** How much of the light comes from the ceiling. */
  share: number;
};

/** The scenes of the real lamps, by the names they have at home. */
export const SCENES: Record<SceneId, LightScene> = {
  relax: { name: { en: "Relax", no: "Slapp av" }, dot: "#ffb25e", level: 0.56, lamp: [1, 0.74, 0.44], spot: [1, 0.7, 0.4], share: 0.7 },
  rest: { name: { en: "Rest", no: "Hvile" }, dot: "#ff9d4a", level: 0.3, lamp: [1, 0.66, 0.34], spot: [1, 0.62, 0.3], share: 0.7 },
  nightlight: { name: { en: "Nightlight", no: "Nattlys" }, dot: "#ff7a2e", level: 0.05, lamp: [1, 0.68, 0.32], spot: [1, 0.5, 0.18], share: 0.8 },
  read: { name: { en: "Read", no: "Les" }, dot: "#ffe0b0", level: 1, lamp: [1, 0.96, 0.88], spot: [1, 0.96, 0.88], share: 0.8 },
  nighttime: { name: { en: "Nighttime", no: "Natt" }, dot: "#ff8a3c", level: 0.13, lamp: [1, 0.58, 0.25], spot: [1, 0.55, 0.22], share: 0.7 },
  energize: { name: { en: "Energize", no: "Energi" }, dot: "#cfe4ff", level: 1, lamp: [0.84, 1, 1.4], spot: [0.84, 1, 1.4], share: 1 },
  concentrate: { name: { en: "Concentrate", no: "Fokus" }, dot: "#eef4ff", level: 1, lamp: [0.95, 1, 1.15], spot: [0.95, 1, 1.15], share: 1 },
  dusk: { name: { en: "Dreamy dusk", no: "Skumring" }, dot: "#d77aa8", level: 0.5, lamp: [1, 0.48, 0.3], spot: [0.95, 0.42, 0.85], share: 0.9 },
  chinatown: { name: { en: "Chinatown", no: "Chinatown" }, dot: "#e0483c", level: 0.5, lamp: [1, 0.3, 0.13], spot: [1, 0.2, 0.42], share: 0.9 },
  pensive: { name: { en: "Pensive", no: "Ettertanke" }, dot: "#7f8fd6", level: 0.45, lamp: [0.8, 0.66, 1.15], spot: [0.42, 0.52, 1.4], share: 0.9 },
};
export const SCENE_IDS = Object.keys(SCENES) as SceneId[];

/** The fittings with a switch of their own in the room. */
export type LightKey = "lantern" | "desk" | "stove";
export type MoodRoom = "living" | "bedroom" | "bath";
export type LightRoom = MoodRoom | "kitchen";

export type Lights = Record<LightKey | "ceiling" | "kitchen" | "bedroom" | "bath", boolean> & {
  mood: Record<MoodRoom, { scene: SceneId; level: number }>;
};

const relax = { scene: "relax", level: SCENES.relax.level } as const;
export const EVENING: Lights = {
  lantern: true,
  desk: true,
  stove: true,
  ceiling: true,
  kitchen: true,
  bedroom: true,
  bath: true,
  mood: { living: relax, bedroom: relax, bath: relax },
};

export const roomOn = (l: Lights, room: LightRoom) =>
  room === "living" ? l.lantern || l.desk || l.ceiling : l[room];

export function switchRoom(l: Lights, room: LightRoom, on: boolean): Lights {
  return room === "living" ? { ...l, lantern: on, desk: on, ceiling: on } : { ...l, [room]: on };
}

export const dimRoom = (l: Lights, room: MoodRoom, level: number): Lights => ({
  ...(roomOn(l, room) ? l : switchRoom(l, room, true)),
  mood: { ...l.mood, [room]: { ...l.mood[room], level } },
});

export const setScene = (l: Lights, room: MoodRoom, scene: SceneId): Lights => ({
  ...switchRoom(l, room, true),
  mood: { ...l.mood, [room]: { scene, level: SCENES[scene].level } },
});

/** How far on each part of the light is. `fill` is the light with no source,
 *  `bounce` how much of the live lamps comes back off the walls. */
export type Channel = Layer | "fill" | "bounce";
export type Rig = Record<Channel, Tint>;
export const CHANNELS: Channel[] = [...LAYERS, "fill", "bounce"];

const times = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
const OFF: Tint = [0, 0, 0];

export function rigOf(l: Lights, screens: number): Rig {
  const { scene, level } = l.mood.living;
  const s = SCENES[scene];
  const lamp = times(s.lamp, 1.35 * level ** 0.6);
  // Less than the true share when dimmed: the pools of light keep their edge.
  const bounce = 0.3 + 0.7 * level ** 4;
  const small = (room: "bedroom" | "bath") => {
    const m = l.mood[room];
    return l[room] ? times(SCENES[m.scene].spot, (0.04 + 0.96 * m.level ** 1.6) * 0.85) : OFF;
  };
  return {
    window: times([1, 1, 1], 0.45),
    screen: times([1, 1, 1], 0.6 * screens),
    lantern: l.lantern ? lamp : OFF,
    desk: l.desk ? lamp : OFF,
    stove: l.stove ? [1, 1, 1] : OFF,
    living: l.ceiling ? times(s.spot, level ** 1.5 * s.share) : OFF,
    kitchen: l.kitchen ? [0.6, 0.47, 0.32] : OFF,
    bedroom: small("bedroom"),
    bath: small("bath"),
    bounce: [bounce, bounce, bounce],
    // With the living room dark this comes up a little, or a visitor could not
    // find the lamp to switch it on again.
    fill: roomOn(l, "living") ? times(s.spot, 0.08 + 0.75 * level ** 2) : [0.3, 0.32, 0.36],
  };
}
