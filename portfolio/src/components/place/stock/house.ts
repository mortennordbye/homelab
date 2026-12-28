import { roundedBox } from "@/components/scene/RoundedBox";
import { lathe, once, sweep as bar, type V3 } from "../furniture/geo";
import { plate, turned } from "../furniture/parts";
import { model, type Part } from "./build";
import { bottle } from "./food";
import type { Label } from "./labels";
import { band, folded, hollow, screw } from "./shapes";

/** Cleaning things, the bathroom shelf and linen. */

/** A pedal bin with its bag folded over the edge. */
export const wasteBin = () =>
  model("waste-bin", () => [
    { g: hollow([[0.092, 0], [0.095, 0.003], [0.108, 0.27]], 0.003, 0.006, 9), colour: "#2c2e31" },
    { g: turned([[0.1105, 0.225], [0.1115, 0.268], [0.109, 0.275], [0.104, 0.272], [0.1, 0.24]], 9), colour: "#d9dcda", finish: "gloss" },
    { g: turned([[0.107, 0.274], [0.108, 0.279], [0.1, 0.291], [0.06, 0.303], [0.02, 0.306]], 9), at: [0, 0.004, 0], colour: "#393c40" },
    { g: roundedBox(0.05, 0.01, 0.018, 0.004, 2), at: [0, 0.303, 0.06], turn: [0.28, 0, 0], colour: "#1d1e20", finish: "gloss" },
  ]);

/** A spray bottle, its trigger towards +z. */
export const spray = () =>
  model("spray", () => [
    { g: turned([[0.032, 0], [0.036, 0.004], [0.037, 0.014], [0.036, 0.115], [0.028, 0.145], [0.014, 0.17], [0.0125, 0.18]], 8), colour: "#4d8fc0", finish: "gloss" },
    { g: band(0.0376, 0.022, 0.11, 2.8), label: "spray" },
    screw(0.176, 0.0155, "#eef0ee", 0.02),
    { g: roundedBox(0.022, 0.026, 0.066, 0.007, 3), at: [0, 0.21, 0.01], colour: "#eef0ee", finish: "gloss" },
    { g: roundedBox(0.013, 0.013, 0.012, 0.003, 2), at: [0, 0.214, 0.048], colour: "#b3342b", finish: "gloss" },
    { g: once("trigger", () => bar([[0, 0.202, 0.026], [0, 0.186, 0.034], [0, 0.166, 0.03], [0, 0.156, 0.036]], 0.0048, 7)), colour: "#b3342b", finish: "gloss" },
  ]);

export const dishSoap = () =>
  bottle("dish-soap", [[0.026, 0], [0.031, 0.004], [0.032, 0.02], [0.028, 0.08], [0.031, 0.13], [0.026, 0.165], [0.013, 0.18]], "#a9c24e", { label: "soap", r: 0.0305, y: [0.03, 0.12], arc: 2.6 }, {
    g: turned([[0.0135, 0], [0.0135, 0.014], [0.006, 0.018], [0.005, 0.03], [0.0035, 0.032]], 5),
    at: [0, 0.178, 0],
    colour: "#f1f1ea",
    finish: "gloss",
  });

export const sponges = () =>
  model("sponges", () =>
    [0, 1, 2].flatMap((k): Part[] => {
      const at = (y: number): V3 => [Math.sin(k * 4) * 0.004, k * 0.031 + y, Math.cos(k * 5) * 0.004];
      const turn: V3 = [0, Math.sin(k * 3) * 0.12, 0];
      return [
        { g: roundedBox(0.105, 0.022, 0.07, 0.005, 3), at: at(0.011), turn, colour: ["#e2b93c", "#d8788a", "#e2b93c"][k] },
        { g: roundedBox(0.104, 0.009, 0.069, 0.003, 2), at: at(0.0262), turn, colour: "#3f6b45" },
      ];
    }),
  );

