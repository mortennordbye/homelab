import remarkGfm from "remark-gfm";
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import type { ThemeRegistrationRaw } from "shiki";
import type { Element, Root, RootContent } from "hast";
import { createSlugger, type PostHeading } from "@/lib/post-headings";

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

/**
 * Ids on every h2-h4, and each one pushed to `collect` for the table of
 * contents. One pass sets both, so a link cannot point at the wrong heading.
 */
function rehypeHeadingIds({ collect }: { collect: PostHeading[] }) {
  return (tree: Root) => {
    const slug = createSlugger();
    const walk = (n: Root | RootContent) => {
      if (n.type === "element" && /^h[2-4]$/.test(n.tagName)) {
        const text = textOf(n).trim();
        const id = slug(text);
        (n as Element).properties.id = id;
        collect.push({ depth: Number(n.tagName[1]) as PostHeading["depth"], text, id });
        return;
      }
      if ("children" in n) n.children.forEach(walk);
    };
    walk(tree);
  };
}

/** The MDX options for one post; the compile fills `headings`. */
export function postMdxOptions(headings: PostHeading[]) {
  return {
    remarkPlugins: [remarkGfm],
    rehypePlugins: [
      [rehypeHeadingIds, { collect: headings }] as [typeof rehypeHeadingIds, { collect: PostHeading[] }],
      [rehypeShiki, shikiOptions] as [typeof rehypeShiki, RehypeShikiOptions],
    ],
  };
}
