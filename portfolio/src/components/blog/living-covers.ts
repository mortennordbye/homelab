/**
 * Living covers for /blog. The cover stays a still <img>; a thin overlay SVG on
 * top carries only what moves. A comet of light runs along every connector the
 * cover draws, the tile it reaches glows, a red (denied) connector stops at its
 * block marker and bursts, and the corner arcs ripple. Covers are authored to
 * portfolio/branding/blog/IMAGE-STYLE.md; this reads their geometry and needs
 * nothing extra in them.
 *
 * Nothing in the cover itself changes per frame: a change there makes the
 * browser raster the whole cover again, text and logos included.
 */
const NS = "http://www.w3.org/2000/svg";
/** Every cover is drawn on this canvas; the overlay uses the same one. */
const W = 1200;
const H = 630;

type Box = { x: number; y: number; w: number; h: number };
type Conn = {
  len: number;
  denied: boolean;
  col: string;
  /** Points along the connector up to where the comet stops, one per STEP units. */
  pts: Float32Array;
  hit: SVGElement | null;
  tail: SVGGElement;
  strokes: SVGPolylineElement[];
  head: SVGGElement;
  tl: number;
  period: number;
  phase: number;
  vis: boolean;
  fired: boolean;
};
export type Scene = { svg: SVGSVGElement; conns: Conn[]; arcs: SVGCircleElement[]; speed: number; target: number; t: number; on: boolean };
const STEP = 3;

const hex = (c: string | null) => {
  const m = /^#?([\da-f]{6})$/i.exec((c ?? "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255] as const;
};
const lum = (rgb: readonly number[] | null) => (rgb ? (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 : 0);
// The covers' danger colour (#d18e83) and kin; gold and yellow tools must not match.
const reddish = (rgb: readonly number[] | null) => !!rgb && rgb[0] > 170 && rgb[0] - rgb[1] > 60 && rgb[2] > 90;

function strokeOf(el: Element): string | null {
  for (let n: Element | null = el; n && n instanceof SVGElement; n = n.parentElement) {
    const s = n.getAttribute("stroke");
    if (s && s !== "none") return s;
  }
  return null;
}
function toRoot(el: SVGGraphicsElement, x: number, y: number) {
  const m = el.getCTM();
  return m ? { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f } : { x, y };
}
function boxOf(el: SVGGraphicsElement): Box {
  const b = el.getBBox();
  const a = toRoot(el, b.x, b.y);
  const c = toRoot(el, b.x + b.width, b.y + b.height);
  return { x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), w: Math.abs(c.x - a.x), h: Math.abs(c.y - a.y) };
}
const set = (el: Element, attrs: Record<string, string | number>) => {
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
};

