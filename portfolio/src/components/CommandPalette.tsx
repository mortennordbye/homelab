"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { usePagePath } from "@/lib/use-page-path";
import { site } from "@/content/site";
import { siteNo } from "@/content/no/site";
import { localePath, type Dict, type Lang } from "@/lib/i18n";
import {
  PHOS_DIM,
  PHOS_LIT,
  PHOS_BRIGHT,
  GLOW,
  GLOW_BRIGHT,
  BEZEL_STYLE,
  SCREEN_STYLE,
  SCANLINES_STYLE,
} from "@/lib/phosphor";

type WorkItem = { slug: string; title: string };
type ServiceItem = { slug: string; title: string };
type PostItem = { slug: string; title: string };

type Command = {
  id: string;
  label: string;
  hint?: string;
  run: () => void | Promise<void>;
};

type Props = {
  lang: Lang;
  work: WorkItem[];
  services: ServiceItem[];
  posts: PostItem[];
};

// The slice of /api/v1/infra the screen prints. Everything shown must come
// from here: the screen is only allowed to say what is true.
type Infra = {
  nodes?: { ready: number; total: number; list?: { name: string; role: string; ready: boolean }[] };
  argocd?: { sync: string };
  cert?: { notAfter: string };
};

const noSubscribe = () => () => {};

// The commands stay English, as in any shell; the hints and the chrome follow the page.
const text: Dict<{
  top: string;
  goTo: string;
  work: string;
  posts: string;
  services: string;
  user: string;
  bio: string;
  live: string;
  noFeed: string;
  brand: string;
  clear: string;
  close: string;
  location: string;
  nodesReady: string;
  reading: string;
  name: string;
  placeholder: string;
  help: string;
}> = {
  en: {
    top: "scroll to top",
    goTo: "scroll to",
    work: "list case studies",
    posts: "list posts",
    services: "list services",
    user: "print user",
    bio: "short bio",
    live: "live from the cluster",
    noFeed: "status feed not loaded — try again in a moment",
    brand: "colour, type and the rules",
    clear: "clear buffer",
    close: "close palette",
    location: site.location,
    nodesReady: "nodes ready",
    reading: "genesis · reading cluster status…",
    name: "Command palette",
    placeholder: "try cd work, whoami, kubectl get nodes…",
    help: "↑↓ move · ↵ run · esc close",
  },
  no: {
    top: "til toppen",
    goTo: "gå til",
    work: "vis prosjektene",
    posts: "vis innleggene",
    services: "vis tjenestene",
    user: "vis brukeren",
    bio: "kort om meg",
    live: "direkte fra clusteret",
    noFeed: "statusen er ikke lastet ennå, prøv igjen om litt",
    brand: "farger, skrift og reglene",
    clear: "tøm skjermen",
    close: "lukk paletten",
    location: "Oslo, Norge",
    nodesReady: "noder klare",
    reading: "genesis · leser status fra clusteret…",
    name: "Kommandopalett",
    placeholder: "prøv cd work, whoami, kubectl get nodes…",
    help: "↑↓ flytt · ↵ kjør · esc lukk",
  },
};

