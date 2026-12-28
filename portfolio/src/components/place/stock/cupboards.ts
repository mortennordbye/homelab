import { basket, cardboard, pack, pouch, shoeBox, spice, tin } from "./dry";
import { foodBox, jar, tube } from "./food";
import { creamJar, deodorant, dishSoap, drain, hairbrush, linen, pump, razor, soapBar, sponges, spray, suitcase, toiletRoll, toothbrushes, washBag, wasteBin } from "./house";
import type { Placed } from "./Stock";
import { bowls, colander, cutlery, fryingPan, ladle, mugModel, peeler, plates, pot, rollingPin, spatula, tumblers, whisk, wineGlasses, woodenSpoon } from "./ware";

/** What stands where, outside the fridge. */

/** The cupboard over the fridge, floor at y 0. */
export const COLUMN_TOP: Placed[] = [
  { model: cardboard(0.24, 0.23, 0.3), at: [-0.15, 0.004, 0.04], turn: [0, 0.06, 0] },
  { model: basket(0.25, 0.16, 0.3, "#97743f", true), at: [0.145, 0.004, 0.06], turn: [0, -0.05, 0] },
];

/* The kitchen run. Drawers in the tray's frame with its floor at y 0. */

const UTENSILS: Placed[] = [
  { model: ladle(), at: [-0.2, 0, 0.02], turn: [0, 0.04, 0] },
  { model: spatula(), at: [-0.105, 0, 0.02], turn: [0, -0.05, 0] },
  { model: woodenSpoon(), at: [-0.035, 0, 0.0], turn: [0, 0.03, 0] },
  { model: woodenSpoon(), at: [0.01, 0, 0.03], turn: [0, -0.07, 0] },
  { model: whisk(), at: [0.075, 0, 0.0], turn: [0, 0.05, 0] },
  { model: peeler(), at: [0.14, 0, 0.1], turn: [0, 0.25, 0] },
  { model: rollingPin(), at: [0.215, 0, 0.0], turn: [0, Math.PI / 2 + 0.03, 0] },
];

const POTS: Placed[] = [
  { model: pot(0.095, 0.1, "#a9adad"), at: [-0.085, 0.002, 0.09], turn: [0, 0.5, 0] },
  { model: pot(0.075, 0.08, "#7c2f28", true, "gloss"), at: [0.115, 0.002, 0.12], turn: [0, -0.7, 0] },
  { model: fryingPan(0.11), at: [0.09, 0.002, -0.12], turn: [0, -1.52, 0] },
];

const TUBS: Placed[] = [
  { model: foodBox("#d9dcd6", "#5c8a78", "#4a7363"), at: [-0.15, 0.002, 0.11], turn: [0, 0.05, 0] },
  { model: foodBox("#d9dcd6", "#c98a3c", "#a87030"), at: [-0.148, 0.068, 0.108], turn: [0, -0.06, 0] },
  { model: foodBox(), at: [0.05, 0.002, 0.12], turn: [0, 1.5, 0] },
  { model: bowls(0.085, 4, "#d3cdbf"), at: [0.18, 0.002, 0.1] },
  { model: bowls(0.1, 3, "#5f7380"), at: [-0.13, 0.002, -0.1] },
  { model: foodBox("#d9dcd6", "#5c8a78", "#4a7363"), at: [0.1, 0.002, -0.12] },
];

/** A kitchen drawer's contents by bay and drawer (0 the deep one, 1 the
 *  shallow one), so two drawers side by side are not the same drawer twice. */
export function drawerStock(bay: number, drawer: number): Placed[] {
  if (drawer === 1) return bay % 2 ? UTENSILS : [{ model: cutlery(), at: [0, 0.001, 0.03] }];
  return bay % 2 ? TUBS : POTS;
}

/** Under the sink, `outlet` the bowl's drain in this bay's frame. Kept low: the bowl hangs into the top. */
export const underSink = (outlet: number): Placed[] => [
  { model: wasteBin(), at: [-0.15, 0.002, -0.02] },
  { model: spray(), at: [0.03, 0.002, -0.02], turn: [0, 0.5, 0] },
  { model: dishSoap(), at: [0.115, 0.002, -0.06], turn: [0, 0.2, 0] },
  { model: sponges(), at: [0.16, 0.002, 0.1], turn: [0, 0.35, 0] },
  { model: spray(), at: [0.2, 0.002, -0.08], turn: [0, -0.3, 0] },
  { model: drain(0.23), at: [outlet, 0.645, -0.04] },
];

export const PANS: Placed[] = [
  { model: pot(0.13, 0.15, "#a9adad"), at: [-0.07, 0.002, -0.05], turn: [0, 0.4, 0] },
  { model: pot(0.085, 0.085, "#a9adad"), at: [0.145, 0.002, 0.1], turn: [0, 1.2, 0] },
  { model: colander(0.115), at: [-0.07, 0.196, -0.05] },
];

const FAR = -0.09;

