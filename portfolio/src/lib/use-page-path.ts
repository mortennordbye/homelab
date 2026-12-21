import { usePathname } from "next/navigation";

/**
 * The public path of the page. English pages are rewritten to /en/ and render
 * there on the server, while the browser shows the path without it: reading
 * usePathname() directly makes the two renders differ and breaks hydration.
 */
export function usePagePath(): string {
  return (usePathname() ?? "/").replace(/^\/en(?=\/|$)/, "") || "/";
}
