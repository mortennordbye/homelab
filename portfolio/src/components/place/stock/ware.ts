import { roundedBox } from "@/components/scene/RoundedBox";
import { lathe, once, sweep as bar, type V3 } from "../furniture/geo";
import { turned } from "../furniture/parts";
import { model, type Part } from "./build";
import { hollow, strip } from "./shapes";

/** Crockery, pans and tools. Tools lie on y = 0 with the handle towards +z. */

const plateShape = (r: number) => turned([[r * 0.55, 0], [r * 0.58, 0.002], [r * 0.7, 0.004], [r, 0.0165], [r + 0.0008, 0.018], [r - 0.001, 0.0186], [r * 0.7, 0.0072], [r * 0.62, 0.0055]], 9);

/** A stack, each plate resting in the one under it. */
export const plates = (r: number, n: number, colour: string, rim = colour) =>
  model(`plates${r},${n}${colour}`, () =>
    Array.from({ length: n }, (_, k): Part[] => [
      { g: plateShape(r), at: [(k % 3) * 0.0012, k * 0.0068, (k % 2) * 0.001], colour, finish: "gloss" },
      { g: turned([[r + 0.0011, 0.0168], [r + 0.0013, 0.0182], [r - 0.0022, 0.0188]], 9), at: [(k % 3) * 0.0012, k * 0.0068, (k % 2) * 0.001], colour: rim, finish: "gloss" },
    ]).flat(),
  );

export const bowls = (r: number, n: number, colour: string) =>
  model(`bowls${r},${n}${colour}`, () =>
    Array.from({ length: n }, (_, k): Part => ({
      g: hollow([[r * 0.45, 0], [r * 0.47, 0.004], [r * 0.72, 0.014], [r * 0.93, 0.036], [r, 0.062]].map(([x, y]) => [x, (y * r) / 0.075] as [number, number]), 0.003, 0.006),
      at: [0, k * 0.017, 0],
      colour,
      finish: "gloss",
    })),
  );

export const mugModel = (colour: string) =>
  model(`mug${colour}`, () => [
    { g: hollow([[0.033, 0], [0.036, 0.003], [0.04, 0.012], [0.0415, 0.05], [0.0415, 0.094]], 0.0032, 0.006), colour, finish: "gloss" },
    { g: once("mug-ear", () => bar([[0.039, 0.076, 0], [0.056, 0.08, 0], [0.068, 0.07, 0], [0.071, 0.05, 0], [0.063, 0.03, 0], [0.039, 0.021, 0]], 0.0053, 8)), colour, finish: "gloss" },
  ]);

/** A row of tumblers in one piece, because glass is drawn on its own. */
export const tumblers = (at: [number, number][]) =>
  model(`tumblers${at.join(";")}`, () =>
    at.map(([x, z]) => ({ g: hollow([[0.029, 0], [0.031, 0.002], [0.0365, 0.118]], 0.0016, 0.01), at: [x, 0, z] as V3, colour: "#d9e6e4", finish: "glass" as const })),
  );

export const wineGlasses = (at: [number, number][]) =>
  model(`wineglasses${at.join(";")}`, () =>
    at.map(([x, z]) => ({
      g: turned([[0.034, 0], [0.034, 0.001], [0.012, 0.0035], [0.0038, 0.008], [0.0034, 0.075], [0.012, 0.086], [0.032, 0.106], [0.0385, 0.13], [0.036, 0.165], [0.0325, 0.19], [0.0312, 0.19], [0.0345, 0.165], [0.037, 0.13], [0.03, 0.107], [0.008, 0.09]], 7),
      at: [x, 0, z] as V3,
      colour: "#dfeae8",
      finish: "glass" as const,
    })),
  );

const loop = (r: number, y: number, reach: number, half: number): V3[] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12 - 0.5) * Math.PI;
    return [r - 0.004 + Math.cos(a) * reach, y + Math.cos(a) * 0.006, Math.sin(a) * half];
  });

