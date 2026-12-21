import { cn } from "@/lib/cn";

type Props = {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "between";
  cta?: React.ReactNode;
  /** 1 for the first section of a page that has no other h1. */
  level?: 1 | 2;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  cta,
  level = 2,
}: Props) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        align === "between" && "md:flex-row md:items-end md:justify-between md:gap-12",
      )}
    >
      <div className="max-w-2xl">
        {/* The label carries a brass rule, so a flat section is drawn with the
            same material as the hardware on the rendered shelf. */}
        {eyebrow && <p><span className="section-label">{eyebrow}</span></p>}
        <H className={cn("text-h1 text-fg", eyebrow ? "mt-4" : "")}>{title}</H>
        {description && (
          <p className="mt-4 max-w-xl text-fg-2">{description}</p>
        )}
      </div>
      {cta && <div className="shrink-0">{cta}</div>}
    </div>
  );
}
