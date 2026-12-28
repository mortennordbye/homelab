/** What is printed on the household stock. Made-up products: never a real brand,
 *  a real logo or a copy of a real package. Drawn in a square cell and spread over the part. */

type Draw = (g: CanvasRenderingContext2D, s: number) => void;

const fill = (g: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
};

/** A word across `width` of the cell, stretched for a part that is not square by `squeeze`. */
function word(g: CanvasRenderingContext2D, s: number, text: string, y: number, size: number, colour: string, squeeze = 1, weight = 700) {
  if (!text) return;
  g.save();
  g.translate(s / 2, y * s);
  g.scale(squeeze, 1);
  g.fillStyle = colour;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${weight} ${size * s}px ui-sans-serif, system-ui, sans-serif`;
  const fit = Math.min(1, (0.92 * s) / (g.measureText(text).width * squeeze));
  g.scale(fit, fit);
  g.fillText(text, 0, 0);
  g.restore();
}

const dot = (g: CanvasRenderingContext2D, s: number, x: number, y: number, rx: number, ry: number, colour: string, turn = 0) => {
  g.fillStyle = colour;
  g.beginPath();
  g.ellipse(x * s, y * s, rx * s, ry * s, turn, 0, Math.PI * 2);
  g.fill();
};

/** Small print, as lines. */
const lines = (g: CanvasRenderingContext2D, s: number, x: number, y: number, w: number, n: number, colour: string) => {
  for (let i = 0; i < n; i++) fill(g, colour, x * s, (y + i * 0.035) * s, w * s * (i === n - 1 ? 0.6 : 1), 0.013 * s);
};

/** A name on a band, with a line under it. `squeeze` is the part's height over its width. */
const plain =
  (ground: string, band: string, ink: string, title: string, sub: string, squeeze: number, picture?: Draw): Draw =>
  (g, s) => {
    fill(g, ground, 0, 0, s, s);
    fill(g, band, 0, 0.12 * s, s, 0.34 * s);
    word(g, s, title, 0.27, Math.min(0.24, 0.3 / squeeze), ink, squeeze, 800);
    word(g, s, sub, 0.4, Math.min(0.09, 0.12 / squeeze), ink, squeeze, 500);
    picture?.(g, s);
  };

/** Scattered dots: peas, berries, oats. */
const scatter =
  (n: number, rx: number, ry: number, colours: string[], from = 0.55): Draw =>
  (g, s) => {
    for (let i = 0; i < n; i++) {
      const f = (k: number) => { const v = Math.sin(i * 12.99 + k * 78.2) * 43758.5; return v - Math.floor(v); };
      dot(g, s, 0.1 + f(1) * 0.8, from + f(2) * (0.93 - from), rx, ry, colours[i % colours.length], f(3) * 3);
    }
  };

/** Pen on cardboard. */
const handwritten =
  (text: string): Draw =>
  (g, s) => {
    fill(g, "#b8935f", 0, 0, s, s);
    word(g, s, text, 0.45, 0.2, "#33261a", 0.75, 600);
    fill(g, "#33261a", 0.2 * s, 0.6 * s, 0.6 * s, 0.012 * s);
  };

export const LABELS = {
  peas: plain("#3f7a3c", "#f2f1e6", "#2c5a2b", "ERTER", "dypfryst", 1.25, scatter(46, 0.045, 0.036, ["#7fb04a", "#6a9c3c", "#93c25c"])),
  berries: plain("#4a2c5e", "#f2ecf2", "#4a2c5e", "BLÅBÆR", "norske", 1.25, scatter(46, 0.045, 0.036, ["#2c3560", "#3a4678", "#232a4c"])),
  pizza: (g, s) => {
    fill(g, "#a8342a", 0, 0, s, s);
    dot(g, s, 0.5, 0.6, 0.35, 0.35, "#c98d4a");
    dot(g, s, 0.5, 0.6, 0.31, 0.31, "#e6b955");
    for (const [x, y] of [[0.38, 0.5], [0.6, 0.45], [0.66, 0.66], [0.46, 0.74], [0.5, 0.58], [0.3, 0.64]]) dot(g, s, x, y, 0.05, 0.05, "#9c2f22");
    for (const [x, y] of [[0.5, 0.42], [0.4, 0.63], [0.62, 0.56], [0.57, 0.8]]) dot(g, s, x, y, 0.035, 0.016, "#48702f", x * 9);
    word(g, s, "PIZZA", 0.13, 0.2, "#f7e8c8", 1, 800);
  },
  fish: plain("#2b5f8c", "#f4c84a", "#1f4668", "FISKEPINNER", "12 stk", 0.62, (g, s) => {
    for (const x of [0.22, 0.42, 0.62]) fill(g, "#d08a35", x * s, 0.58 * s, 0.15 * s, 0.3 * s);
  }),
  icecream: plain("#e9d9b4", "#5c3a24", "#f6ead0", "VANILJEIS", "2 liter", 0.4, scatter(9, 0.05, 0.11, ["#fbf4e0", "#f5e9c6"], 0.6)),
  pasta: plain("#24508a", "#f1ead8", "#24508a", "PASTA", "penne", 1.5, scatter(40, 0.06, 0.017, ["#e3b95c", "#d4a546", "#eecb7a"])),
  flour: plain("#efe8d8", "#b0473a", "#fbf6ea", "HVETEMEL", "1 kg", 1.4, (g, s) => {
    g.strokeStyle = "#c39a4c";
    g.lineWidth = 0.018 * s;
    for (const k of [-1, 0, 1]) {
      g.beginPath();
      g.moveTo(0.5 * s, 0.92 * s);
      g.quadraticCurveTo((0.5 + k * 0.06) * s, 0.75 * s, (0.5 + k * 0.2) * s, 0.6 * s);
      g.stroke();
      for (let i = 0; i < 4; i++) dot(g, s, 0.5 + k * (0.1 + i * 0.03), 0.72 - i * 0.035, 0.03, 0.013, "#d2ab5a", k + 0.6);
    }
  }),
  oats: plain("#d9b67c", "#4c6b3c", "#f6efdc", "HAVREGRYN", "store", 1.4, scatter(50, 0.03, 0.013, ["#f0dfb8", "#e6cf9e"])),
  coffee: plain("#33231b", "#c08a3e", "#2a1b13", "KAFFE", "filtermalt", 1.5, scatter(16, 0.045, 0.022, ["#6b4327", "#7c5030"])),
  tea: plain("#2f5c58", "#efe6cf", "#2f5c58", "TE", "20 poser", 0.6),
  crisp: plain("#c99a4e", "#f5ecd6", "#7a4c1e", "KNEKKEBRØD", "rug", 0.7, scatter(30, 0.012, 0.018, ["#8f6428", "#a87832"])),
  tomato: plain("#b2352a", "#f6efdc", "#8d2219", "TOMATER", "hakkede", 0.45, scatter(7, 0.06, 0.13, ["#d8503a", "#c4402e"], 0.66)),
  spice: plain("#efe6d2", "#5b3a25", "#f4ead2", "KRYDDER", "malt", 0.7),
  soap: plain("#d8e6c8", "#4d8a4a", "#f3f8ea", "OPPVASK", "sitron", 1, scatter(5, 0.07, 0.07, ["#ecd44e", "#f3e07a"], 0.68)),
  spray: plain("#e7edf2", "#3272a8", "#f4f9fc", "KJØKKEN", "spray", 1),
  toothpaste: plain("#f1f4f4", "#2c8f8a", "#f3fbfa", "TANNKREM", "mint", 2),
  plaster: plain("#e9d2b0", "#b5463c", "#fbf0e0", "PLASTER", "20 stk", 0.7),
  cream: plain("#eef0ea", "#7fa3a0", "#f6faf8", "KREM", "", 0.4),
  shampoo: plain("#dfe7e4", "#3e5f63", "#eef5f3", "SJAMPO", "", 0.9),
  handsoap: plain("#eae6da", "#b08a4c", "#fbf6e8", "SÅPE", "", 0.9),
  lotion: plain("#e6e4d6", "#6d7c4c", "#f5f5e6", "BALSAM", "", 0.9),
  deo: plain("#cfd8dc", "#2f3a42", "#eef3f5", "DEO", "", 1.2),
  marker: handwritten("JULEPYNT"),
  winter: handwritten("VINTERTØY"),
  shoes: plain("#d9d3c6", "#2f3336", "#e9e4d8", "SKO", "str. 43", 0.6),
  milk: (g, s) => {
    fill(g, "#f4f3ee", 0, 0, s, s);
    fill(g, "#2f67ab", 0, 0.6 * s, s, 0.4 * s);
    g.fillStyle = "#2f67ab";
    g.beginPath();
    g.moveTo(0, 0.62 * s);
    g.bezierCurveTo(0.3 * s, 0.42 * s, 0.6 * s, 0.76 * s, s, 0.5 * s);
    g.lineTo(s, 0.7 * s);
    g.lineTo(0, 0.7 * s);
    g.fill();
    word(g, s, "MELK", 0.24, 0.2, "#23508a", 1.35, 800);
    word(g, s, "lett 1 %", 0.4, 0.08, "#23508a", 1.6, 500);
    word(g, s, "1 liter", 0.9, 0.07, "#ffffff", 1.6, 600);
  },
  juice: (g, s) => {
    fill(g, "#e8912c", 0, 0, s, s);
    fill(g, "#fbf3e2", 0, 0, s, 0.4 * s);
    dot(g, s, 0.5, 0.66, 0.36, 0.2, "#f6b545");
    dot(g, s, 0.5, 0.66, 0.3, 0.165, "#f9cf74");
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(0.5 * s, 0.66 * s);
      g.scale(1, 0.55);
      g.rotate((i * Math.PI) / 4);
      fill(g, "#f6b545", -0.3 * s, -0.012 * s, 0.6 * s, 0.024 * s);
      g.restore();
    }
    word(g, s, "APPELSIN", 0.17, 0.13, "#b65c12", 1.25, 800);
    word(g, s, "juice", 0.31, 0.1, "#b65c12", 1.5, 500);
  },
  yoghurt: (g, s) => {
    fill(g, "#f3efe8", 0, 0, s, s);
    fill(g, "#a63a5c", 0, 0.8 * s, s, 0.2 * s);
    for (const [x, y] of [[0.22, 0.62], [0.36, 0.7], [0.66, 0.66], [0.8, 0.6]]) dot(g, s, x, y, 0.045, 0.09, "#b8385f");
    word(g, s, "yoghurt", 0.28, 0.2, "#7f2745", 0.62, 800);
    word(g, s, "skogsbær", 0.47, 0.11, "#7f2745", 0.62, 500);
  },
  jam: (g, s) => {
    fill(g, "#f3ead6", 0, 0, s, s);
    g.strokeStyle = "#8d2f2c";
    g.lineWidth = 0.025 * s;
    g.strokeRect(0.05 * s, 0.07 * s, 0.9 * s, 0.86 * s);
    word(g, s, "tyttebær", 0.36, 0.24, "#8d2f2c", 0.7, 700);
    word(g, s, "hjemmelaget", 0.66, 0.13, "#5b4636", 0.7, 400);
  },
  mustard: (g, s) => {
    fill(g, "#e9b62f", 0, 0, s, s);
    fill(g, "#6e2017", 0, 0.24 * s, s, 0.5 * s);
    word(g, s, "SENNEP", 0.5, 0.3, "#f6e3ac", 0.62, 800);
  },
  butter: (g, s) => {
    fill(g, "#ecd069", 0, 0, s, s);
    fill(g, "#2e6b4a", 0, 0.3 * s, s, 0.4 * s);
    word(g, s, "SMØR", 0.5, 0.34, "#fdf6dc", 0.6, 800);
    lines(g, s, 0.08, 0.82, 0.3, 3, "#8f7a2c");
  },
  brunost: (g, s) => {
    fill(g, "#b3272d", 0, 0, s, s);
    fill(g, "#f3e6cb", 0, 0.3 * s, s, 0.4 * s);
    word(g, s, "BRUNOST", 0.5, 0.3, "#8a1e22", 0.5, 800);
  },
  eggs: (g, s) => {
    fill(g, "#f1e4c8", 0, 0, s, s);
    word(g, s, "10 EGG", 0.4, 0.42, "#6a4a2c", 0.42, 800);
    word(g, s, "frittgående", 0.76, 0.2, "#6a4a2c", 0.42, 500);
  },
  ketchup: (g, s) => {
    fill(g, "#f4efe4", 0, 0, s, s);
    fill(g, "#3e7a3a", 0, 0, s, 0.12 * s);
    dot(g, s, 0.5, 0.66, 0.3, 0.15, "#c8301f");
    dot(g, s, 0.5, 0.52, 0.1, 0.03, "#3e7a3a");
    word(g, s, "KETCHUP", 0.3, 0.17, "#a5281b", 0.95, 800);
  },
  caviar: (g, s) => {
    fill(g, "#2b6fb0", 0, 0, s, s);
    fill(g, "#f2c945", 0, 0.36 * s, s, 0.3 * s);
    word(g, s, "KAVIAR", 0.51, 0.19, "#1f4c7c", 1, 800);
  },
  water: (g, s) => {
    fill(g, "#e6eef0", 0, 0, s, s);
    fill(g, "#3c7f96", 0, 0.72 * s, s, 0.28 * s);
    word(g, s, "KILDE", 0.36, 0.28, "#2a6278", 0.7, 800);
    word(g, s, "med kullsyre", 0.86, 0.12, "#ffffff", 0.7, 500);
  },
  beer: (g, s) => {
    fill(g, "#e8dcbc", 0, 0, s, s);
    fill(g, "#1f4a3a", 0, 0.24 * s, s, 0.46 * s);
    word(g, s, "PILS", 0.48, 0.34, "#e8c66a", 0.75, 800);
    word(g, s, "0,33 l", 0.85, 0.13, "#1f4a3a", 0.75, 500);
  },
  wine: (g, s) => {
    fill(g, "#efe7d4", 0, 0, s, s);
    fill(g, "#7c1f2c", 0, 0.78 * s, s, 0.05 * s);
    word(g, s, "Rosso", 0.34, 0.24, "#33231f", 0.8, 500);
    lines(g, s, 0.3, 0.55, 0.4, 3, "#7a6a5c");
  },
  /* the book on the coffee table: ridges behind each other */
  mountains: (g, s) => {
    fill(g, "#d9c7a4", 0, 0, s, s);
    dot(g, s, 0.68, 0.42, 0.09, 0.0675, "#c4703c");
    [["#93a39a", 0.5, 0.1], ["#5f7a70", 0.62, 0.13], ["#33483f", 0.76, 0.1]].forEach(([colour, y, rise], k) => {
      g.fillStyle = colour as string;
      g.beginPath();
      g.moveTo(0, s);
      for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * s, ((y as number) - (rise as number) * Math.abs(Math.sin(i * 0.52 + k * 1.7)) - 0.02 * Math.sin(i * 1.9 + k)) * s);
      g.lineTo(s, s);
      g.fill();
    });
    word(g, s, "FJELL", 0.16, 0.16, "#33483f", 1.3, 800);
    word(g, s, "året rundt", 0.28, 0.06, "#33483f", 1.3, 500);
  },
} satisfies Record<string, Draw>;

export type Label = keyof typeof LABELS;
