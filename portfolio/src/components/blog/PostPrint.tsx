import Link from "next/link";
import { Reveal } from "@/components/primitives/Reveal";
import type { CSSProperties } from "react";
import { BLOG_TOOLS, type BlogTool } from "@/content/blog-tools";
import { formatPostDate, type Post } from "@/lib/posts";
import { localePath, type Dict, type Lang } from "@/lib/i18n";
import "@/app/[lang]/blog/blog-index.css";

const text: Dict<{ latest: string; no: string; inEnglish: string }> = {
  en: { latest: "Latest", no: "No.", inEnglish: "" },
  no: { latest: "Nyeste", no: "Nr.", inEnglish: "på engelsk" },
};

/** A post as a lit print: the cover, the tool's light and die, and the caption.
 *  Links into posts never prefetch: a post prefetch preloads the post's images. */
export function PostPrint({
  post: p,
  order,
  total,
  thread = false,
  eager = false,
  lang = "en",
}: {
  post: Post;
  order: number;
  total: number;
  /** The thread to the post's date on the /blog spine. */
  thread?: boolean;
  eager?: boolean;
  lang?: Lang;
}) {
  const t = text[lang];
  // A Norwegian page lists an English post until it has a Norwegian version.
  const english = lang === "no" && p.lang === "en";
  const latest = order === 0;
  const no = total - order;
  const tool = BLOG_TOOLS[p.tools[0]];
  const [day, month] = formatPostDate(p.date, "short", lang).split(" ");
  return (
    <article className="bi-ti" style={{ ...toolColour(tool), "--i": order } as CSSProperties} data-tools={p.tools.join(" ")}>
      <Link href={localePath(lang, `/blog/${p.slug}/`)} prefetch={false} className="bi-piece">
        <div className="bi-stage">
          <div className="bi-print" data-cover={`/blog/${p.slug}/cover.svg`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/blog/${p.slug}/cover.svg`} alt="" width={1200} height={630} loading={eager ? "eager" : "lazy"} decoding="async" />
            <span className="bi-sheen" />
            <span className="bi-glare" />
          </div>
          <span className="bi-pool" aria-hidden />
          <span className="bi-die" aria-hidden title={tool.name}>
            <ToolMark tool={tool} className="bi-die-mark" />
          </span>
          {thread && (
            <span className="bi-conn" aria-hidden>
              <span className="bi-when">
                <b>{day}</b> {month}
              </span>
              <span className="bi-dot" />
            </span>
          )}
        </div>
        <div className="bi-cap">
          <p className="bi-kicker">
            {latest ? (
              <span className="bi-no">
                <span className="bi-lit" />
                {t.latest}
              </span>
            ) : (
              <span className="bi-no">
                {t.no} {String(no).padStart(2, "0")}
              </span>
            )}
            <span className="bi-tn">{tool.name}</span>
            <time dateTime={p.date}>{formatPostDate(p.date, "short", lang)}</time>
            <span>{p.minutes} min</span>
            {english && <span>{t.inEnglish}</span>}
          </p>
          {/* Titles keep their own punctuation, so English ones stay marked on every page. */}
          <h3 className="bi-title" lang={p.lang === "en" ? "en" : undefined}>
            {p.title}
          </h3>
          <p className="bi-desc" lang={p.lang === "en" ? "en" : undefined}>
            {p.description}
          </p>
        </div>
      </Link>
    </article>
  );
}

export function ToolMark({ tool, className }: { tool: BlogTool; className: string }) {
  return (
    <svg viewBox={tool.viewBox} className={className} aria-hidden>
      <path d={tool.d} />
    </svg>
  );
}

export const toolColour = (tool: BlogTool) => ({ "--tc": tool.color }) as CSSProperties;

/** Still prints in a row of up to three; `all` gives each its number on /blog. */
export function PostPrintGrid({ posts, all, lang = "en" }: { posts: Post[]; all: Post[]; lang?: Lang }) {
  return (
    <ul className="bi-grid grid gap-12 md:grid-cols-3 md:gap-10">
      {posts.map((p, i) => (
        <Reveal key={p.slug} delay={i * 0.08} as="li">
          <PostPrint post={p} order={all.indexOf(p)} total={all.length} lang={lang} />
        </Reveal>
      ))}
    </ul>
  );
}
