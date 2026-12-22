import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Architecture } from "@/content/schemas";
import { logoFor } from "@/components/work/logos";
import { NODE_DEFAULT_WIDTH, NODE_HEIGHT, routeAll, type Rect } from "@/components/work/route";

/** The cover's drawing area, inside room for the kind pill and the slug. */
const VIEW = { w: 400, h: 225 };
const AREA = { x: 22, y: 34, w: 356, h: 160 };
/** Logo size on the cover, in cover pixels whatever the diagram's scale. */
const MARK = 16;

const TOKENS = ["surface", "line-2", "fg-2", "fg-3", "accent"];

const TOKENS_CSS = path.join(process.cwd(), "src/styles/tokens.css");

// An SVG loaded by <img> cannot see the page's CSS variables, so the file
// carries its own copy.
function palette(): string {
  const source = fs.readFileSync(TOKENS_CSS, "utf8");
  const vars = TOKENS.map((name) => {
    const value = source.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
    if (!value) throw new Error(`work cover: no --${name} in tokens.css`);
    return `--${name}:${value}`;
  });
  return `<style>:root{${vars.join(";")}}</style>`;
}

/**
 * The project's own architecture, small: its boxes, groups and routes from the
 * case-study diagram, scaled to fit, with each product's mark in its box. One
 * green point, the most connected box; everything else is line and paper.
 */
export function coverSvg(arch: Architecture): string {
  const boxes = new Map<string, Rect>();
  arch.nodes.forEach((n) => boxes.set(n.id, { x: n.x, y: n.y, w: n.width ?? NODE_DEFAULT_WIDTH, h: NODE_HEIGHT }));
  const groups = (arch.groups ?? []).map((g) => ({ x: g.bounds.x, y: g.bounds.y, w: g.bounds.w, h: g.bounds.h }));
  const routes = routeAll(boxes, arch.edges, arch.viewBox, [], groups);

  const all = [...boxes.values(), ...groups];
  const x0 = Math.min(...all.map((r) => r.x));
  const y0 = Math.min(...all.map((r) => r.y));
  const x1 = Math.max(...all.map((r) => r.x + r.w));
  const y1 = Math.max(...all.map((r) => r.y + r.h));
  const s = Math.min(AREA.w / (x1 - x0), AREA.h / (y1 - y0));
  const ox = AREA.x + (AREA.w - (x1 - x0) * s) / 2 - x0 * s;
  const oy = AREA.y + (AREA.h - (y1 - y0) * s) / 2 - y0 * s;

  const degree = new Map<string, number>();
  arch.edges.forEach((e) => {
    degree.set(e.from, (degree.get(e.from) ?? 0) + 1);
    degree.set(e.to, (degree.get(e.to) ?? 0) + 1);
  });
  const focal = [...degree.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const mark = MARK / s;
  const thin = `vector-effect="non-scaling-stroke"`;

  const groupRects = groups.map(
    (g) =>
      `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="14" fill="none" stroke-dasharray="4 4" ${thin} style="stroke:var(--line-2);stroke-opacity:0.5"/>`,
  );
  const paths = routes.map((r, i) => {
    if (!r) return "";
    const style = arch.edges[i].style;
    const dash = style && style !== "solid" ? ` stroke-dasharray="3 3"` : "";
    return `<path d="${r.d}" fill="none" stroke-width="1" ${thin}${dash} style="stroke:var(--fg-3);stroke-opacity:0.75"/>`;
  });
  const nodes = arch.nodes.map((n) => {
    const b = boxes.get(n.id)!;
    const on = n.id === focal;
    const logo = logoFor(n.label);
    const round = n.kind === "ingress" || n.kind === "external";
    const dash = n.kind === "external" || n.kind === "external-old" ? ` stroke-dasharray="3 3"` : "";
    const paint = on ? "fill:var(--accent);fill-opacity:0.12;stroke:var(--accent)" : "fill:var(--surface);stroke:var(--line-2)";
    const box = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${round ? b.h / 2 : 8}" stroke-width="${on ? 1.4 : 1}" ${thin}${dash} style="${paint}"/>`;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const icon = logo
      ? `<svg x="${cx - mark / 2}" y="${cy - mark / 2}" width="${mark}" height="${mark}" viewBox="0 0 24 24"><path d="${logo.path}" style="fill:var(${on ? "--accent" : "--fg-2"})"/></svg>`
      : `<circle cx="${cx}" cy="${cy}" r="${2.2 / s}" style="fill:var(${on ? "--accent" : "--fg-3"})"/>`;
    return box + icon;
  });

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${VIEW.w}" height="${VIEW.h}" viewBox="0 0 ${VIEW.w} ${VIEW.h}">` +
    palette() +
    `<g transform="translate(${ox} ${oy}) scale(${s})">${groupRects.join("")}${paths.join("")}${nodes.join("")}</g></svg>`
  );
}

/** The hash busts the 30-day browser cache next.config.ts puts on every .svg. */
export function coverSrc(slug: string, arch: Architecture): string {
  const hash = createHash("sha256").update(coverSvg(arch)).digest("hex").slice(0, 8);
  return `/covers/${slug}.svg?v=${hash}`;
}
