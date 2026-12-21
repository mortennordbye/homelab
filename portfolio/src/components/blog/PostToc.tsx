"use client";

import { useEffect, useState } from "react";
import type { PostHeading } from "@/lib/post-headings";
import { cn } from "@/lib/cn";
import type { Dict, Lang } from "@/lib/i18n";

type Section = { h: PostHeading; subs: PostHeading[] };

function sections(headings: PostHeading[]): Section[] {
  const out: Section[] = [];
  for (const h of headings) {
    if (h.depth === 2) out.push({ h, subs: [] });
    else if (h.depth === 3 && out.length) out[out.length - 1].subs.push(h);
  }
  return out;
}

// A heading is current once its top passes this line under the fixed header.
const SPY_LINE = 140;

const TITLE: Dict<string> = { en: "On this page", no: "På denne siden" };

/**
 * "On this page": h2 entries, with the h3 entries of the current section only.
 * Without JavaScript the h2 links still work; the spy adds the current mark.
 */
export function PostToc({ headings, lang = "en" }: { headings: PostHeading[]; lang?: Lang }) {
  const [current, setCurrent] = useState<string | null>(null);
  const list = sections(headings);

  useEffect(() => {
    const els = headings
      .filter((h) => h.depth <= 3)
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);
    let frame = 0;
    const update = () => {
      frame = 0;
      let id: string | null = null;
      for (const el of els) if (el.getBoundingClientRect().top <= SPY_LINE) id = el.id;
      setCurrent(id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [headings]);

  const openSection = list.find((s) => s.h.id === current || s.subs.some((h) => h.id === current));

  return (
    <nav className="post-toc" aria-labelledby="post-toc-title">
      <p className="post-toc__title" id="post-toc-title">
        {TITLE[lang]}
      </p>
      <ol>
        {list.map((s) => (
          <li key={s.h.id}>
            <a href={`#${s.h.id}`} aria-current={current === s.h.id ? "true" : undefined} className={cn(current === s.h.id && "is-current")}>
              {s.h.text}
            </a>
            {s.subs.length > 0 && s === openSection && (
              <ol>
                {s.subs.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} aria-current={current === h.id ? "true" : undefined} className={cn(current === h.id && "is-current")}>
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The table of contents for screens without the margin column: every h2 and h3, folded. */
export function PostTocFolded({ headings, lang = "en" }: { headings: PostHeading[]; lang?: Lang }) {
  return (
    <details className="post-toc-folded">
      <summary>{TITLE[lang]}</summary>
      <ol>
        {sections(headings).map((s) => (
          <li key={s.h.id}>
            <a href={`#${s.h.id}`}>{s.h.text}</a>
            {s.subs.length > 0 && (
              <ol>
                {s.subs.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}
