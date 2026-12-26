import Link from "next/link";
import { cn } from "@/lib/cn";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

export type HeroPost = { slug: string; short: string; date: string; minutes: number };

// Back to front: the newest post is the top print. Hover fans the stack out.
const LAYERS = [
  "z-[1] translate-x-[22px] -translate-y-[14px] rotate-3 brightness-[0.45] group-hover:translate-x-[70px] group-hover:-translate-y-[6px] group-hover:rotate-[7deg]",
  "z-[2] translate-x-[11px] -translate-y-[7px] rotate-[1.5deg] brightness-[0.65] group-hover:translate-x-[36px] group-hover:-translate-y-[3px] group-hover:rotate-[3.5deg]",
  "z-[3] group-hover:-translate-x-[4px] group-hover:translate-y-[2px] group-hover:-rotate-1",
];

/**
 * The blog beside the room in the hero: the three newest covers as a stack of
 * prints. The stack and its label open /blog; the title opens the newest post.
 */
const text: Dict<{ blog: string; posts: string; newest: string }> = {
  en: { blog: "The blog", posts: "posts", newest: "Newest" },
  no: { blog: "Bloggen", posts: "innlegg", newest: "Sist ut" },
};

export function HeroBlogStack({
  lang,
  posts,
  count,
}: {
  lang: Lang;
  posts: HeroPost[];
  count: number;
}) {
  const t = text[lang];
  const newest = posts[0];
  if (!newest) return null;
  const back = posts.slice(0, 3).reverse();
  return (
    <div className="group flex w-full max-w-[300px] flex-col items-start sm:w-[268px]">
      <Link href={localePath(lang, "/blog/")} className="focus-ring block w-full">
        <span aria-hidden className="relative block aspect-video w-full">
          {back.map((p, i) => (
            <span
              key={p.slug}
              className={cn(
                "absolute inset-0 overflow-hidden rounded-[2px] border border-[color:var(--lit-edge)] bg-black shadow-[var(--cast)] transition-transform duration-[600ms] ease-[var(--ease-out)] motion-reduce:transition-none",
                LAYERS[i + 3 - back.length],
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/blog/${p.slug}/cover.svg`} alt="" width={1200} height={630} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </span>
          ))}
        </span>
        <span className="mt-3.5 block font-mono text-[10.5px] tracking-[0.16em] text-copper uppercase">
          {t.blog} · {count} {t.posts}
        </span>
      </Link>
      <Link href={localePath(lang, `/blog/${newest.slug}/`)} prefetch={false} className="focus-ring mt-1.5 block">
        <span className="block text-sm font-semibold text-fg transition-colors hover:text-copper">{t.newest} · {newest.short}</span>
        <span className="mt-1 block text-[13px] text-fg-3">
          {newest.date} · {newest.minutes} min
        </span>
      </Link>
    </div>
  );
}
