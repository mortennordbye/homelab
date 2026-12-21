import { notFound } from "next/navigation";
import { LANGS, isLang, type Lang } from "@/lib/i18n";

export type LangParams = { params: Promise<{ lang: string }> };

/** The page's language, or a 404 for a language the page has no version in. */
export async function pageLang(
  params: Promise<{ lang: string }>,
  langs: readonly Lang[] = LANGS,
): Promise<Lang> {
  const { lang } = await params;
  if (!isLang(lang) || !langs.includes(lang)) notFound();
  return lang;
}