/** The drain under the bowl: strainer cup, trap and the pipe into the wall. Origin at the outlet. */
export const drain = (back: number) =>
  model("drain", () => {
    const pipe = { colour: "#d9dad4", finish: "gloss" as const };
    const nut = (at: V3, turn: V3 = [0, 0, 0]): Part => ({ g: turned([[0.026, 0], [0.028, 0.003], [0.028, 0.015], [0.026, 0.018]], 3), at, turn, ...pipe });
    return [
      { g: turned([[0.022, -0.05], [0.024, -0.046], [0.04, -0.02], [0.044, 0]], 7), ...pipe },
      {
        g: once("trap", () =>
          bar(
            [
              [0, -0.04, 0], [0, -0.1, 0],
              ...Array.from({ length: 9 }, (_, i): V3 => { const a = Math.PI + (i / 8) * Math.PI; return [0.04 + Math.cos(a) * 0.04, -0.13 + Math.sin(a) * 0.04, 0]; }),
              [0.08, -0.1, 0], [0.08, -0.075, -0.012], [0.08, -0.066, -0.035], [0.08, -0.066, -back],
            ],
            0.0185,
            12,
          ),
        ),
        ...pipe,
      },
      nut([0, -0.085, 0]),
      nut([0.08, -0.12, 0]),
    ];
  });

/* ------------------------------------------------------------ bathroom */

/** The cup with two brushes leaning in it. */
export const toothbrushes = () =>
  model("toothbrushes", () => [
    { g: hollow([[0.026, 0], [0.028, 0.002], [0.031, 0.085]], 0.0028, 0.004), colour: "#e7e4dc", finish: "gloss" },
    ...([["#2c7f8a", -1], ["#c4572f", 1]] as const).flatMap(([colour, s]): Part[] => {
      const turn: V3 = [0.08, s * 0.6, -s * 0.17];
      const at: V3 = [-s * 0.012, 0.006, s * 0.006];
      return [
        { g: once("brush-arm", () => bar([[0, 0, 0], [0, 0.07, 0.001], [0, 0.12, -0.001], [0, 0.172, 0]], (t) => 0.0046 - 0.002 * t, 8)), at, turn, colour, finish: "gloss" },
        { g: once("bristles", () => roundedBox(0.009, 0.026, 0.011, 0.002, 2).clone().translate(0, 0.16, 0.006)), at, turn, colour: "#eef1ee" },
      ];
    }),
  ]);

/** Deodorant: a rounded cap on a slim can. */
export const deodorant = () =>
  model("deodorant", () => [
    { g: turned([[0.021, 0], [0.0225, 0.002], [0.0225, 0.095], [0.021, 0.098]], 7), colour: "#2f3a42", finish: "metal" },
    { g: band(0.0229, 0.014, 0.085, 2.6), label: "deo" },
    { g: turned([[0.0222, 0.099], [0.0222, 0.13], [0.019, 0.14], [0.01, 0.143]], 7), colour: "#1b1d1f", finish: "gloss" },
  ]);

export const creamJar = (r: number, colour: string, lidColour: string) =>
  model(`cream${r}${colour}`, () => [
    { g: turned([[r - 0.004, 0], [r, 0.003], [r, 0.03], [r - 0.002, 0.032]], 8), colour, finish: "gloss" },
    { g: band(r + 0.0004, 0.006, 0.027, 3), label: "cream" },
    { g: turned([[r + 0.001, 0.032], [r + 0.0014, 0.046], [r - 0.001, 0.049], [r - 0.006, 0.0494]], 8), colour: lidColour, finish: "gloss" },
  ]);

