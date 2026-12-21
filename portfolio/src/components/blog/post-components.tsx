import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactNode } from "react";
import { Callout } from "@/components/primitives/Callout";
import { CopyButton } from "@/components/blog/CopyButton";
import { imageSize } from "@/lib/image-size";

/* The pieces a post prints in its reading column. Plain elements: `.post-prose`
   in app/blog/post.css styles them for both reading modes. Hugo shortcodes map
   onto the capitalised ones one to one. */

function Heading({ as: Tag, id, children }: { as: "h2" | "h3" | "h4"; id?: string; children?: ReactNode }) {
  return (
    <Tag id={id}>
      {id && (
        <a className="post-anchor" href={`#${id}`} aria-label="Link to this section">
          #
        </a>
      )}
      {children}
    </Tag>
  );
}

function Img({ src, alt, title, width = "100%" }: { src: string; alt: string; title?: string; width?: string }) {
  const full = width === "100%";
  return (
    <figure className={full ? "post-figure" : "post-figure post-figure--mark"} style={full ? undefined : { width }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} title={title} {...imageSize(src)} loading="lazy" decoding="async" />
      {full && title && <figcaption>{title}</figcaption>}
    </figure>
  );
}

function Figure({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className="post-figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} {...imageSize(src)} loading="lazy" decoding="async" />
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
      <p className="post-label">{tone === "warn" ? "Watch" : "Note"}</p>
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
        {badge && <span className="post-label">{badge}</span>}
      </p>
      {subheader && <p className="post-label">{subheader}</p>}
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

function Code({ children, ...rest }: ComponentProps<"pre"> & { "data-language"?: string }) {
  const lang = rest["data-language"];
  return (
    <div className="post-code">
      <div className="post-code__head">
        <span>{lang && lang !== "text" ? lang : "code"}</span>
        <CopyButton what="code" />
      </div>
      <pre {...rest}>{children}</pre>
    </div>
  );
}

export const postComponents: MDXComponents = {
  h2: (p) => <Heading as="h2" {...p} />,
  h3: (p) => <Heading as="h3" {...p} />,
  h4: (p) => <Heading as="h4" {...p} />,
  a: ({ href, children }) => {
    const external = href?.startsWith("http");
    return (
      <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
        {children}
      </a>
    );
  },
  pre: Code,
  Callout,
  Img,
  Figure,
  Gallery,
  Note,
  Timeline,
  TimelineItem,
  GitHubRepo,
};
