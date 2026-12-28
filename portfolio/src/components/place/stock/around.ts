import { roundedBox } from "@/components/scene/RoundedBox";
import { once, sweep as bar, type V3 } from "../furniture/geo";
import { plate, turned } from "../furniture/parts";
import { model, type Part } from "./build";
import { basket } from "./dry";
import { linen, pump, soapBar, toiletRoll } from "./house";
import { flat, folded, hollow } from "./shapes";
import type { Placed } from "./Stock";
import { mugModel } from "./ware";

/** What stands out in the open: the worktop, the coffee table, the shower and the storage boxes. */

const BLACK = { colour: "#1b1c1e", finish: "gloss" as const };
const STEEL = { colour: "#b9bcbc", finish: "metal" as const };

/* ------------------------------------------------------------- worktop */

/** A filter machine: tank on the left, jug under the funnel on the right. */
const coffeeMaker = () =>
  model("coffee-maker", () => [
    { g: roundedBox(0.25, 0.028, 0.16, 0.008, 3), at: [0, 0.018, 0], ...STEEL },
    { g: roundedBox(0.23, 0.006, 0.14, 0.002, 1), at: [0, 0.003, 0], ...BLACK },
    { g: roundedBox(0.075, 0.19, 0.125, 0.008, 3), at: [-0.08, 0.122, 0], ...STEEL },
    { g: roundedBox(0.073, 0.115, 0.121, 0.01, 3), at: [-0.08, 0.272, 0], colour: "#65747a", finish: "gloss" },
    { g: roundedBox(0.08, 0.012, 0.128, 0.004, 2), at: [-0.08, 0.334, 0], ...BLACK },
    { g: once("brew-arm", () => bar([[-0.08, 0.338, 0], [-0.07, 0.352, 0], [-0.04, 0.358, 0], [0.03, 0.356, 0], [0.047, 0.348, 0], [0.05, 0.325, 0]], 0.0065, 8)), ...STEEL },
    { g: turned([[0.02, 0], [0.026, 0.004], [0.054, 0.082], [0.057, 0.086], [0.057, 0.094], [0.05, 0.098], [0.012, 0.102]], 8), at: [0.05, 0.224, 0], ...BLACK },
    { g: roundedBox(0.05, 0.012, 0.05, 0.004, 2), at: [-0.022, 0.3, 0], ...BLACK },
    { g: turned([[0.06, 0], [0.06, 0.004], [0.05, 0.005]], 8), at: [0.05, 0.032, 0], ...BLACK },
    /* the jug, half full */
    { g: turned([[0.05, 0], [0.057, 0.005], [0.06, 0.02], [0.06, 0.062]], 9), at: [0.05, 0.037, 0], colour: "#25130c", finish: "gloss" },
    { g: turned([[0.06, 0.062], [0.057, 0.092], [0.046, 0.122], [0.045, 0.128]], 9), at: [0.05, 0.037, 0], colour: "#7d868a", finish: "gloss" },
    { g: turned([[0.0465, 0.124], [0.048, 0.127], [0.048, 0.138], [0.043, 0.142], [0.012, 0.145]], 8), at: [0.05, 0.037, 0], ...BLACK },
    { g: once("jug-ear", () => bar([[0.05, 0.168, 0.045], [0.05, 0.168, 0.078], [0.05, 0.156, 0.092], [0.05, 0.1, 0.09], [0.05, 0.078, 0.076], [0.05, 0.078, 0.058]], 0.0062, 8)), ...BLACK },
    { g: roundedBox(0.022, 0.012, 0.004, 0.0015, 1), at: [-0.08, 0.019, 0.0805], colour: "#b3342b", finish: "gloss" },
  ]);

/** Five knives in a block that leans out from the wall. */
const knifeBlock = () =>
  model("knife-block", () => {
    const lean = 0.34;
    const on = (x: number, y: number, z: number): V3 => [x, 0.115 + y * Math.cos(lean) - z * Math.sin(lean), y * Math.sin(lean) + z * Math.cos(lean)];
    const turn: V3 = [lean, 0, 0];
    return [
      { g: roundedBox(0.105, 0.2, 0.09, 0.006, 3), at: on(0, 0, 0), turn, colour: "#7a5230" },
      { g: roundedBox(0.103, 0.045, 0.12, 0.005, 2), at: [0, 0.0225, 0.004], colour: "#6d4829" },
      ...([[-0.034, 0.022, 0.1], [0, 0.022, 0.11], [0.034, 0.022, 0.095], [-0.02, -0.02, 0.08], [0.02, -0.02, 0.085]] as const).flatMap(([x, z, l]): Part[] => [
        { g: roundedBox(0.0155, 0.012, 0.0235, 0.002, 1), at: on(x, 0.105, z), turn, ...STEEL },
        { g: roundedBox(0.0165, l, 0.0245, 0.006, 3), at: on(x, 0.111 + l / 2, z), turn, ...BLACK },
        ...[0.25, 0.5, 0.75].map((t): Part => ({ g: roundedBox(0.0172, 0.004, 0.004, 0.0015, 1), at: on(x, 0.111 + l * t, z), turn, ...STEEL })),
      ]),
    ];
  });