/** A pump bottle, its spout towards +z. */
export const pump = (glass: string, label: Label = "shampoo") =>
  model(`pump${glass}${label}`, () => [
    { g: turned([[0.025, 0], [0.028, 0.003], [0.0285, 0.012], [0.0285, 0.1], [0.024, 0.114], [0.011, 0.12]], 8), colour: glass, finish: "gloss" },
    { g: band(0.0289, 0.022, 0.09, 2.8), label },
    screw(0.118, 0.0125, "#1d1f21", 0.014),
    { g: once("pump-head", () => bar([[0, 0.13, 0], [0, 0.152, 0]], 0.004, 7)), colour: "#1d1f21", finish: "gloss" },
    { g: once("pump-spout", () => bar([[0, 0.158, -0.008], [0, 0.16, 0.012], [0, 0.157, 0.03], [0, 0.151, 0.034]], (t) => 0.0066 - 0.0026 * t, 8)), colour: "#1d1f21", finish: "gloss" },
  ]);

/** A razor on its back, blade towards -x. */
export const razor = () =>
  model("razor", () => [
    { g: once("razor-arm", () => bar([[-0.045, 0.016, 0], [-0.03, 0.01, 0], [0.02, 0.007, 0], [0.07, 0.009, 0]], (t) => 0.004 + 0.0024 * Math.sin(Math.PI * t), 8)), colour: "#28566e", finish: "gloss" },
    { g: roundedBox(0.012, 0.009, 0.042, 0.003, 2), at: [-0.049, 0.018, 0], turn: [0, 0, 0.5], colour: "#22262a", finish: "gloss" },
    ...[-0.003, 0, 0.003].map((x): Part => ({ g: roundedBox(0.0008, 0.0014, 0.038, 0.0003, 1), at: [-0.051 + x, 0.0232 + x * 0.55, 0], turn: [0, 0, 0.5], colour: "#d0d4d4", finish: "metal" })),
  ]);

/** Tissue on its cardboard core. */
export const toiletRoll = () =>
  model("toilet-roll", () => [
    { g: turned([[0.05, 0], [0.054, 0.0015], [0.0545, 0.05], [0.054, 0.0985], [0.05, 0.1], [0.036, 0.0992], [0.022, 0.1]], 10), colour: "#f1eee7" },
    { g: turned([[0.0225, 0.0995], [0.0212, 0.1008], [0.02, 0.0995], [0.0198, 0.004]], 7), colour: "#a98a62" },
    /* the free end of the sheet */
    { g: roundedBox(0.0014, 0.098, 0.02, 0.0006, 1), at: [0.0535, 0.05, 0.012], turn: [0, -0.16, 0], colour: "#f6f3ec" },
  ]);

export const hairbrush = () =>
  model("hairbrush", () => [
    { g: plate(0.062, 0.1, 0.03, 0.012, 0.004, true), at: [0, 0.018, -0.055], turn: [Math.PI, 0, 0], colour: "#2a2220", finish: "gloss" },
    { g: plate(0.05, 0.086, 0.024, 0.004, 0.0015, true), at: [0, 0.018, -0.055], colour: "#8a3d3a" },
    { g: once("brush-grip", () => bar([[0, 0.012, -0.01], [0, 0.011, 0.03], [0, 0.011, 0.1]], (t) => 0.0065 + 0.0032 * Math.sin(Math.PI * Math.min(1, t * 1.1)), 9)), colour: "#2a2220", finish: "gloss" },
    ...[-2, -1, 0, 1, 2].flatMap((x) =>
      [-3, -2, -1, 0, 1, 2, 3]
        .filter((z) => (x / 2.6) ** 2 + (z / 3.6) ** 2 < 1)
        .map((z): Part => ({ g: turned([[0.0007, 0], [0.0006, 0.013], [0.0011, 0.014]], 1), at: [x * 0.0088, 0.021, -0.055 + z * 0.0112], colour: "#191b1c" })),
    ),
  ]);

/** A bar of soap with a dip pressed in it. */
export const soapBar = () =>
  model("soap", () => [
    { g: roundedBox(0.082, 0.026, 0.054, 0.011, 4), at: [0, 0.013, 0], colour: "#dfe3c4", finish: "gloss" },
    { g: plate(0.05, 0.026, 0.012, 0.001, 0.0006, true), at: [0, 0.0256, 0], colour: "#cdd2ac", finish: "gloss" },
  ]);

