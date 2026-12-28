import { roundedBox } from "@/components/scene/RoundedBox";
import { noise, once, surface, sweep as bar } from "../furniture/geo";
import { turned } from "../furniture/parts";
import { model, type Part } from "./build";
import type { Label } from "./labels";
import { band, flat } from "./shapes";

/** Dry goods, frozen goods and the boxes and bags they come in. */

/** A printed carton, laid out standing: front and back, and the two flaps on its top. */
export const pack = (label: Label, colour: string, w: number, h: number, d: number) =>
  model(`pack${label}${w},${h},${d}`, () => [
    { g: roundedBox(w, h, d, 0.0016, 1), at: [0, h / 2, 0], colour },
    { g: flat(w - 0.003, h - 0.003), at: [0, h / 2, d / 2 + 0.0003], label },
    { g: flat(w - 0.003, h - 0.003), at: [0, h / 2, -d / 2 - 0.0003], turn: [0, Math.PI, 0], label },
    { g: roundedBox(w - 0.002, 0.0012, d * 0.62, 0.0005, 1), at: [0, h + 0.0004, d * 0.18], turn: [0.03, 0, 0], colour },
  ]);

/** A filled bag with a flat seal at each end. `stand` gives it a base instead of a lower seal. */
export const pouch = (label: Label | null, colour: string, w: number, h: number, d: number, stand = false) =>
  model(`pouch${label}${colour}${w},${h},${d}`, () => {
    const [nu, nv] = [18, 22];
    const side = (z: 1 | -1) =>
      once(`pouch${w},${h},${d},${stand},${z}`, () =>
        surface(nu, nv, (i, j) => {
          const [s, t] = [((i / nu) * 2 - 1) * z, j / nv];
          const top = Math.min(1, Math.max(0, (0.93 - t) / 0.3));
          const low = stand ? 1 : Math.min(1, Math.max(0, (t - 0.07) / 0.3));
          const full = Math.sqrt(Math.sin((top * Math.PI) / 2) * Math.sin((low * Math.PI) / 2));
          const crease = noise(s * 5 + z, t * 6, w * 90) * 0.0035 * full + noise(s * 14, t * 3, 7) * 0.0016 * (1 - full);
          const depth = (d / 2) * full * (1 - Math.abs(s) ** 3.2) ** 0.6 + 0.0006;
          return [s * (w / 2) * (1 - 0.07 * full), t * h, z * (depth + crease)];
        }),
      );
    const parts: Part[] = [
      label ? { g: side(1), label, finish: "gloss" } : { g: side(1), colour },
      { g: side(-1), colour, finish: label ? "gloss" : "matt" },
    ];
    if (stand) parts.push({ g: roundedBox(w * 0.9, 0.003, d * 0.8, 0.0014, 1), at: [0, 0.002, 0], colour });
    return parts;
  });

export const iceCream = () =>
  model("ice-cream", () => [
    { g: turned([[0.066, 0], [0.068, 0.002], [0.078, 0.095], [0.081, 0.097]], 9), colour: "#e9d9b4" },
    { g: band(0.0696, 0.008, 0.09, 5.4, 0.0782), label: "icecream" },
    { g: turned([[0.0825, 0.092], [0.083, 0.105], [0.0815, 0.108], [0.077, 0.108], [0.075, 0.105]], 9), colour: "#5c3a24", finish: "gloss" },
  ]);

/** A tin with its beads and rolled rims. */
export const tin = (label: Label) =>
  model(`tin${label}`, () => [
    { g: turned([[0.0365, 0], [0.0378, 0.001], [0.0378, 0.004], [0.0365, 0.005], [0.0365, 0.104], [0.0378, 0.105], [0.0378, 0.108], [0.036, 0.109], [0.0345, 0.106], [0.026, 0.106], [0.025, 0.1068]], 8), colour: "#c3c6c6", finish: "metal" },
    { g: band(0.0369, 0.008, 0.101, 5.9), label },
    { g: once("tin-ring", () => bar(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * 0.009, 0.108, 0.012 + Math.sin(a) * 0.011]; }), 0.0012, 5)), colour: "#aeb2b2", finish: "metal" },
  ]);

/** A small glass spice jar: the spice shows above and below the label. */
export const spice = (inside: string) =>
  model(`spice${inside}`, () => [
    { g: turned([[0.0195, 0], [0.0215, 0.002], [0.0215, 0.064], [0.0175, 0.072], [0.0175, 0.078]], 6), colour: inside, finish: "gloss" },
    { g: band(0.0219, 0.014, 0.05, 3.6), label: "spice" },
    { g: turned([[0.0205, 0.074], [0.0205, 0.092], [0.019, 0.094]], 6), colour: "#26282a", finish: "gloss" },
  ]);

