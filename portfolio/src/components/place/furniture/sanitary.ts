import { once, lathe, sweep, type V3 } from "./geo";

/** The bathroom's finishes. Few on purpose: meshes merge by material, so every
 *  new finish is a draw call. */

/** Porcelain is the one place white belongs in the flat, and it is kept warm
 *  rather than pure so it does not read as a light leak. */
export const PORCELAIN = { color: "#ddd8cd", roughness: 0.2, metalness: 0, envMapIntensity: 1.5 };

/** Lacquered fronts and moulded plastic, a step duller than the china. */
export const SATIN = { color: "#ddd8cd", roughness: 0.42, metalness: 0.02 };

/* Half metal: the probe here is two dim cards, so a full metal goes black. */
export const CHROME = { color: "#b9bdc0", roughness: 0.2, metalness: 0.6, envMapIntensity: 2.4 };

/** Black fittings: the shower's frame and rail. */
export const BLACK = { color: "#33373b", roughness: 0.3, metalness: 0.5, envMapIntensity: 5 };

/** Rubber, shadow gaps and the inside of slots. */
export const DARK = { color: "#17181a", roughness: 0.75, metalness: 0 };

/** Half a circle or less in the yz plane, for bends. Angles from +z to +y. */
export function bend(x: number, cy: number, cz: number, r: number, from: number, to: number, steps: number): V3[] {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const a = from + ((to - from) * k) / steps;
    return [x, cy + Math.sin(a) * r, cz + Math.cos(a) * r];
  });
}

/** A flat turned disc with a rounded front edge: roses, flanges, caps. */
export const disc = (r: number, h: number, axis: "x" | "y" | "z", segments = 24) =>
  once(`disc:${r}:${h}:${axis}:${segments}`, () => {
    const e = Math.min(h * 0.5, r * 0.3, 0.003);
    return lathe([[0, h], [r - e * 2, h], [r - e, h], [r - e * 0.3, h - e * 0.3], [r, h - e], [r, 0]], segments, axis);
  });

/** A straight bar with rounded ends. */
export const bar = (from: V3, to: V3, r: number, segments = 12) =>
  once(`bar:${from}:${to}:${r}:${segments}`, () =>
    sweep([0, 0.02, 0.98, 1].map((t): V3 => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t) as V3), r, segments),
  );