/** A pot with a lip, two riveted handles and, when `lid`, a lid with a knob. */
export const pot = (r: number, h: number, colour: string, lid = true, finish: "matt" | "metal" | "gloss" = "metal") =>
  model(`pot${r},${h}${colour}${lid}`, () => {
    const parts: Part[] = [
      { g: hollow([[r - 0.012, 0], [r - 0.003, 0.003], [r, 0.012], [r, h - 0.004], [r + 0.0035, h]], 0.003, 0.005, 10), colour, finish },
      ...[0, Math.PI].flatMap((turn): Part[] => [
        { g: once(`ear${r},${h}`, () => bar(loop(r, h * 0.74, 0.034, 0.036), 0.0046, 8)), turn: [0, turn, 0], colour: "#b9bcbc", finish: "metal" },
        ...[-1, 1].map((s): Part => ({ g: roundedBox(0.005, 0.02, 0.016, 0.002, 2), at: [Math.cos(turn) * (r + 0.001), h * 0.74, s * 0.034], colour: "#b9bcbc", finish: "metal" })),
      ]),
    ];
    if (lid)
      parts.push(
        { g: turned([[r + 0.004, h + 0.001], [r + 0.0045, h + 0.0035], [r - 0.003, h + 0.0055], [r * 0.7, h + 0.013], [r * 0.3, h + 0.0175]], 10), colour, finish },
        { g: turned([[0.008, 0], [0.006, 0.006], [0.0165, 0.013], [0.0175, 0.018], [0.013, 0.022]], 6), at: [0, h + 0.017, 0], colour: "#1d1e20", finish: "gloss" },
      );
    return parts;
  });

/** A frying pan, its handle along +z. */
export const fryingPan = (r: number) =>
  model(`pan${r}`, () => [
    { g: hollow([[r - 0.026, 0], [r - 0.018, 0.003], [r - 0.004, 0.034], [r, 0.042]], 0.003, 0.004, 10), colour: "#222427" },
    { g: once(`panhandle${r}`, () => bar([[0, 0.034, r - 0.004], [0, 0.042, r + 0.03], [0, 0.05, r + 0.08], [0, 0.052, r + 0.13]], (t) => 0.007 + 0.004 * Math.sin(Math.PI * Math.min(1, t * 0.9)), 9)), colour: "#17181a", finish: "gloss" },
  ]);

/** A colander: rows of holes in a steel bowl. */
export const colander = (r: number) =>
  model(`colander${r}`, () => [
    { g: hollow([[r * 0.4, 0], [r * 0.42, 0.008], [r * 0.6, 0.012], [r * 0.9, 0.05], [r, 0.09], [r + 0.006, 0.092]], 0.002, 0.012, 9), colour: "#b7bbbb", finish: "metal" },
    ...[0.028, 0.045, 0.062].flatMap((y, row) =>
      Array.from({ length: 20 }, (_, i): Part => {
        const a = ((i + row / 2) / 20) * Math.PI * 2;
        const rad = r * (0.735 + (y - 0.028) * 5.9) + 0.0008;
        return { g: turned([[0.0032, 0], [0.003, 0.0006]], 2), at: [Math.cos(a) * rad, y, Math.sin(a) * rad], turn: [0, -a, -Math.PI / 2 - 0.0], colour: "#1b1c1d" };
      }),
    ),
  ]);

const WOOD = "#a97c4a";

const spoonBowl = (z: number, w: number, l: number, deep: number, y: number): [number, number, number, number][] =>
  Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const round = Math.sin(Math.PI * Math.min(0.97, 0.03 + t * 0.94)) ** 0.6;
    return [z + t * l, w * round, y - deep * round, deep * round];
  });

