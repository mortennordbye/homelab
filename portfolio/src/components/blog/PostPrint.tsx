import Link from "next/link";
import { Reveal } from "@/components/primitives/Reveal";
import type { CSSProperties } from "react";
import { BLOG_TOOLS, type BlogTool } from "@/content/blog-tools";
import { formatPostDate, type Post } from "@/lib/posts";
import "@/app/[lang]/blog/blog-index.css";

/** A post as a lit print: the cover, the tool's light and die, and the caption.
 *  Links into posts never prefetch: a post prefetch preloads the post's images. */
export function PostPrint({
  post: p,
  order,
  total,
  thread = false,
  eager = false,
}: {
  post: Post;
  order: number;
  total: number;
  /** The thread to the post's date on the /blog spine. */
  thread?: boolean;
  eager?: boolean;
}) {
  const latest = order === 0;
  const no = total - order;
  const tool = BLOG_TOOLS[p.tools[0]];
  const [day, month] = formatPostDate(p.date, "short").split(" ");
  return (
    <article className="bi-ti" style={{ ...toolColour(tool), "--i": order } as CSSProperties} data-tools={p.tools.join(" ")}>
      <Link href={`/blog/${p.slug}/`} prefetch={false} className="bi-piece">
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
                Latest
              </span>
            ) : (
              <span className="bi-no">No. {String(no).padStart(2, "0")}</span>
            )}
            <span className="bi-tn">{tool.name}</span>
            <time dateTime={p.date}>{formatPostDate(p.date, "short")}</time>
            <span>{p.minutes} min</span>
          </p>
          <h3 className="bi-title">{p.title}</h3>
          <p className="bi-desc">{p.description}</p>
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
export function PostPrintGrid({ posts, all }: { posts: Post[]; all: Post[] }) {
  return (
    // Posts are English on every page, the Norwegian one included.
    <ul lang="en" className="bi-grid grid gap-12 md:grid-cols-3 md:gap-10">
      {posts.map((p, i) => (
        <Reveal key={p.slug} delay={i * 0.08} as="li">
          <PostPrint post={p} order={all.indexOf(p)} total={all.length} />
        </Reveal>
      ))}
    </ul>
  );
}
