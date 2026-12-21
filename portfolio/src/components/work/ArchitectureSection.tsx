"use client";

import { useMemo, useState } from "react";
import type { Architecture } from "@/content/schemas";
import type { Lang } from "@/lib/i18n";
import { ArchitectureDiagram } from "./ArchitectureDiagram";
import { ArchitectureDrawer } from "./ArchitectureDrawer";

export function ArchitectureSection({ arch, lang = "en" }: { arch: Architecture; lang?: Lang }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const selectedNode = useMemo(
    () => arch.nodes.find((n) => n.id === selectedId) ?? null,
    [arch.nodes, selectedId],
  );

  return (
    <>
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <ArchitectureDiagram
            arch={arch}
            lang={lang}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            onSelect={setSelectedId}
          />
        </div>
      </div>

      <ArchitectureDrawer
        node={selectedNode}
        lang={lang}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
}
