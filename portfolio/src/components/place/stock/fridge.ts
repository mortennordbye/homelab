import { roundedBox } from "@/components/scene/RoundedBox";
import { frame } from "../furniture/parts";
import { model, type Part } from "./build";
import type { Placed } from "./Stock";
import { beer, brunost, butter, carrots, carton, cucumber, eggBox, foodBox, jar, ketchup,lettuce, pepper, tube, water, wine, yoghurt } from "./food";
import { iceCream, pack, pouch } from "./dry";

const SHELF = { w: 0.555, d: 0.49 };

const PLASTIC = "#dfe5e6";

/** An open tray of thin plastic, from its walls. */
const tray = (w: number, h: number, d: number, front = h): Part[] => [
  { g: roundedBox(w, 0.004, d, 0.0015, 1), at: [0, 0.002, 0], colour: PLASTIC, finish: "gloss" },
  { g: roundedBox(w, h, 0.004, 0.0015, 1), at: [0, h / 2, -d / 2 + 0.002], colour: PLASTIC, finish: "gloss" },
  { g: roundedBox(w, front, 0.004, 0.0015, 1), at: [0, front / 2, d / 2 - 0.002], colour: PLASTIC, finish: "gloss" },
  ...[-1, 1].map((s): Part => ({ g: roundedBox(0.004, front, d, 0.0015, 1), at: [s * (w / 2 - 0.002), front / 2, 0], colour: PLASTIC, finish: "gloss" })),
];

/** A vegetable drawer, with the lip that a hand takes hold of. */
const crisper = () =>
  model("crisper", () => [
    ...tray(0.268, 0.15, 0.4, 0.13),
    { g: roundedBox(0.268, 0.024, 0.016, 0.005, 3), at: [0, 0.132, 0.205], colour: "#f1f4f4", finish: "gloss" },
    { g: roundedBox(0.09, 0.006, 0.004, 0.002, 2), at: [0, 0.13, 0.2145], colour: "#9fabad" },
  ]);

/** A door shelf: a tray with a chromed rail over its front. */
const bin = (h: number) =>
  model(`bin${h}`, () => [
    ...tray(0.5, h, 0.1, h * 0.7),
    { g: roundedBox(0.5, 0.012, 0.006, 0.0025, 2), at: [0, h * 0.7 + 0.012, 0.049], colour: "#c6c8c8", finish: "metal" },
    ...[-0.247, 0.247].map((x): Part => ({ g: roundedBox(0.006, h * 0.4, 0.008, 0.002, 2), at: [x, h * 0.7, 0.047], colour: "#f1f4f4", finish: "gloss" })),
  ]);

/** Glass in a white moulding. */
export const glassShelf = () =>
  model("glass-shelf", () => [
    { g: roundedBox(SHELF.w - 0.03, 0.004, SHELF.d - 0.03, 0.0005, 1), at: [0, 0.011, 0], colour: "#b9d3cf", finish: "glass" },
    { g: frame(SHELF.w, SHELF.d, 0.006, 0.016, 0.014, 0.003, true), colour: "#eef0ee", finish: "gloss" },
    { g: roundedBox(SHELF.w, 0.018, 0.012, 0.004, 3), at: [0, 0.007, SHELF.d / 2 - 0.004], colour: "#eef0ee", finish: "gloss" },
  ]);

/** A freezer drawer: a clear front under a solid grip. */
const freezerDrawer = () =>
  model("freezer-drawer", () => [
    ...tray(0.54, 0.17, 0.44, 0.02),
    ...[-1, 1].map((s): Part => ({ g: roundedBox(0.004, 0.16, 0.44, 0.0015, 1), at: [s * 0.268, 0.08, 0], colour: PLASTIC, finish: "gloss" })),
    { g: roundedBox(0.53, 0.13, 0.004, 0.001, 1), at: [0, 0.08, 0.218], colour: "#c6dbe0", finish: "glass" },
    { g: roundedBox(0.54, 0.028, 0.018, 0.006, 3), at: [0, 0.15, 0.222], colour: "#f1f4f4", finish: "gloss" },
  ]);

