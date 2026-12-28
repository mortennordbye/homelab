import { roundedBox } from "@/components/scene/RoundedBox";
import { lathe, loft, noise, once, rrect, surface, sweep as bar, type V3 } from "../furniture/geo";
import { plate, turned } from "../furniture/parts";
import { model, type Part } from "./build";
import type { Label } from "./labels";
import { band, flat, screw } from "./shapes";

/** A metal twist lid with its rolled edge. */
export const lid = (r: number, y: number, colour: string): Part => ({
  g: turned([[r, 0], [r + 0.0012, 0.001], [r + 0.0012, 0.003], [r, 0.004], [r, 0.011], [r - 0.0016, 0.0128], [r - 0.006, 0.0128], [r - 0.007, 0.0118]], 7),
  at: [0, y, 0],
  colour,
  finish: "metal",
});

/** A gable-top carton with a screw cap on the slope. */
export const carton = (label: Label, colour: string, cap: string, h = 0.23) =>
  model(`carton${label}${h}`, () => {
    const w = 0.0725;
    const body = h * 0.78;
    const [a, top] = [w / 2, h - 0.018];
    const roof = once(`gable${h}`, () =>
      loft([rrect(a, a, 0.002, body, 0, 0, 1), rrect(a, 0.0022, 0.001, top, 0, 0, 1), rrect(a, 0.0022, 0.001, h, 0, 0, 1), rrect(a - 0.001, 0.0002, 0.0001, h, 0, 0, 1)].reverse()),
    );
    const slope = Math.atan2(top - body, a);
    return [
      { g: roundedBox(w, body, w, 0.0022, 2), at: [0, body / 2, 0], colour },
      { g: roof, colour },
      ...[0, 1, 2, 3].map((k): Part => {
        const t = (k * Math.PI) / 2;
        const d = w / 2 + 0.0003;
        return { g: flat(w - 0.004, body - 0.004), at: [Math.sin(t) * d, body / 2, Math.cos(t) * d], turn: [0, t, 0], label };
      }),
      {
        g: turned([[0.0145, 0], [0.0145, 0.003], [0.0125, 0.0036], [0.0125, 0.012], [0.0115, 0.013]], 6),
        at: [0, (body + top) / 2, a / 2],
        turn: [Math.PI / 2 - (Math.PI / 2 - slope), 0, 0],
        colour: cap,
        finish: "gloss",
      },
    ];
  });

export const yoghurt = () =>
  model("yoghurt", () => [
    { g: turned([[0.03, 0], [0.032, 0.002], [0.0385, 0.07], [0.0415, 0.071], [0.0415, 0.0735], [0.04, 0.0745]], 8), colour: "#f2eee6", finish: "gloss" },
    { g: band(0.0333, 0.006, 0.066, 5.6, 0.0391), label: "yoghurt" },
    /* the foil lid, with the tab that sticks out */
    { g: turned([[0.0418, 0.0742], [0.0418, 0.0752], [0.036, 0.0749], [0.034, 0.0756]], 8), colour: "#d9d6d2", finish: "metal" },
    { g: roundedBox(0.016, 0.0008, 0.014, 0.0003, 1), at: [0.028, 0.0742, 0.034], turn: [0.25, 0.7, 0], colour: "#d9d6d2", finish: "metal" },
  ]);

export const jar = (label: Label, inside: string, top: string, r = 0.036, h = 0.1) =>
  model(`jar${label}${r}${h}`, () => [
    { g: turned([[r - 0.006, 0], [r - 0.001, 0.002], [r, 0.007], [r, h * 0.7], [r - 0.003, h * 0.78], [r - 0.007, h * 0.82], [r - 0.007, h - 0.012]], 8), colour: inside, finish: "gloss" },
    { g: band(r + 0.0004, h * 0.14, h * 0.62, 3.4), label },
    lid(r - 0.004, h - 0.0135, top),
  ]);