/** The wall units, bay by bay: dry goods with mugs over them, and crockery with glasses over it. */
export function wallStock(length: number, doors: number, floor: number, shelf: number): Placed[] {
  const w = length / doors;
  const lower = floor + 0.003;
  const bays: ((x: number) => Placed[])[] = [
    (x) => [
      { model: pouch("pasta", "#24508a", 0.13, 0.25, 0.065, true), at: [x - 0.19, lower, 0.02], turn: [0, 0.1, 0] },
      { model: pack("flour", "#efe8d8", 0.11, 0.19, 0.075), at: [x - 0.05, lower, 0.03], turn: [0, -0.08, 0] },
      { model: pack("oats", "#d9b67c", 0.115, 0.215, 0.07), at: [x + 0.075, lower, 0.0], turn: [0, 0.05, 0] },
      { model: spice("#a5501f"), at: [x + 0.165, lower, 0.07] },
      { model: spice("#5d6b34"), at: [x + 0.215, lower, 0.06], turn: [0, 0.3, 0] },
      { model: spice("#b98a2c"), at: [x + 0.19, lower, 0.0], turn: [0, -0.2, 0] },
      ...(["#5f7380", "#d8d0bf", "#5f7380", "#8c4a38"] as const).map((c, i): Placed => ({ model: mugModel(c), at: [x - 0.19 + i * 0.115, shelf, 0.03 - (i % 2) * 0.035], turn: [0, -0.7 + i * 0.35, 0] })),
    ],
    (x) => [
      { model: plates(0.13, 7, "#e9e6df", "#cfd0c6"), at: [x - 0.13, lower, -0.005] },
      { model: plates(0.095, 6, "#e9e6df", "#cfd0c6"), at: [x + 0.115, lower, 0.0] },
      { model: bowls(0.075, 4, "#d8d0bf"), at: [x + 0.115, lower + 0.054, 0.0] },
      { model: tumblers([[-0.18, 0.05], [-0.09, 0.055], [0, 0.05], [0.09, 0.055], [0.18, 0.05], [-0.135, -0.04], [-0.045, -0.04], [0.045, -0.04]]), at: [x, shelf, 0] },
    ],
    (x) => [
      { model: pouch("coffee", "#33231b", 0.095, 0.2, 0.065, true), at: [x - 0.2, lower, 0.03], turn: [0, 0.15, 0] },
      { model: tin("tomato"), at: [x - 0.1, lower, 0.06], turn: [0, 0.2, 0] },
      { model: tin("tomato"), at: [x - 0.1, lower + 0.11, 0.058], turn: [0, -0.3, 0] },
      { model: tin("tomato"), at: [x - 0.015, lower, 0.05], turn: [0, -0.15, 0] },
      { model: pack("crisp", "#c99a4e", 0.17, 0.115, 0.075), at: [x + 0.135, lower, 0.03], turn: [0, -0.05, 0] },
      { model: pack("tea", "#2f5c58", 0.13, 0.075, 0.07), at: [x + 0.135, lower + 0.118, 0.03], turn: [0, 0.12, 0] },
      { model: jar("jam", "#5d1016", "#b9a064"), at: [x + 0.03, lower, FAR] },
      ...(["#d8d0bf", "#5f7380", "#d8d0bf"] as const).map((c, i): Placed => ({ model: mugModel(c), at: [x - 0.16 + i * 0.13, shelf, 0.02], turn: [0, -0.5 + i * 0.4, 0] })),
    ],
    (x) => [
      { model: bowls(0.12, 3, "#5f7380"), at: [x - 0.13, lower, 0.0] },
      { model: plates(0.13, 4, "#5f7380"), at: [x + 0.14, lower, -0.005] },
      { model: wineGlasses([[-0.17, 0.04], [-0.08, 0.05], [0.01, 0.04], [0.1, 0.05], [0.18, 0.02], [-0.125, -0.05], [-0.03, -0.05]]), at: [x, shelf, 0] },
    ],
  ];
  return Array.from({ length: doors }, (_, i) => bays[i % bays.length](-length / 2 + w * (i + 0.5))).flat();
}

/** The mirror cabinet, centred on its middle: floor at -0.33, shelves at
 *  -0.104 and 0.116. */