export const ladle = () =>
  model("ladle", () => [
    { g: hollow([[0.012, 0], [0.026, 0.005], [0.038, 0.02], [0.043, 0.036]], 0.0016, 0.003, 7), at: [0, 0, -0.13], colour: "#b9bcbc", finish: "metal" },
    { g: once("ladle-arm", () => bar([[0, 0.034, -0.09], [0, 0.044, -0.07], [0, 0.034, 0], [0, 0.012, 0.16]], 0.0036, 7)), colour: "#b9bcbc", finish: "metal" },
    { g: roundedBox(0.02, 0.012, 0.1, 0.005, 3), at: [0, 0.016, 0.13], turn: [0.12, 0, 0], colour: "#1d1e20", finish: "gloss" },
  ]);

export const spatula = () =>
  model("spatula", () => [
    ...[-0.03, -0.015, 0, 0.015, 0.03].map((x): Part => ({ g: roundedBox(0.009, 0.0022, 0.1, 0.001, 1), at: [x, 0.004, -0.11], colour: "#202224" })),
    ...[-0.164, -0.058].map((z): Part => ({ g: roundedBox(0.075, 0.0024, 0.014, 0.001, 1), at: [0, 0.004, z], colour: "#202224" })),
    { g: once("spatula-arm", () => bar([[0, 0.005, -0.056], [0, 0.016, -0.03], [0, 0.018, 0.04]], 0.004, 7)), colour: "#b9bcbc", finish: "metal" },
    { g: roundedBox(0.021, 0.013, 0.13, 0.005, 3), at: [0, 0.014, 0.1], colour: "#202224", finish: "gloss" },
  ]);

export const whisk = () =>
  model("whisk", () => [
    ...Array.from({ length: 5 }, (_, k): Part => ({
      g: once("whisk-wire", () => bar(Array.from({ length: 19 }, (_, i): V3 => { const a = (i / 18) * Math.PI * 2; return [Math.sin(a) * 0.027 * Math.sin(a / 2) ** 0.7, 0, -0.035 - 0.115 * Math.sin(a / 2) ** 1.3]; }), 0.0009, 4)),
      at: [0, 0.028, 0],
      turn: [0, 0, (k / 5) * Math.PI],
      colour: "#c4c7c7",
      finish: "metal",
    })),
    { g: lathe([[0, 0.12], [0.008, 0.119], [0.011, 0.11], [0.0085, 0.06], [0.0105, 0.01], [0.007, -0.03], [0, -0.04]], 12, "z"), at: [0, 0.022, 0], turn: [0.06, 0, 0], colour: "#b9bcbc", finish: "metal" },
  ]);

export const woodenSpoon = () =>
  model("wooden-spoon", () => [
    { g: strip("wood", spoonBowl(-0.16, 0.026, 0.075, 0.011, 0.016), 8), colour: WOOD },
    { g: once("wood-arm", () => bar([[0, 0.009, -0.09], [0, 0.012, 0], [0, 0.009, 0.15]], (t) => 0.0052 + 0.0012 * t, 8)), colour: WOOD },
  ]);

export const rollingPin = () =>
  model("rolling-pin", () => [
    { g: lathe([[0, 0.205], [0.008, 0.204], [0.0115, 0.195], [0.0095, 0.165], [0.0075, 0.142], [0.022, 0.14], [0.024, 0.136], [0.024, -0.136], [0.022, -0.14], [0.0075, -0.142], [0.0095, -0.165], [0.0115, -0.195], [0.008, -0.204], [0, -0.205]], 20, "x"), at: [0, 0.024, 0], colour: "#b98b56" },
  ]);

export const peeler = () =>
  model("peeler", () => [
    { g: roundedBox(0.016, 0.012, 0.09, 0.005, 3), at: [0, 0.007, 0.05], colour: "#7c2a24", finish: "gloss" },
    ...[-1, 1].map((s): Part => ({ g: once(`peel${s}`, () => bar([[0, 0.007, 0.01], [s * 0.022, 0.007, -0.006], [s * 0.024, 0.007, -0.03]], 0.0022, 6)), colour: "#b9bcbc", finish: "metal" })),
    { g: roundedBox(0.048, 0.0016, 0.01, 0.0006, 1), at: [0, 0.007, -0.03], turn: [0.3, 0, 0], colour: "#d0d3d3", finish: "metal" },
  ]);