/** Butter in folded paper: the ends show the folds. */
export const butter = () =>
  model("butter", () => [
    { g: roundedBox(0.125, 0.05, 0.068, 0.004, 3), at: [0, 0.025, 0], colour: "#ecd069" },
    { g: flat(0.117, 0.042), at: [0, 0.025, 0.0343], label: "butter" },
    { g: flat(0.117, 0.06), at: [0, 0.0503, 0], turn: [-Math.PI / 2, 0, 0], label: "butter" },
    ...[-1, 1].flatMap((s): Part[] => [
      { g: roundedBox(0.0012, 0.034, 0.05, 0.0005, 1), at: [s * 0.063, 0.026, 0], turn: [Math.PI / 4, 0, 0], scale: [1, 0.8, 0.8], colour: "#e2c55c" },
    ]),
  ]);

/** Brown cheese, cut, with its wrapper pushed back. */
export const brunost = () =>
  model("brunost", () => [
    { g: roundedBox(0.12, 0.062, 0.078, 0.003, 2), at: [0.012, 0.034, 0], colour: "#a4642e" },
    { g: roundedBox(0.086, 0.068, 0.084, 0.004, 3), at: [-0.022, 0.034, 0], colour: "#b3272d" },
    { g: flat(0.08, 0.06), at: [-0.022, 0.034, 0.0423], label: "brunost" },
    { g: flat(0.08, 0.078), at: [-0.022, 0.0683, 0], turn: [-Math.PI / 2, 0, 0], label: "brunost" },
    { g: roundedBox(0.005, 0.071, 0.088, 0.002, 2), at: [0.023, 0.035, 0], colour: "#d9d6cd", finish: "metal" },
  ]);

/** A pulp egg box: the lid keeps the shape of the eggs under it. */
export const eggBox = () =>
  model("eggs", () => {
    const [w, d] = [0.25, 0.105];
    const top = once("egg-lid", () =>
      surface(60, 26, (i, j) => {
        const [u, v] = [i / 60, 1 - j / 26];
        const [x, z] = [(u - 0.5) * w, (v - 0.5) * d];
        const rim = Math.min(1, Math.min(u, 1 - u) / 0.035, Math.min(v, 1 - v) / 0.08);
        const bump = Math.abs(Math.sin(u * 5 * Math.PI)) * Math.abs(Math.sin(v * 2 * Math.PI));
        const label = Math.abs(u - 0.5) < 0.31 && Math.abs(v - 0.5) < 0.3 ? 0.4 : 1;
        return [x * (1 - rim * 0.02), 0.036 + rim ** 0.6 * (0.022 + 0.012 * bump ** 0.5 * label) + noise(x * 700, z * 700) * 0.0003, z];
      }),
    );
    return [
      { g: top, colour: "#a8a294" },
      { g: roundedBox(w + 0.004, 0.004, d + 0.004, 0.0015, 2), at: [0, 0.0355, 0], colour: "#9d9788" },
      ...[-2, -1, 0, 1, 2].flatMap((x) =>
        [-0.5, 0.5].map((z): Part => ({
          g: turned([[0.016, 0], [0.018, 0.002], [0.0245, 0.034]], 5),
          at: [x * 0.0485, 0, z * 0.05],
          colour: "#9d9788",
        })),
      ),
      { g: flat(0.15, 0.052), at: [0, 0.0665, 0], turn: [-Math.PI / 2, 0, 0], label: "eggs" },
    ];
  });

/** A food box with a snap lid and dinner from yesterday in it. */
export const foodBox = (body = "#b9694a", lidColour = "#3f6c8e", tab = "#35607f") =>
  model(`food-box${body}${lidColour}`, () => [
    { g: plate(0.17, 0.12, 0.02, 0.055, 0.004, true), colour: body, finish: "gloss" },
    { g: plate(0.176, 0.126, 0.022, 0.012, 0.003, true), at: [0, 0.05, 0], colour: lidColour },
    { g: plate(0.14, 0.09, 0.016, 0.0022, 0.0015, true), at: [0, 0.062, 0], colour: lidColour },
    ...[-1, 1].map((s): Part => ({ g: roundedBox(0.006, 0.02, 0.05, 0.002, 2), at: [s * 0.0895, 0.05, 0], colour: tab })),
  ]);

