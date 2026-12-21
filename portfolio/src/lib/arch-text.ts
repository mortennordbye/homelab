import type { Architecture } from "@/content/schemas";

/** The Norwegian text of one diagram, keyed by the ids in its <slug>.arch.ts. */
export type ArchText = {
  groups?: Record<string, string>;
  nodes: Record<
    string,
    { label?: string; role?: string; scale?: string; why?: string; links?: string[] }
  >;
  /** Keyed "from>to". */
  edges?: Record<string, string>;
};

/**
 * The diagram with its text swapped and the layout kept. Throws during the
 * build when a group, an edge label or a node's detail text has no
 * translation, so a new node cannot ship half English.
 */
export function localizeArch(arch: Architecture, text: ArchText, slug: string): Architecture {
  const miss = (what: string): never => {
    throw new Error(`${slug}.arch.no.ts: no Norwegian text for ${what}`);
  };
  return {
    ...arch,
    groups: arch.groups?.map((g) => ({ ...g, label: text.groups?.[g.id] ?? miss(`group ${g.id}`) })),
    nodes: arch.nodes.map((n) => {
      const t = text.nodes[n.id];
      if (!n.detail) return t?.label ? { ...n, label: t.label } : n;
      if (!t) return miss(`node ${n.id}`);
      const d = n.detail;
      return {
        ...n,
        label: t.label ?? n.label,
        detail: {
          ...d,
          role: d.role === undefined ? undefined : (t.role ?? miss(`${n.id}.role`)),
          scale: d.scale === undefined ? undefined : (t.scale ?? miss(`${n.id}.scale`)),
          why: d.why === undefined ? undefined : (t.why ?? miss(`${n.id}.why`)),
          links: d.links?.map((l, i) => ({ ...l, label: t.links?.[i] ?? miss(`${n.id}.links[${i}]`) })),
        },
      };
    }),
    edges: arch.edges.map((e) =>
      e.label === undefined
        ? e
        : { ...e, label: text.edges?.[`${e.from}>${e.to}`] ?? miss(`edge ${e.from}>${e.to}`) },
    ),
  };
}
