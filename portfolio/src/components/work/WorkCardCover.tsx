import type { WorkMeta } from "@/lib/work";
import { pickBrand } from "@/components/work/brand-icons";
import { coverSrc } from "@/lib/work-cover";
import type { Dict, Lang } from "@/lib/i18n";

const CLIENT: Dict<string> = { en: "client", no: "kunde" };

/**
 * Cover for portfolio cards: the project's own architecture as a small
 * blueprint (src/lib/work-cover.ts). A project with no diagram falls back to the
 * dominant stack tech's icon. Ground stays neutral, never green-on-green.
 */
export function WorkCardCover({ work, lang }: { work: WorkMeta; lang: Lang }) {
  const { brand } = pickBrand(work.stack);
  const isHomelab = work.kind === "homelab";
  const Icon = brand.Icon;

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, var(--surface) 0%, var(--bg) 72%)",
      }}
    >
      {work.arch ? (
        // The print filter turns the dark drawing into ink on paper: an SVG in
        // <img> never sees @media print.
        // eslint-disable-next-line @next/next/no-img-element -- static SVG, the optimizer adds nothing
        <img
          src={coverSrc(work.slug, work.arch)}
          alt=""
          width={400}
          height={225}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full print:[filter:invert(1)_hue-rotate(180deg)_brightness(1.15)]"
        />
      ) : (
        <>
      {/* One ring behind the mark instead of the 24px grid these covers used
          to carry. Same reasoning as the hero: a faint grid is the most
          common generated-UI background there is. */}
      <svg
        aria-hidden
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 400 225"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="var(--line-2)" strokeOpacity="0.55" strokeWidth="1">
          <circle cx="200" cy="100" r="66" />
          <circle cx="200" cy="100" r="104" />
        </g>
      </svg>

      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 45%, rgba(255, 255, 255, 0.035), transparent 65%)",
        }}
      />

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
        <Icon
          size={56}
          strokeWidth={1.4}
          style={{ color: "var(--accent)" }}
          aria-hidden
        />
        <span
          className="font-display text-[10px] uppercase tracking-[0.22em]"
          style={{ color: "var(--fg-3)" }}
        >
          {brand.label}
        </span>
      </div>
        </>
      )}

      <span
        className={
          "absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-display text-[9px] uppercase tracking-[0.2em] backdrop-blur-sm " +
          (isHomelab
            ? "border-line-2 bg-bg/40 text-fg-2"
            : "border-accent/40 bg-bg/40 text-accent")
        }
      >
        <span
          className={
            "h-1 w-1 rounded-full " +
            (isHomelab
              ? "bg-fg-2"
              : "bg-accent shadow-[0_0_6px_var(--accent)]")
          }
        />
        {isHomelab ? "homelab" : CLIENT[lang]}
      </span>

      <span className="absolute bottom-2 left-2 font-display text-[9px] uppercase tracking-[0.2em] text-fg-3">
        /{work.slug}
      </span>
    </div>
  );
}