/** Two boards that lean on the wall, which is at z 0. */
const boards = () =>
  model("boards", () => {
    const lean = 0.15;
    const board = (w: number, h: number, t: number, x: number, z: number, colour: string, groove: string): Part[] => {
      const on = (y: number, out: number): V3 => [x, y * Math.cos(lean) + 0.002, z - y * Math.sin(lean) + out * Math.cos(lean)];
      const turn: V3 = [Math.PI / 2 - lean, 0, 0];
      return [
        { g: plate(w, h, 0.028, t, 0.003, true), at: on(h / 2, 0), turn, colour },
        { g: plate(w * 0.32, 0.024, 0.0115, 0.0008, 0.0003, true), at: on(h - 0.034, t), turn, colour: groove },
      ];
    };
    return [...board(0.27, 0.37, 0.018, -0.02, 0.07, "#a87a48", "#3a2614"), ...board(0.19, 0.27, 0.014, 0.05, 0.092, "#6f4527", "#24160c")];
  });

const dishCloth = () =>
  model("dish-cloth", () => [
    ...folded(0.2, 0.14, 0.007, 3, "#ddd6c6", 5),
    ...[-0.075, -0.063, 0.069].map((x): Part => ({ g: roundedBox(0.006, 0.0008, 0.128, 0.0003, 1), at: [x, 0.0222, 0], colour: "#5b7a6e" })),
  ]);

/** Between the sink and the hob. Origin at the wall, local +z out over the worktop. */
export const WORKTOP: Placed[] = [
  { model: boards(), at: [-0.18, 0, 0] },
  { model: knifeBlock(), at: [0.01, 0, 0.11] },
  { model: coffeeMaker(), at: [0.2, 0, 0.14], turn: [0, -0.06, 0] },
  { model: dishCloth(), at: [-0.2, 0, 0.36], turn: [0, 0.12, 0] },
];

/* -------------------------------------------------------- coffee table */

const picturebook = () =>
  model("picture-book", () => {
    const [w, d, t] = [0.21, 0.28, 0.024];
    const cover = "#33483f";
    return [
      { g: roundedBox(w, 0.003, d, 0.0012, 1), at: [0, 0.0015, 0], colour: cover },
      { g: roundedBox(w - 0.008, t - 0.006, d - 0.01, 0.001, 1), at: [0, t / 2, 0], colour: "#e2d8c2" },
      { g: roundedBox(w, 0.003, d, 0.0012, 1), at: [0, t - 0.0015, 0], colour: cover },
      { g: roundedBox(0.005, t, d, 0.002, 2), at: [-w / 2, t / 2, 0], colour: cover },
      { g: flat(w - 0.012, d - 0.004), at: [0.003, t + 0.0004, 0], turn: [-Math.PI / 2, 0, 0], label: "mountains" },
    ];
  });

/** A candle that has burned before, in a stoneware dish. */
const candle = () =>
  model("candle", () => [
    { g: hollow([[0.04, 0], [0.046, 0.003], [0.055, 0.018], [0.056, 0.024]], 0.004, 0.006, 9), colour: "#5d6a63", finish: "gloss" },
    { g: turned([[0.033, 0.006], [0.0345, 0.008], [0.0345, 0.078], [0.033, 0.082], [0.028, 0.0815], [0.018, 0.075], [0.004, 0.073]], 9), colour: "#e9dfc8" },
    { g: once("wick", () => bar([[0, 0.072, 0], [0.0004, 0.08, 0], [0.002, 0.086, 0]], 0.0011, 5)), colour: "#1d1815" },
  ]);

const coffee = () => model("coffee", () => [{ g: turned([[0.0383, 0], [0.002, 0.0002]], 9), colour: "#2b170d", finish: "gloss" }]);

