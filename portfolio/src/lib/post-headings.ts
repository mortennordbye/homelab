/** A heading in a post, as the table of contents lists it. */
export type PostHeading = { depth: 2 | 3 | 4; text: string; id: string };

/** GitHub-style ids; a repeated title gets -1, -2 in document order. */
export function createSlugger() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base =
      text
        .toLowerCase()
        .trim()
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .replace(/\s+/g, "-") || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
}