const HANDLE: [number, number, number, number][] = [[-0.018, 0.003, 0.0035, 0], [0.02, 0.0034, 0.005, -0.0008], [0.07, 0.0062, 0.0035, -0.001], [0.098, 0.0078, 0.0026, -0.0008], [0.106, 0.0055, 0.0024, 0]];
const spoonPart = () => strip("spoon", [...spoonBowl(-0.085, 0.0185, 0.062, 0.006, 0.0075), ...HANDLE], 6);
const forkPart = () => strip("fork", [[-0.052, 0.0125, 0.003, 0.0016], [-0.042, 0.0125, 0.0024, 0.002], [-0.03, 0.0085, 0.003, 0.001], ...HANDLE]);
const knifePart = () => strip("knife", [[-0.112, 0.001, 0.0024, 0], [-0.104, 0.0066, 0.0024, 0], [-0.05, 0.0086, 0.0024, 0], [0, 0.0076, 0.0026, 0], [0.008, 0.0054, 0.0034, -0.0006], [0.1, 0.0068, 0.0036, -0.0014], [0.106, 0.005, 0.0034, 0]]);
const tine = () => once("tine", () => bar([[0, 0.003, -0.05], [0, 0.0022, -0.072], [0, 0.0058, -0.094]], (t) => 0.0012 - 0.0006 * t, 4));

/** The oak tray, full: forks, knives and spoons in their own sections, small spoons across the front. */
export const cutlery = () =>
  model("cutlery", () => {
    const [w, d, h] = [0.38, 0.4, 0.045];
    const wall = (at: V3, x: number, z: number): Part => ({ g: roundedBox(x, h, z, 0.002, 2), at, colour: WOOD });
    const steel = { colour: "#c8cbcb", finish: "metal" as const };
    const lay = (x: number, z: number, n: number, parts: () => Part[], turn = 0) =>
      Array.from({ length: n }, (_, k) => {
        const swing = Math.sin(k * 7.3 + x * 90) * 0.05 + turn;
        const [ox, oz] = [x + ((k % 3) - 1) * 0.013, z + Math.sin(k * 3.1 + x * 40) * 0.008];
        const [c, s] = [Math.cos(swing), Math.sin(swing)];
        return parts().map((p) => {
          const [px, py, pz] = p.at ?? [0, 0, 0];
          return { ...p, at: [ox + px * c + pz * s, 0.008 + k * 0.0032 + py, oz - px * s + pz * c] as V3, turn: [0, swing, 0] as V3 };
        });
      }).flat(2);
    const fork = () => [{ g: forkPart(), ...steel }, ...[-1.5, -0.5, 0.5, 1.5].map((i): Part => ({ g: tine(), at: [i * 0.0072, 0, 0], ...steel }))];
    return [
      { g: roundedBox(w, 0.006, d, 0.001, 1), at: [0, 0.003, 0], colour: "#9a6f40" },
      wall([-w / 2, h / 2, 0], 0.009, d),
      wall([w / 2, h / 2, 0], 0.009, d),
      wall([0, h / 2, -d / 2], w, 0.009),
      wall([0, h / 2, d / 2], w, 0.009),
      wall([0, h / 2, 0.085], w, 0.007),
      ...[-0.095, 0, 0.095].map((x) => wall([x, h / 2, -0.056], 0.007, 0.28)),
      ...lay(-0.142, -0.05, 6, fork),
      ...lay(-0.047, -0.05, 6, () => [{ g: knifePart(), ...steel }]),
      ...lay(0.047, -0.05, 6, () => [{ g: spoonPart(), ...steel }]),
      ...lay(0.142, -0.05, 4, fork),
      ...lay(-0.08, 0.142, 5, () => [{ g: spoonPart(), scale: [0.8, 1, 0.8], ...steel }], Math.PI / 2),
      ...lay(0.1, 0.142, 5, () => [{ g: spoonPart(), scale: [0.8, 1, 0.8], ...steel }], Math.PI / 2),
    ];
  });