/** A bottle from its own outline, with a cap and a label. */
export const bottle = (key: string, outline: [number, number][], glass: string, print: { label: Label; r: number; y: [number, number]; arc?: number }, cap: Part) =>
  model(key, () => [
    { g: turned(outline, 8), colour: glass, finish: "gloss" },
    { g: band(print.r + 0.0004, ...print.y, print.arc ?? 3.6), label: print.label },
    cap,
  ]);

export const water = () =>
  bottle("water", [[0.028, 0], [0.034, 0.003], [0.036, 0.012], [0.0345, 0.03], [0.036, 0.045], [0.036, 0.15], [0.034, 0.17], [0.026, 0.2], [0.0155, 0.226], [0.0135, 0.236], [0.0135, 0.25]], "#8fb9c6", { label: "water", r: 0.036, y: [0.055, 0.145] }, screw(0.247, 0.0148, "#2a6278"));
export const beer = () =>
  bottle("beer", [[0.026, 0], [0.03, 0.003], [0.0305, 0.01], [0.0305, 0.115], [0.028, 0.133], [0.018, 0.155], [0.0135, 0.175], [0.0125, 0.212], [0.0138, 0.214], [0.0138, 0.222]], "#4a2a12", { label: "beer", r: 0.0305, y: [0.03, 0.1] }, { g: turned([[0.0158, 0], [0.0152, 0.005], [0.0125, 0.0068]], 8), at: [0, 0.219, 0], colour: "#c0a04c", finish: "metal" });
export const ketchup = () =>
  bottle("ketchup", [[0.021, 0], [0.0225, 0.022], [0.031, 0.028], [0.033, 0.04], [0.0335, 0.11], [0.03, 0.155], [0.022, 0.178], [0.016, 0.184]], "#b3261b", { label: "ketchup", r: 0.0338, y: [0.045, 0.125], arc: 2.4 }, screw(0, 0.0245, "#f2efe8", 0.024));
export const wine = () =>
  bottle("wine", [[0.03, 0], [0.036, 0.003], [0.0375, 0.01], [0.0375, 0.18], [0.034, 0.2], [0.02, 0.222], [0.0145, 0.24], [0.0138, 0.29]], "#22341f", { label: "wine", r: 0.0375, y: [0.06, 0.15] }, { g: turned([[0.0152, 0], [0.0155, 0.046], [0.0142, 0.049]], 6), at: [0, 0.252, 0], colour: "#7c1f2c", finish: "metal" });

/** A tube stood on its cap. */
export const tube = (label: Label = "caviar", colour = "#2b6fb0") =>
  model(`tube${label}`, () => {
    const body = once("tube-body", () => {
      const rings: V3[][] = [];
      for (const [t, y] of [[0, 0.165], [0.05, 0.16], [0.3, 0.13], [0.65, 0.08], [1, 0.03]] as const)
        rings.push(rrect(0.026 - 0.004 * t, 0.0012 + 0.021 * Math.sqrt(t), 0.0011 + 0.0205 * Math.sqrt(t), y, 0, 0, 5));
      rings.push(rrect(0.01, 0.01, 0.0099, 0.022, 0, 0, 5));
      return loft(rings);
    });
    const face = once("tube-face", () =>
      surface(8, 6, (i, j) => {
        const v = j / 6;
        const t = 1 - v;
        const s = (i / 8 - 0.5) * 2;
        const half = (0.0012 + 0.021 * Math.sqrt(Math.min(1, t * 0.75 + 0.18))) * Math.sqrt(1 - s * s * 0.35) + 0.0022;
        return [s * 0.0175, 0.045 + v * 0.09, half];
      }),
    );
    return [
      { g: body, colour, finish: "gloss" },
      { g: face, label },
      { g: roundedBox(0.053, 0.008, 0.004, 0.001, 2), at: [0, 0.163, 0], colour: "#c9ccce", finish: "metal" },
      screw(0, 0.0155, "#f2efe8", 0.024),
    ];
  });