/** A wash bag with piping, a zip and its pull. */
export const washBag = (colour: string) =>
  model(`washbag${colour}`, () => [
    { g: roundedBox(0.21, 0.105, 0.105, 0.03, 5), at: [0, 0.0525, 0], colour },
    ...[-0.028, 0.028].map((z): Part => ({ g: once(`piping${z}`, () => bar(Array.from({ length: 21 }, (_, i): V3 => { const t = i / 20; return [(t - 0.5) * 0.19, 0.1035 - 0.03 * Math.abs(t * 2 - 1) ** 7, z]; }), 0.0022, 5)), colour: "#1c1d1f" })),
    { g: roundedBox(0.16, 0.0022, 0.008, 0.0008, 1), at: [0, 0.1055, 0], colour: "#b9bcbc", finish: "metal" },
    { g: roundedBox(0.007, 0.003, 0.024, 0.0012, 1), at: [-0.066, 0.1085, 0.012], turn: [0.15, 0.3, 0], colour: "#c4a35a", finish: "metal" },
  ]);

/* --------------------------------------------------------------- linen */

/** One or more folded things, each in its own colour. */
export const linen = (w: number, d: number, t: number, layers: number, colours: string[]) =>
  model(`linen${w},${d},${t},${layers}${colours}`, () => colours.flatMap((c, k) => folded(w - (k % 2) * 0.012, d - (k % 3) * 0.01, t, layers, c, k * 7 + 1, k * layers * t)));

/** A cabin suitcase on its side, handle towards +z. */
export const suitcase = () =>
  model("suitcase", () => {
    const [w, h, d] = [0.42, 0.2, 0.31];
    const shell = "#33474f";
    return [
      { g: roundedBox(w, h / 2 - 0.004, d, 0.022, 4), at: [0, h / 4, 0], colour: shell, finish: "gloss" },
      { g: roundedBox(w, h / 2 - 0.004, d, 0.022, 4), at: [0, (h * 3) / 4, 0], colour: shell, finish: "gloss" },
      { g: roundedBox(w - 0.012, 0.014, d - 0.012, 0.004, 2), at: [0, h / 2, 0], colour: "#17191a" },
      ...[-2, -1, 0, 1, 2].flatMap((i): Part[] => [
        { g: roundedBox(0.03, 0.006, d - 0.05, 0.0028, 2), at: [i * 0.07, h - 0.003, 0], colour: "#3b525b", finish: "gloss" },
        { g: roundedBox(0.03, h * 0.28, 0.006, 0.0028, 2), at: [i * 0.07, h * 0.78, d / 2], colour: "#3b525b", finish: "gloss" },
        { g: roundedBox(0.03, h * 0.28, 0.006, 0.0028, 2), at: [i * 0.07, h * 0.22, d / 2], colour: "#3b525b", finish: "gloss" },
      ]),
      { g: once("case-grip", () => bar([[-0.06, 0.1, d / 2 - 0.004], [-0.052, 0.1, d / 2 + 0.014], [-0.03, 0.1, d / 2 + 0.019], [0.03, 0.1, d / 2 + 0.019], [0.052, 0.1, d / 2 + 0.014], [0.06, 0.1, d / 2 - 0.004]], 0.0065, 8)), colour: "#141516" },
      ...[-0.14, 0.14].map((x): Part => ({ g: roundedBox(0.03, 0.026, 0.008, 0.002, 2), at: [x, h / 2, d / 2 + 0.001], colour: "#b9bcbc", finish: "metal" })),
      /* the wheels, on the end that stands down when it is rolled */
      ...[0.045, h - 0.045].flatMap((y) => [-0.11, 0.11].map((z): Part => ({ g: lathe([[0, 0.01], [0.016, 0.009], [0.019, 0.005], [0.019, -0.005], [0.016, -0.009], [0, -0.01]], 14, "z"), at: [-w / 2 - 0.008, y, z], colour: "#17191a" }))),
    ];
  });
