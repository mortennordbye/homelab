/**
 * Living covers for /blog: each cover's own SVG, fetched when it nears the
 * screen and swapped in over its PNG. A comet of light runs along every
 * connector the cover draws, the tile it reaches glows, a red (denied)
 * connector stops at its block marker and bursts, and the corner arcs ripple.
 * Covers are authored to blog/IMAGE-STYLE.md; this reads their geometry and
 * needs nothing extra in them.
 */
const NS = "http://www.w3.org/2000/svg";

type Box = { x: number; y: number; w: number; h: number };
type Conn = {
  el: SVGGeometryElement;
  len: number;
  stop: number;
  denied: boolean;
  col: string;
  hit: Element | null;
  tail: SVGGeometryElement;
  head: SVGCircleElement;
  tl: number;
  period: number;
  phase: number;
  vis: boolean;
  fired: boolean;
};
export type Scene = { svg: SVGSVGElement; conns: Conn[]; arcs: SVGCircleElement[]; speed: number; target: number; t: number; on: boolean };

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

/** Parse a cover, namespace its ids, and return it ready to mount. */
export function parseCover(text: string, prefix: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.nodeName !== "svg") return null;
  // Eight covers share one document, and each defines #bg and #bar.
  const ids = new Map<string, string>();
  svg.querySelectorAll("[id]").forEach((el) => {
    const id = `${prefix}-${el.id}`;
    ids.set(el.id, id);
    el.id = id;
  });
  svg.querySelectorAll("*").forEach((el) => {
    for (const a of ["fill", "stroke", "filter", "clip-path", "mask", "marker-end", "marker-start", "href", "xlink:href"]) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const r = v.replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${ids.get(id) ?? id})`).replace(/^#(.+)$/, (_, id) => `#${ids.get(id) ?? id}`);
      if (r !== v) el.setAttribute(a, r);
    }
  });
  svg.id = prefix;
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.setAttribute("aria-hidden", "true");
  return document.importNode(svg, true) as unknown as SVGSVGElement;
}

/** Read a mounted cover's geometry and add the comets. */
export function setupScene(svg: SVGSVGElement): Scene {
  const defs = svg.querySelector("defs") ?? svg.insertBefore(document.createElementNS(NS, "defs"), svg.firstChild);
  const fid = `${svg.id}-comet`;
  defs.insertAdjacentHTML(
    "beforeend",
    `<filter id="${fid}" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
  );

  const tiles = [...svg.querySelectorAll<SVGGraphicsElement>("rect, circle")]
    .map((el) => ({ el, b: boxOf(el) }))
    .filter(({ el, b }) => b.w > 24 && b.w < 340 && b.h > 24 && b.h < 260 && !(el.tagName === "circle" && +(el.getAttribute("r") ?? 0) > 100));
  const blockers = [...svg.querySelectorAll<SVGCircleElement>("circle")]
    .filter((c) => reddish(hex(strokeOf(c))))
    .map((c) => {
      const b = boxOf(c);
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    });

  const seen = new Set<string>();
  const conns: Conn[] = [];
  for (const el of svg.querySelectorAll<SVGGeometryElement>("path, line, polyline")) {
    const stroke = strokeOf(el);
    if (!stroke) continue;
    const fill = el.getAttribute("fill") ?? el.parentElement?.getAttribute("fill");
    if (el.tagName === "path" && fill && fill !== "none") continue;
    const len = el.getTotalLength();
    if (len < 50) continue;
    const a = el.getPointAtLength(0);
    const z = el.getPointAtLength(len);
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
        const p = el.getPointAtLength(s);
        const r = toRoot(el, p.x, p.y);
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
    const end = el.getPointAtLength(stop);
    const er = toRoot(el, end.x, end.y);
    const hit = denied
      ? null
      : (tiles
          .filter(({ b }) => er.x > b.x - 26 && er.x < b.x + b.w + 26 && er.y > b.y - 26 && er.y < b.y + b.h + 26)
          .sort((p, q) => p.b.w * p.b.h - q.b.w * q.b.h)[0]?.el ?? null);

    const sw = +(el.getAttribute("stroke-width") ?? el.parentElement?.getAttribute("stroke-width") ?? 3);
    const tail = el.cloneNode(false) as SVGGeometryElement;
    for (const at of ["marker-end", "marker-start", "stroke-dasharray", "stroke-opacity", "opacity", "id", "class"]) tail.removeAttribute(at);
    set(tail, { fill: "none", stroke: col, "stroke-width": sw + 1.5, "stroke-linecap": "round", filter: `url(#${fid})`, opacity: 0 });
    const head = document.createElementNS(NS, "circle");
    set(head, { r: sw + 3.5, fill: "#fff", stroke: col, "stroke-width": 3, filter: `url(#${fid})`, opacity: 0 });
    el.parentElement?.append(tail, head);
    const x0 = toRoot(el, a.x, a.y).x;
    conns.push({ el, len, stop, denied, col, hit, tail, head, tl: Math.min(140, len * 0.35), period: 2600 + Math.random() * 1400, phase: x0, vis: false, fired: false });
  }
  // Light reads left to right across a cover.
  conns.sort((p, q) => p.phase - q.phase).forEach((c, i) => (c.phase = (c.phase / 1200) * 1100 + i * 90));

  const arcs = [...svg.querySelectorAll<SVGCircleElement>("circle")].filter((c) => +(c.getAttribute("r") ?? 0) > 100);
  arcs.forEach((a) => a.parentElement?.setAttribute("stroke-opacity", "1"));
  return { svg, conns, arcs, speed: 1, target: 1, t: 0, on: false };
}

function flash(el: Element, col: string) {
  el.animate(
    [
      { filter: "brightness(1) drop-shadow(0 0 0 transparent)" },
      { filter: `brightness(1.35) drop-shadow(0 0 14px ${col})`, offset: 0.25 },
      { filter: "brightness(1) drop-shadow(0 0 0 transparent)" },
    ],
    { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" },
  );
}
function burst(c: Conn, p: DOMPoint) {
  const ring = document.createElementNS(NS, "circle");
  set(ring, { cx: p.x, cy: p.y, r: 4, fill: "none", stroke: c.col, "stroke-width": 3 });
  c.el.parentElement?.append(ring);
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
    const pos = e * c.stop;
    const p = c.el.getPointAtLength(pos);
    set(c.head, { cx: p.x, cy: p.y });
    const tl = Math.min(c.tl, pos);
    set(c.tail, { "stroke-dasharray": `${tl} ${c.len + 200}`, "stroke-dashoffset": -(pos - tl) });
    const fade = k > 0.9 ? (1 - k) / 0.1 : Math.min(1, k / 0.08);
    c.tail.setAttribute("opacity", (0.9 * fade).toFixed(2));
    c.head.setAttribute("opacity", fade.toFixed(2));
    c.vis = true;
    if (k > 0.96 && !c.fired) {
      c.fired = true;
      if (c.denied) burst(c, p);
      else if (c.hit) flash(c.hit, c.col);
    }
  }
  s.arcs.forEach((a, i) => a.setAttribute("stroke-opacity", (0.07 + 0.22 * Math.max(0, Math.sin(s.t / 900 - i * 0.9)) ** 3).toFixed(3)));
}