export const cucumber = () =>
  model("cucumber", () => [
    {
      g: once("cucumber", () => bar(Array.from({ length: 14 }, (_, i): V3 => { const t = i / 13; return [(t - 0.5) * 0.24, 0.022 + 0.006 * Math.sin(t * Math.PI), 0.01 * Math.sin(t * 2.6)]; }), (t) => 0.021 * Math.min(1, 0.45 + Math.sqrt(Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t)))) * 0.7) + 0.0006 * Math.sin(t * 60), 14)),
      colour: "#3c6a2c",
      finish: "gloss",
    },
  ]);

export const pepper = (colour: string) =>
  model(`pepper${colour}`, () => [
    {
      g: once("pepper", () =>
        surface(30, 14, (i, j) => {
          const a = (i / 30) * Math.PI * 2;
          const t = j / 14;
          const lobes = 1 + 0.11 * Math.sqrt(Math.abs(Math.cos(a * 2)));
          const r = 0.037 * Math.sin(Math.PI * t) ** 0.55 * lobes * (1 - 0.16 * t);
          const y = 0.085 * (1 - t) - (t < 0.14 ? (0.14 - t) * 0.1 : 0);
          return [Math.cos(a) * r, y + (t > 0.85 ? 0.006 * Math.abs(Math.sin(a * 2)) : 0), Math.sin(a) * r];
        }),
      ),
      colour,
      finish: "gloss",
    },
    { g: once("pepper-stalk", () => bar([[0, 0.07, 0], [0.001, 0.084, 0], [0.006, 0.098, 0.002]], (t) => 0.0065 - 0.0025 * t, 7)), colour: "#54702f" },
  ]);

export const carrots = () =>
  model("carrots", () =>
    [0, 1, 2, 3].flatMap((k): Part[] => {
      const turn: V3 = [0, (k - 1.5) * 0.13, 0];
      const at: V3 = [(k - 1.5) * 0.028, 0.014 + (k % 2) * 0.012, 0];
      return [
        { g: once("carrot", () => lathe([[0, 0.085], [0.006, 0.0845], [0.0125, 0.08], [0.0145, 0.07], [0.0138, 0.05], [0.014, 0.047], [0.011, 0], [0.0112, -0.003], [0.007, -0.05], [0.003, -0.08], [0, -0.088]], 14, "z")), at, turn, colour: k % 2 ? "#d8752a" : "#e0822f" },
        { g: once("carrot-top", () => lathe([[0, 0.096], [0.0035, 0.095], [0.005, 0.083], [0, 0.082]], 8, "z")), at, turn, colour: "#6d8a3a" },
      ];
    }),
  );

/** A head of lettuce: cupped leaves with a wavy edge, the outer ones lower. */
export const lettuce = () =>
  model("lettuce", () =>
    Array.from({ length: 15 }, (_, k): Part => {
      const ring = k < 7 ? 0 : k < 12 ? 1 : 2;
      const lean = [0.95, 0.55, 0.2][ring];
      return {
        g: once(`leaf${ring}`, () =>
          surface(12, 9, (i, j) => {
            const [s, t] = [(i / 12 - 0.5) * 2, j / 9];
            const w = 0.05 * Math.sin(Math.PI * Math.min(0.82, 0.16 + t * 0.72));
            const frill = t ** 2 * 0.006 * Math.sin(s * 11 + ring);
            const curl = 0.075 * t;
            return [s * w, 0.004 + curl * Math.cos(lean * t) + s * s * 0.012, 0.018 * (3 - ring) * 0.4 + curl * Math.sin(lean * (0.4 + t * 0.8)) - s * s * w * 0.55 + frill];
          }),
        ),
        turn: [0, k * 2.4 + ring, 0],
        colour: ["#5e8a35", "#7da347", "#a5bf62"][ring],
      };
    }),
  );
