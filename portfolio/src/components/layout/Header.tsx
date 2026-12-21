"use client";

import Link from "next/link";
import { usePagePath } from "@/lib/use-page-path";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Menu, Close, ArrowUpRight } from "@/components/icons";
import { site } from "@/content/site";
import { siteNo } from "@/content/no/site";
import { localePath, switchPath, type Dict, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { PaletteLauncher } from "@/components/PaletteLauncher";
import { setPostAppearance } from "@/lib/post-appearance";
import { usePostAppearance } from "@/components/blog/PostAppearanceSync";

type NavItem = { href: string; label: string };

// Contact is promoted to a button on the right, so it is not also a link in the
// inline list. Built once per language at module scope: the scroll-spy effect
// depends on these arrays and re-running it every render would re-bind the listener.
function navFor(lang: Lang) {
  const t = lang === "no" ? siteNo : site;
  const local = (i: NavItem) => ({ ...i, href: localePath(lang, i.href) });
  const nav = t.nav.filter((i) => i.href !== t.headerCta.href);
  // Front page anchors first, then the entries that open another page, split by a rule.
  const anchors = nav.filter((i) => i.href.startsWith("/#"));
  const onPage = anchors.map(local);
  const away = nav.filter((i) => !i.href.startsWith("/#")).map(local);
  return {
    home: localePath(lang, "/"),
    cta: local(t.headerCta),
    away,
    items: [...onPage, ...away],
    // Below lg the nav sits in the menu; the blog keeps a visible link in the bar.
    blog: away.find((i) => i.href.endsWith("/blog/")),
    // The home page sections the hash entries point at, in document order.
    spyIds: anchors.map((i) => i.href.slice(2)),
  };
}

const NAVS: Dict<ReturnType<typeof navFor>> = { en: navFor("en"), no: navFor("no") };

const text: Dict<{
  openMenu: string;
  closeMenu: string;
  toDark: string;
  toLight: string;
  dark: string;
  light: string;
  switchLabel: string;
  switchName: string;
}> = {
  en: {
    openMenu: "Open menu",
    closeMenu: "Close menu",
    toDark: "Show the post on a dark page",
    toLight: "Show the post on a light page",
    dark: "Dark",
    light: "Light",
    switchLabel: "NO",
    switchName: "NO, norsk side",
  },
  no: {
    openMenu: "Åpne menyen",
    closeMenu: "Lukk menyen",
    toDark: "Vis innlegget på mørk bakgrunn",
    toLight: "Vis innlegget på lys bakgrunn",
    dark: "Mørk",
    light: "Lys",
    switchLabel: "EN",
    switchName: "EN, English version",
  },
};

// A section counts as current once its top passes under the header.
const SPY_OFFSET = 140;

// A post page, not the /blog index: the only place the reading mode applies.
const POST_PATH = /^(\/no)?\/blog\/[^/]+\/?$/;

export function Header({ lang }: { lang: Lang }) {
  const { home, cta, away: AWAY, items: ITEMS, blog: BLOG, spyIds } = NAVS[lang];
  const t = text[lang];
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<string | null>(null);
  const pathname = usePagePath();
  const isPost = POST_PATH.test(pathname ?? "");
  const atHome = pathname === home || `${pathname}/` === home;
  // A page with no Norwegian version switches to the Norwegian front page.
  const otherLang = switchPath(lang, pathname ?? "/") ?? "/no/";
  const mode = usePostAppearance();

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  // The button names the mode it switches to.
  const toggleMode = () => setPostAppearance(mode === "light" ? "dark" : "light");

  // One listener drives both the sticky treatment and the scroll spy. Without
  // the spy the hash entries could never read as active: `pathname` is "/" and
  // never "/#about", so comparing the two always failed.
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      if (!atHome) {
        setSection(null);
        return;
      }
      let current: string | null = null;
      for (const id of spyIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= SPY_OFFSET) current = id;
      }
      setSection(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [atHome, spyIds]);

  const activeHref = useMemo(() => {
    const route = AWAY.find((i) => pathname === i.href || pathname?.startsWith(i.href + "/"));
    if (route) return route.href;
    if (atHome && section) return `${home}#${section}`;
    return null;
  }, [AWAY, atHome, home, pathname, section]);

  // Smooth-scroll for in-page anchors when we're already on the home page.
  const onAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith(`${home}#`)) return;
    if (!atHome) return;
    const id = href.slice(home.length + 1);
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (history.replaceState) history.replaceState(null, "", `#${id}`);
    if (open) setOpen(false);
  };

  return (
    <header
      className={cn(
        "fixed top-0 right-0 left-0 z-50 transition-all duration-300",
        // Solid ground, no blur: glass is not one of the four materials.
        // A post page may be light, so its header is solid from the top.
        scrolled || isPost ? "border-b border-line bg-bg" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto grid max-w-[var(--container-wide)] grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-3 md:px-8">
        {/* The wordmark is the only UI-sized use of the display face — `.font-display`
            is mapped to the body face, so the display face is set here and inherited. */}
        <Link
          href={home}
          style={{ fontFamily: "var(--font-display-face), ui-serif, Georgia, serif" }}
          className="focus-ring flex items-center gap-3"
        >
          <span className="border-b-2 border-brass pb-[3px] text-[19px] leading-none text-fg">
            N
          </span>
          {/* The link's name is its visible text (WCAG 2.5.3). Phones hide the
              name line, so they get it as screen-reader text instead. */}
          <span className="sr-only sm:hidden">Morten V. Nordbye</span>
          <span className="hidden sm:block">
            <span className="block text-[15px] leading-tight tracking-tight text-fg">
              Morten V. Nordbye
            </span>
            <span className="block font-mono text-[9.5px] tracking-[0.2em] text-fg-3 uppercase">
              {site.role}
            </span>
          </span>
        </Link>

        <nav className="relative hidden justify-self-center lg:flex lg:items-center lg:gap-7">
          {ITEMS.map((item) => {
            const active = activeHref === item.href;
            const away = AWAY.includes(item);
            return (
              <Fragment key={item.href}>
                {item === AWAY[0] && <span aria-hidden className="-mx-1.5 h-4 w-px bg-line-2" />}
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => onAnchorClick(e, item.href)}
                  className={cn(
                    "group focus-ring relative inline-flex items-center gap-[5px] py-1.5 text-[13.5px] font-medium transition-colors hover:text-fg",
                    active ? "text-fg" : "text-fg-2",
                    // The active mark is a short brass tick above the word — the
                    // plate position from the shelf, not an underline.
                    active &&
                      "before:absolute before:top-0 before:left-0 before:h-px before:w-[18px] before:bg-brass-hi before:content-['']",
                  )}
                >
                  {item.label}
                  {away && <AwayMark active={active} size={10} />}
                </Link>
              </Fragment>
            );
          })}
        </nav>

        <div className="col-start-3 flex items-center justify-end gap-3">
          <Link
            href={cta.href}
            onClick={(e) => onAnchorClick(e, cta.href)}
            className="focus-ring hidden rounded-[2px] border border-fg px-4 py-1.5 text-[13px] text-fg transition-colors hover:border-copper hover:text-copper sm:inline-flex"
          >
            {cta.label}
          </Link>
          {BLOG && (
            <Link
              href={BLOG.href}
              aria-current={activeHref === BLOG.href ? "page" : undefined}
              className={cn(
                "focus-ring px-1 py-1.5 text-[14px] font-medium transition-colors hover:text-fg lg:hidden",
                activeHref === BLOG.href ? "text-fg" : "text-fg-2",
              )}
            >
              {BLOG.label}
            </Link>
          )}
          {isPost && (
            <button
              type="button"
              onClick={toggleMode}
              aria-label={mode === "light" ? t.toDark : t.toLight}
              className="focus-ring inline-flex h-6 items-center rounded-[2px] border border-line-2 px-2 font-mono text-[11px] text-fg-3 transition-colors hover:border-copper hover:text-copper"
            >
              {mode === "light" ? t.dark : t.light}
            </button>
          )}
          <Link
            href={otherLang}
            hrefLang={lang === "no" ? "en" : "nb"}
            lang={lang === "no" ? "en" : "nb"}
            aria-label={t.switchName}
            className="focus-ring inline-flex h-6 items-center rounded-[2px] border border-line-2 px-2 font-mono text-[11px] text-fg-3 transition-colors hover:border-copper hover:text-copper"
          >
            {t.switchLabel}
          </Link>
          {/* Wrapped rather than toggled with a display utility: PaletteLauncher
              sets its own `inline-flex`, which wins over a `hidden` passed in. */}
          <span className="hidden lg:block">
            <PaletteLauncher lang={lang} />
          </span>
          <span className="lg:hidden">
            <PaletteLauncher lang={lang} compact />
          </span>
          <button
            type="button"
            aria-label={open ? t.closeMenu : t.openMenu}
            aria-expanded={open}
            className="focus-ring p-1 text-fg-2 hover:text-fg lg:hidden"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <Close size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line bg-bg lg:hidden">
          <nav className="mx-auto flex max-w-[var(--container-wide)] flex-col gap-1 px-5 py-6">
            {ITEMS.map((item) => (
              <Fragment key={item.href}>
                {item === AWAY[0] && <span aria-hidden className="mx-3 my-2 h-px bg-line" />}
                <Link
                  href={item.href}
                  aria-current={activeHref === item.href ? "page" : undefined}
                  onClick={(e) => onAnchorClick(e, item.href)}
                  className={cn(
                    "group focus-ring flex items-center gap-2 px-3 py-3 text-base hover:text-fg",
                    activeHref === item.href ? "text-fg" : "text-fg-2",
                  )}
                >
                  {item.label}
                  {AWAY.includes(item) && <AwayMark active={activeHref === item.href} size={11} />}
                </Link>
              </Fragment>
            ))}
            <Link
              href={cta.href}
              onClick={(e) => onAnchorClick(e, cta.href)}
              className="focus-ring mt-2 rounded-[2px] border border-fg px-3 py-3 text-center text-base text-fg hover:border-copper hover:text-copper"
            >
              {cta.label}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

// Marks a nav entry that leaves the front page for another page.
function AwayMark({ active, size }: { active: boolean; size: number }) {
  return (
    <ArrowUpRight
      size={size}
      strokeWidth={2}
      className={cn(
        "transition-colors group-hover:text-copper",
        active ? "text-copper" : "text-fg-3",
      )}
    />
  );
}