/** The freezer, in its bay's own frame. */
export const FREEZER_STOCK: Placed[] = [
  { model: freezerDrawer(), at: [0, 0.006, -0.04] },
  { model: pack("pizza", "#a8342a", 0.27, 0.27, 0.032), at: [-0.12, 0.028, 0.03], turn: [-Math.PI / 2, 0, 0] },
  { model: pack("pizza", "#a8342a", 0.27, 0.27, 0.032), at: [-0.11, 0.062, 0.035], turn: [-Math.PI / 2, 0, 0.05] },
  { model: pouch("berries", "#4a2c5e", 0.17, 0.2, 0.06), at: [0.14, 0.05, 0.13], turn: [-1.35, 0, 0.1] },
  { model: pouch("berries", "#4a2c5e", 0.17, 0.2, 0.06), at: [0.15, 0.1, 0.1], turn: [-1.4, 0, -0.2] },
  { model: freezerDrawer(), at: [0, 0.346, -0.04] },
  { model: pouch("peas", "#3f7a3c", 0.17, 0.2, 0.065), at: [-0.16, 0.39, 0.14], turn: [-1.3, 0, 0.12] },
  { model: pouch("peas", "#3f7a3c", 0.17, 0.2, 0.065), at: [-0.15, 0.44, 0.1], turn: [-1.35, 0, -0.15] },
  { model: pack("fish", "#2b5f8c", 0.19, 0.12, 0.045), at: [0.04, 0.375, 0.11], turn: [-1.2, 0, 0] },
  { model: iceCream(), at: [0.18, 0.352, 0.05], turn: [0, -0.1, 0] },
];

/** In the fridge bay's own frame: floor at y 0, local +z to the door. */
export const FRIDGE_STOCK: Placed[] = [
  { model: crisper(), at: [-0.139, 0.004, -0.06] },
  { model: crisper(), at: [0.139, 0.004, -0.06] },
  { model: lettuce(), at: [-0.19, 0.06, 0.04] },
  { model: pepper("#b8281e"), at: [-0.095, 0.06, 0.07], turn: [0, 0.4, 0.2] },
  { model: pepper("#d9a522"), at: [-0.085, 0.065, -0.02], turn: [0.3, 1.1, 0] },
  { model: carrots(), at: [0.09, 0.09, 0.02], turn: [0, 0.1, 0] },
  { model: cucumber(), at: [0.2, 0.1, 0.0], turn: [0, 1.45, 0] },
  { model: carton("milk", "#f4f3ee", "#2f67ab"), at: [-0.2, 0.434, 0.02], turn: [0, 0.12, 0] },
  { model: carton("juice", "#e8912c", "#e9e4d8", 0.215), at: [-0.11, 0.434, -0.01], turn: [0, -0.1, 0] },
  { model: yoghurt(), at: [-0.01, 0.434, 0.08], turn: [0, 0.2, 0] },
  { model: yoghurt(), at: [0.02, 0.434, -0.02], turn: [0, -0.5, 0] },
  { model: foodBox(), at: [0.155, 0.434, 0.03], turn: [0, -0.06, 0] },
  { model: jar("jam", "#5d1016", "#b9a064"), at: [-0.21, 0.874, 0.05], turn: [0, 0.15, 0] },
  { model: jar("mustard", "#c8992a", "#d6cfbf", 0.031, 0.088), at: [-0.13, 0.874, 0.0], turn: [0, 0.3, 0] },
  { model: butter(), at: [-0.03, 0.874, 0.08], turn: [0, 0.12, 0] },
  { model: brunost(), at: [-0.03, 0.874, -0.04], turn: [0, -0.1, 0] },
  { model: eggBox(), at: [0.15, 0.874, 0.06], turn: [0, 0.03, 0] },
  { model: wine(), at: [0.2, 0.912, -0.13], turn: [0, 0, Math.PI / 2] },
];

/** On the fridge door's inside face, in the same frame. */
export const FRIDGE_DOOR_STOCK: Placed[] = [
  { model: bin(0.09), at: [0, 0.3, 0.255] },
  { model: bin(0.07), at: [0, 0.78, 0.255] },
  { model: water(), at: [-0.19, 0.305, 0.25], turn: [0, Math.PI + 0.3, 0] },
  { model: beer(), at: [-0.11, 0.305, 0.255], turn: [0, Math.PI, 0] },
  { model: beer(), at: [-0.04, 0.305, 0.25], turn: [0, Math.PI - 0.4, 0] },
  { model: ketchup(), at: [0.05, 0.305, 0.255], turn: [0, Math.PI + 0.1, 0] },
  { model: carton("juice", "#e8912c", "#e9e4d8", 0.215), at: [0.17, 0.305, 0.255], turn: [0, Math.PI, 0] },
  { model: tube(), at: [-0.17, 0.785, 0.255], turn: [0, Math.PI, 0] },
  { model: tube(), at: [-0.1, 0.785, 0.255], turn: [0, Math.PI - 0.2, 0] },
  { model: jar("mustard", "#c8992a", "#d6cfbf", 0.031, 0.088), at: [0.0, 0.785, 0.255], turn: [0, Math.PI + 0.2, 0] },
  { model: jar("jam", "#5d1016", "#b9a064"), at: [0.1, 0.785, 0.255], turn: [0, Math.PI, 0] },
];
