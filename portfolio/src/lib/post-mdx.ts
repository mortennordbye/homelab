import remarkGfm from "remark-gfm";
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import type { ThemeRegistrationRaw } from "shiki";

/**
 * Code printed on the paper sheet. Every colour is solved against --paper-2,
 * the sheet's darkest point, for at least 4.7:1. No green: the accent lands
 * near 2.4:1 on paper (docs/apps/portfolio/brand/decisions.md §12).
 */
const paperInk: ThemeRegistrationRaw = {
  name: "paper-ink",
  type: "light",
  colors: { "editor.background": "#00000000", "editor.foreground": "#3a2e1d" },
  settings: [
    { settings: { foreground: "#3a2e1d", background: "#00000000" } },
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#62523c", fontStyle: "italic" } },
    { scope: ["string", "string.quoted", "markup.inline.raw"], settings: { foreground: "#2f4a5a" } },
    { scope: ["constant.numeric", "constant.language", "constant.other", "variable.other.constant"], settings: { foreground: "#7a3b1e" } },
    {
      scope: ["keyword", "storage", "entity.name.tag", "support.type.property-name", "entity.name.function", "support.function"],
      settings: { foreground: "#6a3f1c" },
    },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: "#574733" } },
  ],
};

const shikiOptions: RehypeShikiOptions = { theme: paperInk, defaultLanguage: "text", fallbackLanguage: "text" };

export const postMdxOptions = {
  remarkPlugins: [remarkGfm],
  rehypePlugins: [[rehypeShiki, shikiOptions] as [typeof rehypeShiki, RehypeShikiOptions]],
};