/** A cardboard box closed with tape, its flaps not quite level. */
export const cardboard = (w: number, h: number, d: number, label: Label | null = "marker") =>
  model(`cardboard${w},${h},${d}${label}`, () => [
    { g: roundedBox(w, h, d, 0.002, 1), at: [0, h / 2, 0], colour: "#b8935f" },
    ...[-1, 1].map((s): Part => ({ g: roundedBox(w, 0.003, d / 2 - 0.002, 0.001, 1), at: [0, h + 0.003, (s * d) / 4], turn: [s * 0.022, 0, 0], colour: s > 0 ? "#bf9a66" : "#b28c58" })),
    { g: roundedBox(0.048, 0.0012, d + 0.002, 0.0004, 1), at: [0, h + 0.0062, 0], turn: [0, Math.PI / 2, 0], scale: [1, 1, w / d], colour: "#cbb283", finish: "gloss" },
    ...[-1, 1].map((s): Part => ({ g: roundedBox(0.0012, h * 0.3, 0.048, 0.0004, 1), at: [s * (w / 2 + 0.0006), h * 0.86, 0], colour: "#cbb283", finish: "gloss" })),
    /* the hand hole */
    ...[-1, 1].map((s): Part => ({ g: roundedBox(0.001, 0.022, 0.07, 0.0004, 1), at: [s * (w / 2 + 0.0008), h * 0.55, 0], colour: "#33261a" })),
    ...(label ? [{ g: flat(w * 0.7, h * 0.5), at: [0, h * 0.48, d / 2 + 0.0004], label } as Part] : []),
  ]);

/** A shoe box: its lid laps over the sides. */
export const shoeBox = (colour: string, lidColour: string) =>
  model(`shoebox${colour}`, () => [
    { g: roundedBox(0.19, 0.105, 0.3, 0.0015, 1), at: [0, 0.0525, 0], colour },
    { g: roundedBox(0.196, 0.032, 0.306, 0.002, 1), at: [0, 0.099, 0], colour: lidColour },
    { g: flat(0.085, 0.05), at: [0.035, 0.05, 0.1504], label: "shoes" },
  ]);

/** Wicker: canes over and under the uprights, which is the whole surface. */
export const basket = (w: number, h: number, d: number, colour: string, lidded = false) =>
  model(`basket${w},${h},${d}`, () => {
    const [nu, nv] = [112, Math.round(h / 0.007) * 2];
    const R = 0.045;
    const [ex, ez] = [w / 2 - R, d / 2 - R];
    const round = 4 * (ex + ez) + 2 * Math.PI * R;
    /** A point and its outward direction at `q` of the way round. */
    const around = (q: number) => {
      let p = (((q % 1) + 1) % 1) * round;
      const legs: [number, number, number][] = [[2 * ez, 0, 1], [2 * ex, 1, 1], [2 * ez, 2, 1], [2 * ex, 3, 1]];
      const quarter = (Math.PI / 2) * R;
      for (const [len, k] of legs) {
        const a = (k * Math.PI) / 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [sx, sz] = [[1, -1], [1, 1], [-1, 1], [-1, -1]][k];
        const [nx, nz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][k];
        if (p < len) {
          const t = p / len;
          return [sx * ex + (nx * ex - sx * ex) * t + c * R, sz * ez + (nz * ez - sz * ez) * t + s * R, c, s];
        }
        p -= len;
        if (p < quarter) {
          const b = a + p / R;
          return [nx * ex + Math.cos(b) * R, nz * ez + Math.sin(b) * R, Math.cos(b), Math.sin(b)];
        }
        p -= quarter;
      }
      return [ex + R, -ez, 1, 0];
    };
    const wall = once(`wicker${w},${h},${d}`, () =>
      surface(nu, nv, (i, j) => {
        const [x, z, cx, cz] = around(i / nu);
        const row = Math.floor(j / 2);
        const out = 0.0026 * Math.cos((i * Math.PI) / 2 + row * Math.PI) * (j % 2) + (j % 2 ? 0.0012 : -0.0012) - 0.012 * (1 - j / nv);
        return [x + cx * out, (j / nv) * h, z + cz * out];
      }),
    );
    const rope = (y: number, r: number): Part => ({
      g: once(`rim${w},${d},${y},${r}`, () => bar(Array.from({ length: 65 }, (_, i) => { const [x, z] = around(i / 64); return [x, y, z]; }), r, 7)),
      colour,
    });
    const parts: Part[] = [{ g: wall, colour }, rope(h, 0.006), { g: roundedBox(w - 0.03, 0.004, d - 0.03, 0.001, 1), at: [0, 0.004, 0], colour: "#6b5133" }];
    if (lidded)
      parts.push(
        { g: roundedBox(w, 0.012, d, 0.005, 3), at: [0, h + 0.01, 0], colour },
        ...Array.from({ length: 13 }, (_, i): Part => ({ g: roundedBox(w - 0.012, 0.004, 0.008, 0.0018, 1), at: [0, h + 0.017, (i / 12 - 0.5) * (d - 0.03)], colour: i % 2 ? "#a58352" : "#8f6e42" })),
        ...[-0.28, 0.28].map((x): Part => ({ g: roundedBox(0.02, 0.06, 0.004, 0.0015, 1), at: [x * w, h - 0.008, d / 2 + 0.005], colour: "#5a3420" })),
        { g: once(`grip${w}`, () => bar(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * w * 0.17, h * 0.72 + Math.sin(a) * 0.028, d / 2 + 0.006 + Math.sin(a) * 0.008]; }), 0.005, 7)), colour: "#5a3420" },
      );
    return parts;
  });
