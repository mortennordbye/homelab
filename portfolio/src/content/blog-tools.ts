// Relative: schemas.ts imports this file, and scripts/build-cv.ts loads that under tsx.
import { logoFor } from "../components/work/logos";

/**
 * The tools a post can be filed under on /blog. The first entry of a post's
 * `tools` is its mark: the logo on its foil die and the colour its print casts.
 *
 * These are the tools' own colours, so /blog breaks the four-material palette on
 * purpose, the way the repo shelf in /fun does
 * (docs/apps/portfolio/brand/decisions.md, logbook). Each colour is lifted to read
 * on --bg; the hue is the brand's.
 */
export type BlogTool = { name: string; color: string; viewBox: string; d: string };

const mark = (label: string): Pick<BlogTool, "viewBox" | "d"> => {
  const logo = logoFor(label);
  if (!logo) throw new Error(`blog-tools: no logo for ${label}`);
  return { viewBox: "0 0 24 24", d: logo.path };
};

export const BLOG_TOOLS = {
  claude: { name: "Claude", color: "#d97757", ...mark("Claude") },
  // Headroom's own app icon, from its repo.
  headroom: {
    name: "Headroom",
    color: "#d9b04f",
    viewBox: "5 5 22 22",
    d: "M7.5 6h17a1.5 1.5 0 0 1 0 3h-17a1.5 1.5 0 0 1 0-3zM16 10.5 23 18.5H18.5V26H13.5V18.5H9Z",
  },
  // Not in simple-icons; the mark the docs diagrams use, from homarr-labs/dashboard-icons.
  azure: {
    name: "Azure",
    color: "#3a9bea",
    viewBox: "0 0 59.242 47.271",
    d: "M32.368 0 14.9 15.145 0 41.895h13.437zm2.323 3.543-7.454 21.008 14.291 17.956L13.8 47.271h45.442z",
  },
  grafana: { name: "Grafana", color: "#f46800", ...mark("Grafana") },
  cilium: { name: "Cilium", color: "#f8c517", ...mark("Cilium") },
  traefik: { name: "Traefik", color: "#2bb3d6", ...mark("Traefik") },
  kubernetes: { name: "Kubernetes", color: "#5b8ff0", ...mark("Kubernetes") },
  hugo: { name: "Hugo", color: "#ff4088", ...mark("Hugo") },
} satisfies Record<string, BlogTool>;

export type BlogToolKey = keyof typeof BLOG_TOOLS;
export const BLOG_TOOL_KEYS = Object.keys(BLOG_TOOLS) as [BlogToolKey, ...BlogToolKey[]];