const [LOW, MID, HIGH, Z] = [-0.314, -0.103, 0.117, 0.075];
export const MIRROR_CABINET: Placed[] = [
  { model: pump("#8a5a2c"), at: [-0.27, LOW, Z], turn: [0, 0.4, 0] },
  { model: pump("#dcd8cc", "handsoap"), at: [-0.19, LOW, Z], turn: [0, -0.3, 0] },
  { model: pack("plaster", "#e9d2b0", 0.095, 0.06, 0.035), at: [-0.09, LOW, Z], turn: [0, 0.08, 0] },
  { model: deodorant(), at: [0.07, LOW, Z], turn: [0, 0.2, 0] },
  { model: deodorant(), at: [0.14, LOW, Z], turn: [0, -0.2, 0] },
  { model: creamJar(0.036, "#e9e5da", "#c4bba6"), at: [0.25, LOW, Z] },
  { model: toothbrushes(), at: [-0.25, MID, Z] },
  { model: tube("toothpaste", "#f1f4f4"), at: [-0.16, MID, Z], turn: [0, 0.15, 0] },
  { model: creamJar(0.03, "#9db4b2", "#e9e5da"), at: [-0.07, MID, Z], turn: [0, 0.2, 0] },
  { model: razor(), at: [0.12, MID, Z], turn: [0, 0.15, 0] },
  { model: creamJar(0.03, "#e9e5da", "#2f3336"), at: [0.25, MID, Z], turn: [0, -0.2, 0] },
  { model: pump("#3f5d52", "lotion"), at: [-0.24, HIGH, Z], turn: [0, 0.3, 0] },
  { model: creamJar(0.036, "#e9e5da", "#c4bba6"), at: [-0.13, HIGH, Z] },
  { model: pack("plaster", "#e9d2b0", 0.095, 0.06, 0.035), at: [0.1, HIGH, Z] },
  { model: pump("#8a5a2c", "lotion"), at: [0.24, HIGH, Z], turn: [0, -0.4, 0] },
];

/** The vanity's drawers, in the tray's frame with its floor at y 0. */
export const VANITY_TOP: Placed[] = [
  { model: linen(0.19, 0.2, 0.017, 2, ["#8f8574", "#d8d2c4", "#4a4d50"]), at: [-0.22, 0.002, 0.01] },
  { model: hairbrush(), at: [-0.06, 0.002, 0.02], turn: [0, 0.15, 0] },
  { model: soapBar(), at: [0.03, 0.002, 0.07], turn: [0, 0.4, 0] },
  { model: soapBar(), at: [0.035, 0.002, -0.02], turn: [0, 0.1, 0] },
  { model: washBag("#4b5a4a"), at: [0.21, 0.002, 0.02], turn: [0, 0.08, 0] },
];

export const VANITY_LOW: Placed[] = [
  { model: linen(0.26, 0.21, 0.018, 3, ["#b9c4c9", "#8f8574"]), at: [-0.19, 0.002, 0.01] },
  ...([[0.02, 0.06], [0.135, 0.065], [0.25, 0.06], [0.025, -0.055], [0.14, -0.05], [0.255, -0.055]] as const).map(([x, z], i): Placed => ({ model: toiletRoll(), at: [x, 0.002, z], turn: [0, i * 1.9, 0] })),
];

/** Folded clothes on the wardrobe shelf, whose top is at `shelf`. */
export const wardrobeStock = (shelf: number): Placed[] =>
  [["#7b6a55", "#1f2022", "#9a9285"], ["#2b2d30", "#6b3f3a"], ["#3e4b3f", "#2f3a4a", "#7b6a55"]].map((c, i) => ({ model: linen(0.29, 0.33, 0.02, 2, c), at: [(i - 1) * 0.36, shelf, 0.02], turn: [0, (i - 1) * 0.03, 0] }));

/** The units over the bed, two rows of three. */
export function overbedStock(width: number, cols: number, bottom: number, rowH: number): Placed[] {
  const cell = (col: number) => -width / 2 + (width / cols) * (col + 0.5);
  const [lower, upper] = [bottom + 0.004, bottom + rowH + 0.004];
  return [
    { model: linen(0.36, 0.29, 0.024, 3, ["#d8d2c4", "#8fa09a", "#e6e1d6"]), at: [cell(0), lower, 0.01] },
    { model: basket(0.38, 0.22, 0.29, "#97743f"), at: [cell(1), lower, 0.01] },
    { model: linen(0.29, 0.21, 0.026, 3, ["#7b6a55", "#d8d2c4", "#8fa09a"]), at: [cell(1), lower + 0.02, 0.01] },
    { model: shoeBox("#d9d3c6", "#2f3336"), at: [cell(2) - 0.115, lower, 0.01] },
    { model: shoeBox("#8a5f45", "#73492f"), at: [cell(2) - 0.113, lower + 0.117, 0.005], turn: [0, 0.03, 0] },
    { model: shoeBox("#5f6a70", "#d9d3c6"), at: [cell(2) + 0.115, lower, 0.01], turn: [0, -0.03, 0] },
    /* two spare pillows, one on the other */
    ...[0, 1].map((k): Placed => ({ model: pouch(null, "#e4ded2", 0.42, 0.31, 0.15), at: [cell(0) + k * 0.01, upper + 0.07 + k * 0.125, 0.16], turn: [-Math.PI / 2, 0, k * 0.04] })),
    { model: suitcase(), at: [cell(1) + 0.01, upper, -0.02] },
    { model: cardboard(0.36, 0.24, 0.29, "winter"), at: [cell(2), upper, 0.0], turn: [0, -0.03, 0] },
  ];
}