/** Origin at the middle of the table top, long side along z, the sofa towards +x. */
export const COFFEE_TABLE_STOCK: Placed[] = [
  { model: picturebook(), at: [-0.01, 0, -0.06], turn: [0, Math.PI / 2 + 0.16, 0] },
  { model: mugModel("#b9a78c"), at: [0.07, 0, 0.21], turn: [0, 0.7, 0] },
  { model: coffee(), at: [0.07, 0.072, 0.21] },
  { model: candle(), at: [-0.04, 0, -0.33] },
];

/* ------------------------------------------------------------ bathroom */

const showerShelf = () =>
  model("shower-shelf", () => [
    { g: roundedBox(0.3, 0.006, 0.105, 0.002, 1), at: [0, -0.003, 0.0665], ...BLACK },
    { g: once("shelf-rail", () => bar([[-0.146, 0.03, 0.014], [-0.146, 0.03, 0.108], [-0.138, 0.03, 0.116], [0.138, 0.03, 0.116], [0.146, 0.03, 0.108], [0.146, 0.03, 0.014]], 0.0032, 7)), ...BLACK },
    ...[-0.13, 0.13].map((x): Part => ({ g: roundedBox(0.005, 0.034, 0.005, 0.0015, 1), at: [x, 0.014, 0.116], ...BLACK })),
  ]);

/** Origin on the wall, at the height of the shelf. */
export const SHOWER_SHELF: Placed[] = [
  { model: showerShelf(), at: [0, 0, 0] },
  { model: pump("#8a5a2c"), at: [-0.1, 0, 0.066], turn: [0, 0.25, 0] },
  { model: pump("#3f5d52", "lotion"), at: [-0.025, 0, 0.064], turn: [0, -0.2, 0] },
  { model: soapBar(), at: [0.085, 0, 0.066], turn: [0, 0.12, 0] },
];

const rollHolder = () =>
  model("roll-holder", () => [
    { g: turned([[0.024, 0], [0.024, 0.006], [0.021, 0.008], [0.004, 0.008]], 8), at: [-0.066, 0, 0.012], turn: [Math.PI / 2, 0, 0], ...BLACK },
    { g: once("roll-arm", () => bar([[-0.066, 0, 0.014], [-0.066, 0, 0.066], [-0.062, 0, 0.074], [-0.054, 0, 0.078], [0.062, 0, 0.078]], 0.0062, 9)), ...BLACK },
    /* the sheet that hangs down */
    { g: roundedBox(0.097, 0.075, 0.0012, 0.0005, 1), at: [0, -0.05, 0.1175], turn: [0.05, 0, 0], colour: "#f1eee7" },
  ]);

/** Origin on the wall, at the height of the arm. The core rests on the arm, so the roll hangs a little lower. */
export const TOILET_ROLL: Placed[] = [
  { model: rollHolder(), at: [0, 0, 0] },
  { model: toiletRoll(), at: [0.05, -0.013, 0.078], turn: [0, 0, Math.PI / 2] },
];

export const HAND_SOAP: Placed[] = [{ model: pump("#dcd8cc", "handsoap"), at: [0, 0, 0], turn: [0, 0.35, 0] }];

/* ------------------------------------------------------------- storage */

/** A paper-covered box with a lid that laps over it and a card in a steel holder. */
export const lidBox = (w: number, h: number, d: number, colour: string, lid = colour) =>
  model(`lidbox${w},${h},${d}${colour}`, () => {
    const cap = Math.min(0.05, h * 0.3);
    const y = (h - cap) * 0.52;
    return [
      { g: roundedBox(w - 0.006, h - 0.004, d - 0.006, 0.002, 1), at: [0, h / 2 - 0.002, 0], colour },
      { g: roundedBox(w, cap, d, 0.003, 2), at: [0, h - cap / 2, 0], colour: lid },
      { g: roundedBox(0.066, 0.036, 0.003, 0.0014, 1), at: [0, y, d / 2 - 0.002], ...STEEL },
      { g: roundedBox(0.056, 0.026, 0.001, 0.0004, 1), at: [0, y + 0.001, d / 2 + 0.0002], colour: "#efe7d4" },
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): Part => ({ g: roundedBox(0.014, 0.014, 0.014, 0.003, 1), at: [sx * (w / 2 - 0.0065), 0.007, sz * (d / 2 - 0.0065)], ...STEEL }))),
    ];
  });

/** An open basket with folded cloth that comes up over its edge. */
export const openBasket = (w: number, h: number, d: number, at: V3): Placed[] => [
  { model: basket(w, h, d, "#97743f"), at },
  { model: linen(w - 0.09, d - 0.07, 0.026, 3, ["#6b3f3a", "#c9bfa9", "#4d5f58"]), at: [at[0] - 0.004, at[1] + h - 0.195, at[2]], turn: [0, 0.03, 0] },
];
