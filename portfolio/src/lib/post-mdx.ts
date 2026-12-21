import remarkGfm from "remark-gfm";
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import type { ThemeRegistrationRaw } from "shiki";
import type { Element, Root, RootContent } from "hast";
import { createSlugger } from "@/lib/post-headings";

/**
 * Code in a post sits on --bg-2 in both the dark and the light reading mode,
 * so one theme serves both. Every colour is at least 7:1 on #090c0a.
 */
const postInk: ThemeRegistrationRaw = {
  name: "post-ink",
  type: "dark",
  colors: { "editor.background": "#00000000", "editor.foreground": "#cfd6d0" },
  settings: [
    { settings: { foreground: "#cfd6d0", background: "#00000000" } },
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#8a998c", fontStyle: "italic" } },
    { scope: ["string", "string.quoted", "markup.inline.raw"], settings: { foreground: "#a9c7a2" } },
    { scope: ["constant.numeric", "constant.language", "constant.other", "variable.other.constant"], settings: { foreground: "#e3a96f" } },
    {
      scope: ["keyword", "storage", "entity.name.tag", "support.type.property-name", "entity.name.function", "support.function"],
      settings: { foreground: "#d9bc86" },
    },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: "#9aa79c" } },
  ],
};

const shikiOptions: RehypeShikiOptions = {
  theme: postInk,
  defaultLanguage: "text",
  fallbackLanguage: "text",
  // The code block's head bar prints the language.
  transformers: [
    {
      pre(node) {
        node.properties["data-language"] = this.options.lang;
      },
    },
  ],
};

const textOf = (n: RootContent | Root): string =>
  n.type === "text" ? n.value : "children" in n ? n.children.map(textOf).join("") : "";

/** Ids on h2-h4, from the same slugger as `getPostHeadings`, so the table of contents links resolve. */
function rehypeHeadingIds() {
  return (tree: Root) => {
    const slug = createSlugger();
    const walk = (n: Root | RootContent) => {
      if (n.type === "element" && /^h[2-4]$/.test(n.tagName)) {
        (n as Element).properties.id = slug(textOf(n).trim());
        return;
      }
      if ("children" in n) n.children.forEach(walk);
    };
    walk(tree);
  };
}

export const postMdxOptions = {
  remarkPlugins: [remarkGfm],
  rehypePlugins: [rehypeHeadingIds, [rehypeShiki, shikiOptions] as [typeof rehypeShiki, RehypeShikiOptions]],
};
