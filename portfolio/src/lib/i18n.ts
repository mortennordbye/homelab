export const LANGS = ["en", "no"] as const;
export type Lang = (typeof LANGS)[number];

/** BCP 47 tag for <html lang>, hreflang and inLanguage. The URL says "no". */
export const HTML_LANG: Record<Lang, string> = { en: "en", no: "nb" };

export function isLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

/** Text in both languages. A missing Norwegian key fails the typecheck. */
export type Dict<T> = Record<Lang, T>;

// Pages that have a Norwegian version. A link to any other page stays English.
const NORWEGIAN_PAGES = [/^\/(#.*)?$/, /^\/services\//, /^\/work\//, /^\/blog\//, /^\/infrastructure\/?(#.*)?$/, /^\/place\/?(#.*)?$/];

export function hasNorwegian(path: string): boolean {
  return NORWEGIAN_PAGES.some((re) => re.test(path));
}

/** The path of a page in a language. English has no prefix. */
export function localePath(lang: Lang, path: string): string {
  if (lang === "en" || !path.startsWith("/") || !hasNorwegian(path)) return path;
  return `/no${path}`;
}

/** The same page in the other language, or null when it has no Norwegian version. */
export function switchPath(lang: Lang, pathname: string): string | null {
  if (lang === "no") return pathname.replace(/^\/no(?=\/|$)/, "") || "/";
  return hasNorwegian(pathname) ? `/no${pathname}` : null;
}