/** Parse a cover into an SVG element at its native size, for measuring only. */
export function parseCover(text: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.nodeName !== "svg" || svg.getAttribute("viewBox") !== `0 0 ${W} ${H}`) return null;
  // At its native size the root's viewport units are the viewBox units, so
  // getCTM maps every element straight onto the overlay's coordinates.
  svg.removeAttribute("id");
  svg.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  set(svg, { width: W, height: H, "aria-hidden": "true" });
  // Inline, so the page's own svg sizing rules cannot scale the copy.
  (svg as unknown as SVGSVGElement).style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform:none;visibility:hidden;pointer-events:none`;
  return document.importNode(svg, true) as unknown as SVGSVGElement;
}

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element) => {
  const e = document.createElementNS(NS, tag);
  set(e, attrs);
  parent.append(e);
  return e;
};

/**
 * Read a mounted cover's geometry and build its overlay. The caller mounts
 * `src` (hidden), calls this, then removes `src` and mounts the overlay.
 */
export function setupScene(src: SVGSVGElement): Scene {
  const svg = document.createElementNS(NS, "svg");
  set(svg, { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMid slice", class: "bi-live", "aria-hidden": "true" });

  const tiles = [...src.querySelectorAll<SVGGraphicsElement>("rect, circle")]
    .map((e) => ({ e, b: boxOf(e) }))
    .filter(({ e, b }) => b.w > 24 && b.w < 340 && b.h > 24 && b.h < 260 && !(e.tagName === "circle" && +(e.getAttribute("r") ?? 0) > 100));
  const blockers = [...src.querySelectorAll<SVGCircleElement>("circle")]
    .filter((c) => reddish(hex(strokeOf(c))))
    .map((c) => {
      const b = boxOf(c);
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    });

  // Arcs first, so comets draw over them.
  const arcs = [...src.querySelectorAll<SVGCircleElement>("circle")]
    .filter((c) => +(c.getAttribute("r") ?? 0) > 100)
    .map((c) => {
      const b = boxOf(c);
      const sw = +(c.getAttribute("stroke-width") ?? c.parentElement?.getAttribute("stroke-width") ?? 1.5);
      return el("circle", { cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: b.w / 2 - sw / 2, fill: "none", stroke: strokeOf(c) ?? "#8ee09a", "stroke-width": sw, "stroke-opacity": 0 }, svg);
    });

  const flashes = new Map<SVGGraphicsElement, SVGElement>();
  const flashFor = (tile: SVGGraphicsElement, col: string) => {
    const f = flashes.get(tile);
    if (f) return f;
    const b = boxOf(tile);
    const g = el("g", { opacity: 0 }, svg);
    if (tile.tagName === "circle") {
      const c = { cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
      el("circle", { ...c, r: b.w / 2 + 6, fill: "none", stroke: col, "stroke-width": 12, "stroke-opacity": 0.18 }, g);
      el("circle", { ...c, r: b.w / 2, fill: "#fff", "fill-opacity": 0.16, stroke: col, "stroke-width": 2.5 }, g);
    } else {
      const rx = Math.min(b.w, b.h) * 0.16;
      el("rect", { x: b.x - 6, y: b.y - 6, width: b.w + 12, height: b.h + 12, rx: rx + 6, fill: "none", stroke: col, "stroke-width": 12, "stroke-opacity": 0.18 }, g);
      el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx, fill: "#fff", "fill-opacity": 0.16, stroke: col, "stroke-width": 2.5 }, g);
    }
    flashes.set(tile, g);
    return g;
  };

  const seen = new Set<string>();
  const conns: Conn[] = [];
  for (const e of src.querySelectorAll<SVGGeometryElement>("path, line, polyline")) {
    const stroke = strokeOf(e);
    if (!stroke) continue;
    const fill = e.getAttribute("fill") ?? e.parentElement?.getAttribute("fill");
    if (e.tagName === "path" && fill && fill !== "none") continue;
    const len = e.getTotalLength();
    if (len < 50) continue;
    const a = e.getPointAtLength(0);
    const z = e.getPointAtLength(len);
    const key = [a.x, a.y, z.x, z.y].map((v) => Math.round(v / 6)).join(",");
    if (seen.has(key)) continue;
    seen.add(key);

    const rgb = hex(stroke);
    const denied = reddish(rgb);
    const col = denied ? "#ff8a78" : lum(rgb) < 0.35 ? "#8ee09a" : stroke;
    let stop = len;
    if (denied) {
      let best = Infinity;
      for (let s = 0; s <= len; s += 6) {
        const p = e.getPointAtLength(s);
        const r = toRoot(e, p.x, p.y);
        for (const b of blockers) {
          const d = Math.hypot(r.x - b.x, r.y - b.y);
          if (d < best) {
            best = d;
            stop = s;
          }
        }
      }
      if (best > 60) stop = len * 0.55;
      stop = Math.max(0, stop - 18);
    }
    const n = Math.max(2, Math.ceil(stop / STEP) + 1);
    const pts = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = e.getPointAtLength(Math.min(stop, i * STEP));
      const r = toRoot(e, p.x, p.y);
      pts[i * 2] = r.x;
      pts[i * 2 + 1] = r.y;
    }
    const ex = pts[n * 2 - 2];
    const ey = pts[n * 2 - 1];
    const tile = denied
      ? null
      : (tiles
          .filter(({ b }) => ex > b.x - 26 && ex < b.x + b.w + 26 && ey > b.y - 26 && ey < b.y + b.h + 26)
          .sort((p, q) => p.b.w * p.b.h - q.b.w * q.b.h)[0]?.e ?? null);

    const sw = +(e.getAttribute("stroke-width") ?? e.parentElement?.getAttribute("stroke-width") ?? 3);
    const points = Array.from({ length: n }, (_, i) => `${pts[i * 2].toFixed(1)},${pts[i * 2 + 1].toFixed(1)}`).join(" ");
    const pathLen = (n - 1) * STEP;
    // Glow from stacked strokes, not an SVG blur filter: a blur on a moving
    // element makes the browser repaint a wide area on every frame.
    const tail = el("g", { opacity: 0, fill: "none", stroke: col, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    const strokes = [
      { "stroke-width": sw + 10, "stroke-opacity": 0.16 },
      { "stroke-width": sw + 5, "stroke-opacity": 0.3 },
      { "stroke-width": sw + 1.5, "stroke-opacity": 1 },
    ].map((a) => el("polyline", { points, ...a }, tail));
    const head = el("g", { opacity: 0 }, svg);
    el("circle", { r: sw + 13, fill: col, "fill-opacity": 0.12 }, head);
    el("circle", { r: sw + 8, fill: col, "fill-opacity": 0.28 }, head);
    el("circle", { r: sw + 3.5, fill: "#fff", stroke: col, "stroke-width": 3 }, head);
    conns.push({
      len: pathLen, denied, col, pts, hit: tile ? flashFor(tile, col) : null, tail, strokes, head,
      tl: Math.min(140, len * 0.35), period: 2600 + Math.random() * 1400, phase: pts[0], vis: false, fired: false,
    });
  }
  // Light reads left to right across a cover.
  conns.sort((p, q) => p.phase - q.phase).forEach((c, i) => (c.phase = (c.phase / 1200) * 1100 + i * 90));
  return { svg, conns, arcs, speed: 1, target: 1, t: 0, on: false };
}

function flash(g: SVGElement) {
  g.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" });
}
function burst(s: Scene, c: Conn, x: number, y: number) {
  const ring = el("circle", { cx: x, cy: y, r: 4, fill: "none", stroke: c.col, "stroke-width": 3 }, s.svg);
  ring.animate([{ r: "4px", opacity: 1 }, { r: "30px", opacity: 0 }], { duration: 700, easing: "cubic-bezier(.22,1,.36,1)" }).onfinish = () =>
    ring.remove();
}

/** Advance one scene by dt milliseconds. */
export function step(s: Scene, dt: number) {
  s.speed += (s.target - s.speed) * 0.06;
  s.t += dt * s.speed;
  for (const c of s.conns) {
    const local = (s.t - c.phase) % c.period;
    const k = local / (c.period * 0.62);
    if (local < 0 || k > 1) {
      if (c.vis) {
        c.tail.setAttribute("opacity", "0");
        c.head.setAttribute("opacity", "0");
        c.vis = false;
        c.fired = false;
      }
      continue;
    }
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    const pos = e * c.len;
    const i = Math.min(c.pts.length / 2 - 1, Math.round(pos / STEP));
    const x = c.pts[i * 2];
    const y = c.pts[i * 2 + 1];
    c.head.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    const tl = Math.min(c.tl, pos);
    const dash = `${tl.toFixed(1)} ${c.len + 200}`;
    const off = (-(pos - tl)).toFixed(1);
    for (const line of c.strokes) {
      line.setAttribute("stroke-dasharray", dash);
      line.setAttribute("stroke-dashoffset", off);
    }
    const fade = k > 0.9 ? (1 - k) / 0.1 : Math.min(1, k / 0.08);
    c.tail.setAttribute("opacity", (0.9 * fade).toFixed(2));
    c.head.setAttribute("opacity", fade.toFixed(2));
    c.vis = true;
    if (k > 0.96 && !c.fired) {
      c.fired = true;
      if (c.denied) burst(s, c, x, y);
      else if (c.hit) flash(c.hit);
    }
  }
  s.arcs.forEach((a, i) => a.setAttribute("stroke-opacity", (0.22 * Math.max(0, Math.sin(s.t / 900 - i * 0.9)) ** 3).toFixed(3)));
}
