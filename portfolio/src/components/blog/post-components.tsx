import type { MDXComponents } from "mdx/types";
import type { ReactNode } from "react";
import { mdxComponents } from "@/components/work/mdx-components";

/* The pieces a post prints on its sheet. Ink and brass only: these sit on
   paper, where green fails contrast. Hugo shortcodes map onto them one to one. */

function Img({ src, alt, title, width = "100%" }: { src: string; alt: string; title?: string; width?: string }) {
  const full = width === "100%";
  return (
    <figure className={full ? "post-figure" : "post-figure post-figure--mark"} style={full ? undefined : { width }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} title={title} loading="lazy" decoding="async" />
      {full && title && <figcaption>{title}</figcaption>}
    </figure>
  );
}

function Figure({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className="post-figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" decoding="async" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

function Gallery({ children }: { children: ReactNode }) {
  return <div className="post-gallery">{children}</div>;
}

function Note({ tone, children }: { tone?: "warn"; children: ReactNode }) {
  return (
    <aside className="post-note">
      <p className="paper-label">{tone === "warn" ? "Watch" : "Note"}</p>
      <div>{children}</div>
    </aside>
  );
}

function Timeline({ children }: { children: ReactNode }) {
  return <ol className="post-timeline">{children}</ol>;
}

function TimelineItem({
  header,
  subheader,
  badge,
  children,
}: {
  header: string;
  subheader?: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <p className="post-timeline__head">
        <span>{header}</span>
        {badge && <span className="paper-label">{badge}</span>}
      </p>
      {subheader && <p className="paper-label">{subheader}</p>}
      <div>{children}</div>
    </li>
  );
}

function GitHubRepo({ repo }: { repo: string }) {
  return (
    <p className="post-repo">
      <a href={`https://github.com/${repo}`} target="_blank" rel="noopener noreferrer">
        github.com/{repo}
      </a>
    </p>
  );
}

export const postComponents: MDXComponents = {
  ...mdxComponents,
  // Shiki has already inked the block; the inline-code pill must not wrap it.
  pre: ({ children, ...rest }) => (
    <pre {...rest} className="post-code">
      {children}
    </pre>
  ),
  Img,
  Figure,
  Gallery,
  Note,
  Timeline,
  TimelineItem,
  GitHubRepo,
};
