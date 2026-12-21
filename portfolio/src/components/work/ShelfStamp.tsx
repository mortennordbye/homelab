import type { WorkMeta } from "@/lib/work";
import { type Dict, type Lang } from "@/lib/i18n";

/**
 * The shelf's provenance line: volume count, the split, and the years the
 * periods span, all derived from the work index (decisions.md §12).
 */
const text: Dict<{ volumes: string; client: string; homelab: string; to: string }> = {
  en: { volumes: "volumes", client: "client", homelab: "homelab", to: "to" },
  no: { volumes: "bind", client: "kundeoppdrag", homelab: "homelab", to: "til" },
};

export function ShelfStamp({ items, lang }: { items: WorkMeta[]; lang: Lang }) {
  const t = text[lang];
  const homelab = items.filter((w) => w.kind === "homelab").length;
  const years = items.flatMap((w) => w.period.match(/\d{4}/g)?.map(Number) ?? []);

  return (
    <p className="font-mono text-xs text-fg-3">
      <span className="text-fg-2">{items.length}</span> {t.volumes}
      <span aria-hidden> · </span>
      <span className="text-fg-2">{items.length - homelab}</span> {t.client}
      <span aria-hidden> · </span>
      <span className="text-fg-2">{homelab}</span> {t.homelab}
      {years.length > 0 && (
        <>
          <span aria-hidden> · </span>
          <span className="text-fg-2">
            {Math.min(...years)} {t.to} {Math.max(...years)}
          </span>
        </>
      )}
    </p>
  );
}
