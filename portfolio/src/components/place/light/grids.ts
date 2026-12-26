import { FLAT, SPOTS, at } from "../flat";

/**
 * The layout of `light.bin`. One layer per thing that switches on its own;
 * layers add up. Change anything here or move a wall, and the file must be
 * baked again (`make room-light`).
 */
export const LAYERS = ["window", "screen", "lantern", "desk", "stove", "living", "kitchen", "bedroom", "bath"] as const;
export type Layer = (typeof LAYERS)[number];

/**
 * Probe volumes in plan metres, highest priority last: where two overlap, the
 * last one wins. The first covers the living room and the hall as one, since a
 * border between two grids shows as a seam and there is no wall there to hide it.
 */
export const GRIDS = [
  { x: [0, 6.75], z: [-0.15, 6.15], n: [9, 3, 7] },
  { x: [3.97, 6.35], z: [-0.15, 2.73], n: [4, 3, 4] },
  { x: [3.97, 6.35], z: [2.77, 4.65], n: [4, 3, 3] },
] as const;
export const GRID_H = 2.5;

export const probesIn = (g: (typeof GRIDS)[number]) => g.n[0] * g.n[1] * g.n[2];
export const PROBES = GRIDS.reduce((n, g) => n + probesIn(g), 0);
/** Nine SH coefficients, RGB. */
export const FLOATS = 27;

type Source = {
  layer: Layer;
  position: [number, number, number];
  /** Candela, as on a point light. */
  intensity: number;
  color: string;
  /** Metres. A window emits from a plane facing south, a lamp from a ball. */
  size: [number, number] | number;
  /** Turns the plane to face the floor. */
  down?: boolean;
};

const spots = (layer: Layer, at: [number, number, number][], intensity: number, color: string): Source[] =>
  at.map(([x, , z]) => ({ layer, position: [x, FLAT.h - 0.02, z], intensity, color, size: [0.14, 0.14], down: true }));

/** Light with no lamp in the running scene. It exists only in the bake. */
export const SOURCES: Source[] = [
  { layer: "window", position: at(1.075, 1.6, 0.02), intensity: 1.3, color: "#8fb4c9", size: [1.1, 1.05] },
  { layer: "window", position: at(2.45, 1.6, 0.02), intensity: 1.3, color: "#8fb4c9", size: [1.1, 1.05] },
  { layer: "window", position: at(5.1, 1.6, 0.02), intensity: 1.6, color: "#8fb4c9", size: [1.3, 1.05] },
  { layer: "kitchen", position: at(3.3, 1.36, 3.6), intensity: 1.0, color: "#ffdfb8", size: 0.12 },
  { layer: "lantern", position: at(0.3, 2.0, 2.71), intensity: 0.8, color: "#ffe3c2", size: 0.12 },
  // The opal lamp on the TV bench. It has the lantern's switch.
  { layer: "lantern", position: at(0.2, 0.74, 0.835), intensity: 1.0, color: "#ffd9a8", size: 0.12 },
  { layer: "screen", position: at(1.2, 1.25, 5.2), intensity: 1.6, color: "#bcd8ef", size: 0.12 },
  // The living room's are weak, so the lantern stays the main light.
  ...spots("living", SPOTS.living, 0.35, "#ffe6c8"),
  ...spots("bedroom", SPOTS.bedroom, 3.8, "#ffeedb"),
  ...spots("living", SPOTS.hall, 2.6, "#ffe6c8"),
  ...spots("bath", SPOTS.bath, 2.2, "#fff2e4"),
];