export function CommandPalette({ lang, work, services, posts }: Props) {
  const t = text[lang];
  const home = localePath(lang, "/");
  const router = useRouter();
  const pathname = usePagePath();

  // False while hydrating, so the server and first client render agree.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [output, setOutput] = useState<string[]>([]);
  const [infra, setInfra] = useState<Infra | null>(null);
  // Solved when the feed arrives, not in render — Date.now() is impure there.
  const [certDays, setCertDays] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Close on route change.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  // Fetched once per session, on first open: the status line and the node
  // table print from it, and a palette nobody opens costs no request.
  useEffect(() => {
    if (!open || infra) return;
    let cancelled = false;
    fetch("/api/v1/infra")
      .then((r) => r.json())
      .then((d: Infra) => {
        if (cancelled) return;
        setInfra(d);
        if (d.cert?.notAfter) {
          setCertDays(
            Math.max(0, Math.round((Date.parse(d.cert.notAfter) - Date.now()) / 86400000)),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, infra]);

  const close = () => {
    setOpen(false);
    setQuery("");
    setSelected(0);
  };

  const openPalette = () => {
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // Build command registry.
  const commands: Command[] = useMemo(() => {
    const print = (lines: string[]) => setOutput((o) => [...o, ...lines]);

    // Jump to a section: smooth-scroll if already on /, otherwise navigate.
    const atHome = pathname === home || `${pathname}/` === home;
    const jump = (path: string) => {
      const href = localePath(lang, path);
      if (path.startsWith("/#") && atHome) {
        const id = path.slice(2);
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      } else {
        router.push(href);
      }
    };

    const list: Command[] = [
      {
        id: "cd /",
        label: "cd /",
        hint: t.top,
        run: () => {
          if (atHome) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            router.push(home);
          }
        },
      },
      ...site.nav.map((n) => ({
        id: `cd ${n.label.toLowerCase()}`,
        label: `cd ${n.label.toLowerCase()}`,
        hint: n.href.startsWith("/#") ? `${t.goTo} ${n.href.slice(1)}` : n.href,
        run: () => jump(n.href),
      })),
      {
        id: "ls work",
        label: "ls work",
        hint: t.work,
        run: () => print(["work/", ...work.map((w) => `  ${w.slug.padEnd(36)} ${w.title}`)]),
      },
      {
        id: "ls blog",
        label: "ls blog",
        hint: t.posts,
        run: () => print(["blog/", ...posts.map((p) => `  ${p.slug.padEnd(36)} ${p.title}`)]),
      },
      // The hint carries the title, so typing a word from it finds the post.
      ...posts.map((p) => ({
        id: `cat blog/${p.slug}`,
        label: `cat blog/${p.slug}`,
        hint: p.title,
        run: () => jump(`/blog/${p.slug}/`),
      })),
      {
        id: "ls services",
        label: "ls services",
        hint: t.services,
        run: () =>
          print(["services/", ...services.map((s) => `  ${s.slug.padEnd(36)} ${s.title}`)]),
      },
      {
        id: "whoami",
        label: "whoami",
        hint: t.user,
        run: () =>
          print([
            `morten · ${site.role.toLowerCase()} · ${t.location.toLowerCase()}`,
            `uid=1000(morten) gid=1000(homelab) groups=docker,kvm,wheel`,
          ]),
      },
      {
        id: "cat about.md",
        label: "cat about.md",
        hint: t.bio,
        run: () => print([(lang === "no" ? siteNo : site).description]),
      },
      // Replaced the invented htop table: this one prints the same feed the
      // /infrastructure page reads, so the screen never shows a made-up number.
      {
        id: "kubectl get nodes",
        label: "kubectl get nodes",
        hint: t.live,
        run: () => {
          const nodes = infra?.nodes?.list;
          if (!nodes?.length) {
            print([t.noFeed]);
            return;
          }
          print([
            `NAME${" ".repeat(18)}ROLE${" ".repeat(11)}STATUS`,
            ...nodes.map(
              (n) =>
                `${n.name.padEnd(22)}${n.role.padEnd(15)}${n.ready ? "Ready" : "NotReady"}`,
            ),
          ]);
        },
      },
      {
        id: "cd fun",
        label: "cd fun",
        hint: "/fun",
        run: () => jump("/fun"),
      },
      {
        id: "cd brand",
        label: "cd brand",
        hint: "/brand",
        run: () => jump("/brand"),
      },
      {
        id: "cat brand.md",
        label: "cat brand.md",
        hint: t.brand,
        run: () => jump("/brand"),
      },
      {
        id: "clear",
        label: "clear",
        hint: t.clear,
        run: () => setOutput([]),
      },
      {
        id: "exit",
        label: "exit",
        hint: t.close,
        run: () => close(),
      },
    ];

    // Dedupe by id — `site.nav` may emit entries (e.g. "cd contact") that
    // are also defined as hard-coded smooth-scroll commands below. Keep the
    // last definition so the smooth-scroll variants win.
    const seen = new Map<string, Command>();
    for (const cmd of list) seen.set(cmd.id, cmd);
    return [...seen.values()];
  }, [router, pathname, work, services, posts, infra, lang, t, home]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.hint?.toLowerCase().includes(q),
    );
  }, [commands, query]);

  // Global key listener.
  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else openPalette();
        return;
      }
      if (e.key === "/" && !inEditable && !open) {
        e.preventDefault();
        openPalette();
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        close();
      }
    };
    const onOpenEvent = () => openPalette();
    window.addEventListener("keydown", onKey);
    window.addEventListener("palette:open", onOpenEvent as EventListener);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("palette:open", onOpenEvent as EventListener);
    };
  }, [mounted, open]);

  // Reset selection when filter narrows past it.
  const lastIndex = Math.max(0, filtered.length - 1);
  if (selected > lastIndex) setSelected(lastIndex);

  if (!mounted) return null;

  const run = (cmd: Command) => {
    void cmd.run();
    if (
      cmd.id.startsWith("cd ") ||
      cmd.id === "exit"
    ) {
      close();
    } else {
      setQuery("");
    }
  };

  const statusLine = infra
    ? [
        "genesis",
        infra.nodes ? `${infra.nodes.ready}/${infra.nodes.total} ${t.nodesReady}` : null,
        infra.argocd ? `argocd ${infra.argocd.sync.toLowerCase()}` : null,
        certDays !== null ? `cert ${certDays}d` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : t.reading;

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.name}
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 px-4 pt-[10vh]"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          {/* The bezel. This surface reflects like everything else on the desk;
              only what is inside it emits. */}
          <div className="w-full max-w-3xl rounded-lg p-3.5" style={BEZEL_STYLE}>
            <div
              className="relative overflow-hidden rounded font-mono text-[13px] leading-relaxed"
              style={SCREEN_STYLE}
            >
              {/* Scanlines. Legitimate here — this is an actual screen. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
                style={SCANLINES_STYLE}
              />

              {/* Status line — read from the cluster, never invented. */}
              <div className="px-5 pt-4 text-[11.5px]" style={{ color: PHOS_DIM }}>
                {statusLine}
              </div>

              {/* Buffer (command output) */}
              {output.length > 0 && (
                <div
                  className="phosphor-scroll max-h-64 overflow-y-auto px-5 pt-3 whitespace-pre"
                  style={{ color: PHOS_LIT }}
                >
                  {output.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}

              {/* Prompt row */}
              <div className="flex items-center gap-2 px-5 py-3">
                <span className="select-none whitespace-nowrap">
                  <span style={{ color: PHOS_LIT, textShadow: GLOW }}>morten@genesis</span>
                  <span style={{ color: PHOS_DIM }}>:</span>
                  <span className="text-copper">{pathname}</span>
                  <span style={{ color: PHOS_DIM }}>$</span>
                </span>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setSelected((s) => Math.min(s + 1, filtered.length - 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setSelected((s) => Math.max(s - 1, 0));
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      const cmd = filtered[selected];
                      if (cmd) run(cmd);
                    }
                  }}
                  role="combobox"
                  aria-expanded={true}
                  aria-controls="palette-listbox"
                  aria-activedescendant={
                    filtered[selected] ? `palette-opt-${filtered[selected].id}` : undefined
                  }
                  placeholder={t.placeholder}
                  className="w-full flex-1 caret-accent bg-transparent focus:outline-none"
                  style={{ color: PHOS_BRIGHT, textShadow: GLOW_BRIGHT }}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              {/* Suggestions */}
              <ul
                id="palette-listbox"
                role="listbox"
                className="phosphor-scroll max-h-72 overflow-y-auto pb-2"
                style={{ borderTop: `1px solid rgba(101,161,110,0.12)` }}
              >
                {filtered.length === 0 && (
                  <li className="px-5 py-3 text-[12px] text-danger">
                    zsh: command not found: {query}
                  </li>
                )}
                {filtered.map((cmd, i) => {
                  const active = i === selected;
                  return (
                    <li
                      key={cmd.id}
                      id={`palette-opt-${cmd.id}`}
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setSelected(i)}
                      onClick={() => run(cmd)}
                      className="flex cursor-pointer items-center justify-between gap-4 px-5 py-1.5 transition-colors"
                      style={
                        active
                          ? { color: PHOS_BRIGHT, textShadow: GLOW_BRIGHT }
                          : { color: PHOS_DIM }
                      }
                    >
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="w-2 select-none"
                          style={{ color: active ? PHOS_BRIGHT : "transparent" }}
                        >
                          &gt;
                        </span>
                        {cmd.label}
                      </span>
                      {cmd.hint && (
                        <span
                          className="truncate text-[11px]"
                          style={{ color: PHOS_DIM, textShadow: "none" }}
                        >
                          {cmd.hint}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Status bar */}
              <div
                className="flex items-center justify-between px-5 py-2.5 text-[10px] uppercase tracking-[0.18em]"
                style={{ color: PHOS_DIM, borderTop: "1px solid rgba(101,161,110,0.12)" }}
              >
                <span>{t.help}</span>
                <span>
                  {filtered.length} / {commands.length}
                </span>
              </div>
            </div>

            {/* The maker's mark on the bezel, ink on the housing, not emitting. */}
            <div
              className="mt-2.5 text-center font-mono text-[8.5px] tracking-[0.3em] uppercase"
              style={{ color: "rgba(243,226,192,0.4)" }}
            >
              Genesis Works — Oslo
            </div>
          </div>
        </div>
      )}
    </>
  );
}
