"use client";

import { Html } from "@react-three/drei";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { siteNo } from "@/content/no/site";
import { mcp } from "@/content/api";
import { localePath, type Dict, type Lang } from "@/lib/i18n";
import { certDaysLeft } from "@/lib/cluster-feed";
import { Interactive } from "./interaction";
import { useRoomLang } from "./lang";
import type { PanelProps } from "./Panels";
import {
  PANEL_PX_H,
  PANEL_PX_W,
  PORTRAIT_PX_H,
  PORTRAIT_PX_W,
  distanceFactor,
} from "./Screen";
import type { ShelfData } from "./shelf";

/**
 * A working shell on the middle desk monitor, not a desktop environment —
 * pointer lock means no cursor, and a shell drives the public API, which the
 * site shows nowhere else. Commands are thin; `curl` does a real fetch
 * against the real endpoints, so the output is not a mock.
 */

const ACCENT = "#81b288";

/** Rows `kubectl get apps` prints before summarising, the same as the desk
 *  monitor's ArgoCD view. The full list overflows the portrait screen. */
const APPS_SHOWN = 12;

type Line = { kind: "in" | "out" | "err" | "note"; text: string };

const FORTUNES: Dict<string[][]> = {
  en: [
    ["There are two hard problems: cache invalidation,", "naming things, and off-by-one errors."],
    ["The cloud is just someone else's computer.", "This one is mine."],
    ["A YAML file is a promise. An indent is a lie."],
    ["Every homelab is one more node away from being finished."],
    ["The best time to write a runbook was during the outage."],
    ["If it hurts, do it more often. Then automate it."],
    ["Backups are a feeling. Restores are a fact."],
  ],
  no: [
    ["Det finnes to vanskelige problemer. Cache-invalidering,", "navngiving og å bomme med én."],
    ["Skyen er bare en annen sin datamaskin.", "Denne er min."],
    ["En YAML-fil er et løfte. Et innrykk er en løgn."],
    ["Hver homelab er én node unna å bli ferdig."],
    ["Den beste tiden å skrive runbooken var under nedetiden."],
    ["Gjør det oftere hvis det gjør vondt.", "Så automatiserer du det."],
    ["Backup er en følelse. Gjenoppretting er et faktum."],
  ],
};

const BANNER: Dict<Line[]> = {
  en: [
    { kind: "note", text: "nordbye.it — shell" },
    { kind: "note", text: "type `help` for commands, `exit` to step back" },
  ],
  no: [
    { kind: "note", text: "nordbye.it · skall" },
    { kind: "note", text: "skriv `help` for kommandoer og `exit` for å gå tilbake" },
  ],
};

/* Program-style prefixes ("ls: x: ...") stay as a real shell prints them. Help
   lines stay inside the 57-character budget in both languages. */
const text: Dict<{
  help: string[];
  location: string;
  heroSub: string;
  lsSummary: (n: number) => string;
  noDir: (what: string) => string;
  nothing: string;
  noCase: (arg: string) => string;
  read: string;
  socialHint: string;
  notMine: (arg: string) => string;
  opening: (what: string) => string;
  contact: [string, string, string];
  brand: [string, string];
  snapshot: string;
  stale: string;
  unknown: string;
  kubectlTry: string;
  rootOnly: string;
  more: (n: number) => string;
  appsSummary: (n: number, synced: number, healthy: number) => string;
  countsOnly: string;
  noCerts: string;
  kindTry: (kind: string) => string;
  curlNeedsPath: string;
  curlOnlyApi: string;
  truncated: string;
  requestFailed: (path: string) => string;
  mcpHeader: (name: string) => string;
  mcpAdd: string;
  mcpTry: string;
  noTool: (tool: string) => string;
  noAnswer: string;
  liveFrom: (url: string) => string;
  mcpFailed: string;
  sudo: [string, string];
  rmRefuse: string;
  rmRemoving: string;
  sl: string;
  coffee: string;
  newBuffer: string;
  stuck: string;
  pretend: string;
  microwave: string;
  blame: string;
  blameOnly: string;
  hack: [string, string, string];
  notFound: (cmd: string) => string;
  label: string;
  verb: string;
  detail: string;
  leave: string;
  close: string;
  pressE: string;
  title: string;
}> = {
  en: {
    help: [
      "whoami              who you are talking to",
      "ls [work|certs]     list case studies or certifications",
      "cat work/<slug>     read one case study",
      "social [name]       list social links, or open one",
      "contact             email and phone",
      "brand               colour, type and imagery system",
      // Kept to 57 characters. The portrait monitor fits 60 before the
      // second column wraps — see PORTRAIT_PX_W in Screen.tsx.
      "curl <path>         GET an endpoint, e.g. /api/v1/profile",
      "api                 list the public API endpoints",
      "mcp [tool] [arg]    ask the site's MCP server",
      "kubectl get <kind>  apps, nodes or certs from the feed",
      "clear               clear the screen",
      "exit                step back from the desk",
    ],
    location: site.location,
    heroSub: site.hero.sub,
    lsSummary: (n) => `${n} case studies · cat work/<slug> to read one`,
    noDir: (what) => `ls: ${what}: no such directory (try work or certs)`,
    nothing: "(nothing)",
    noCase: (arg) => `cat: ${arg}: no such case study`,
    read: "read:  ",
    socialHint: "social <name> to open one",
    notMine: (arg) => `social: ${arg}: not one of mine`,
    opening: (what) => `opening ${what}`,
    contact: ["email  ", "phone  ", "site   "],
    brand: ["brand system — eucalyptus deepened", "colour, type, spacing, components, imagery"],
    snapshot: "# build-time snapshot, not the cluster",
    stale: "# stale — last publish over 15 min ago",
    unknown: "unknown",
    kubectlTry: "kubectl: try `kubectl get applications|nodes|certs`",
    rootOnly: "# publisher sends the root app only",
    more: (n) => `# ${n} more · kubectl get apps --all`,
    appsSummary: (n, synced, healthy) => `# ${n} apps · ${synced} synced · ${healthy} healthy`,
    countsOnly: "# the feed carries counts, not names",
    noCerts: "kubectl: the feed reports no certificates",
    kindTry: (kind) => `kubectl: ${kind}: try applications, nodes or certs`,
    curlNeedsPath: "curl: needs a path, e.g. curl /api/v1/profile",
    curlOnlyApi: "curl: only this site's /api/ paths, no proxying",
    truncated: "… truncated",
    requestFailed: (path) => `curl: ${path}: request failed`,
    mcpHeader: (name) => `${name} MCP server · read-only · no key`,
    mcpAdd: "add to claude code:",
    mcpTry: "try:  mcp list_case_studies Terraform",
    noTool: (tool) => `mcp: ${tool}: no such tool (type mcp to list them)`,
    noAnswer: "no answer",
    liveFrom: (url) => `live from ${url}`,
    mcpFailed: "mcp: request failed",
    sudo: ["you are not in the sudoers file.", "this incident will be reported."],
    rmRefuse: "rm: refusing to remove things one at a time",
    rmRemoving: "removing",
    sl: "you meant ls. the train does not care.",
    coffee: "HTTP 418 I'm a teapot. close enough.",
    newBuffer: "a new buffer",
    stuck: "# you are now stuck. :q! will not help you here.",
    pretend: "# type `clear` and pretend this never happened",
    microwave: "that last one was the microwave.",
    blame: "it was me. it is always me.",
    blameOnly: "git: this shell only does `git blame`",
    hack: ["accessing the mainframe...", "bypassing the firewall...", "just kidding. try `curl /api/v1/profile`, it is public."],
    notFound: (cmd) => `${cmd}: command not found — try \`help\``,
    label: "the terminal",
    verb: "use",
    detail: "a shell on the public API",
    leave: "leave the terminal",
    close: "close",
    pressE: "press E to use",
    title: "SHELL",
  },
  no: {
    help: [
      "whoami              hvem du snakker med",
      "ls [work|certs]     vis prosjekter eller sertifikater",
      "cat work/<slug>     les ett prosjekt",
      "social [name]       vis sosiale lenker eller åpne én",
      "contact             e-post og telefon",
      "brand               farger, skrift og bildebruk",
      "curl <path>         GET et endepunkt, som /api/v1/profile",
      "api                 vis endepunktene i det åpne API-et",
      "mcp [tool] [arg]    spør MCP-serveren til nettstedet",
      "kubectl get <kind>  apps, nodes eller certs fra clusteret",
      "clear               tøm skjermen",
      "exit                gå tilbake fra pulten",
    ],
    location: "Oslo, Norge",
    heroSub: siteNo.hero.sub,
    lsSummary: (n) => `${n} prosjekter · les ett med cat work/<slug>`,
    noDir: (what) => `ls: ${what}: mappen finnes ikke (prøv work eller certs)`,
    nothing: "(ingenting)",
    noCase: (arg) => `cat: ${arg}: fant ikke prosjektet`,
    read: "les:   ",
    socialHint: "skriv social <navn> for å åpne én",
    notMine: (arg) => `social: ${arg}: ikke en av mine`,
    opening: (what) => `åpner ${what}`,
    contact: ["e-post   ", "telefon  ", "nettsted "],
    brand: ["designsystemet · eucalyptus deepened", "farger, skrift, avstand, komponenter og bilder"],
    snapshot: "# øyeblikksbilde fra bygget, ikke clusteret",
    stale: "# utdatert, siste publisering er over 15 min gammel",
    unknown: "ukjent",
    kubectlTry: "kubectl: prøv `kubectl get applications|nodes|certs`",
    rootOnly: "# statusjobben sender bare root-appen",
    more: (n) => `# ${n} til · kubectl get apps --all`,
    appsSummary: (n, synced, healthy) => `# ${n} apper · ${synced} Synced · ${healthy} Healthy`,
    countsOnly: "# statusen har bare antall, ikke navn",
    noCerts: "kubectl: statusen viser ingen sertifikater",
    kindTry: (kind) => `kubectl: ${kind}: prøv applications, nodes eller certs`,
    curlNeedsPath: "curl: trenger en sti, for eksempel curl /api/v1/profile",
    curlOnlyApi: "curl: bare /api/-stier på dette nettstedet, ingen proxy",
    truncated: "… forkortet",
    requestFailed: (path) => `curl: ${path}: forespørselen feilet`,
    mcpHeader: (name) => `${name} MCP-server · bare lesing · ingen nøkkel`,
    mcpAdd: "legg den til i Claude Code med",
    mcpTry: "prøv mcp list_case_studies Terraform",
    noTool: (tool) => `mcp: ${tool}: verktøyet finnes ikke (skriv mcp for å se alle)`,
    noAnswer: "ikke noe svar",
    liveFrom: (url) => `live fra ${url}`,
    mcpFailed: "mcp: forespørselen feilet",
    sudo: ["du står ikke i sudoers-filen.", "denne hendelsen blir rapportert."],
    rmRefuse: "rm: nekter å slette én ting om gangen",
    rmRemoving: "sletter",
    sl: "du mente ls. toget bryr seg ikke.",
    coffee: "HTTP 418 I'm a teapot. nært nok.",
    newBuffer: "en ny buffer",
    stuck: "# nå sitter du fast. :q! hjelper deg ikke her.",
    pretend: "# skriv `clear` og lat som ingenting har skjedd",
    microwave: "den siste var mikrobølgeovnen.",
    blame: "det var meg. det er alltid meg.",
    blameOnly: "git: dette skallet kan bare `git blame`",
    hack: ["kobler til stormaskinen...", "går forbi brannmuren...", "bare tull. prøv `curl /api/v1/profile`, den er åpen."],
    notFound: (cmd) => `${cmd}: fant ikke kommandoen, prøv \`help\``,
    label: "terminalen",
    verb: "bruke",
    detail: "et skall mot det åpne API-et",
    leave: "gå ut av terminalen",
    close: "lukk",
    pressE: "trykk E for å bruke",
    title: "SKALL",
  },
};

function useCommands(
  shelf: ShelfData,
  data: PanelProps,
  onOpen: (url: string) => void,
  onCrash: () => void,
  lang: Lang = "en",
) {
  const m = text[lang];
  return useCallback(
    async (raw: string): Promise<Line[]> => {
      const [cmd, ...rest] = raw.trim().split(/\s+/);
      const arg = rest.join(" ");
      const out = (...t: string[]): Line[] =>
        t.map((text) => ({ kind: "out", text }) as Line);
      const err = (t: string): Line[] => [{ kind: "err", text: t }];

      switch (cmd) {
        case "":
          return [];

        case "help":
          return out(...m.help);

        case "whoami":
          return out(
            `${site.firstName} ${site.lastName}`,
            site.role,
            m.location,
            "",
            m.heroSub,
          );

        case "ls": {
          const what = arg || "work";
          if (what === "work" || what === "work/")
            return out(
              ...shelf.books.map(
                (b) => `${b.slug.padEnd(36)} ${b.period}`,
              ),
              "",
              m.lsSummary(shelf.books.length),
            );
          if (what === "certs" || what === "certs/")
            return out(
              ...shelf.certs.map((c) => `${c.date.padEnd(10)} ${c.title}`),
            );
          return err(m.noDir(what));
        }

        case "cat": {
          const slug = arg.replace(/^work\//, "").replace(/\/$/, "");
          const b = shelf.books.find((x) => x.slug === slug);
          if (!b) return err(m.noCase(arg || m.nothing));
          return out(
            b.title,
            `${b.client} · ${b.period}`,
            "",
            b.summary,
            "",
            `stack: ${b.stack.join(", ")}`,
            `${m.read}${site.url}${localePath(lang, `/work/${b.slug}`)}`,
          );
        }

        case "social": {
          if (!arg)
            return out(
              ...site.socials.map((s) => `${s.label.padEnd(10)} ${s.href}`),
              "",
              m.socialHint,
            );
          const match = site.socials.find(
            (s) => s.label.toLowerCase() === arg.toLowerCase(),
          );
          if (!match) return err(m.notMine(arg));
          onOpen(match.href);
          return out(m.opening(match.href));
        }

        case "contact":
          return out(
            `${m.contact[0]}${site.email}`,
            `${m.contact[1]}${site.phoneDisplay}`,
            `${m.contact[2]}${site.url}`,
          );

        case "brand": {
          onOpen(`${site.url}/brand`);
          return out(
            ...m.brand,
            "",
            m.opening("/brand"),
          );
        }

        /**
         * Reads the same feed object the screens read — separate polling would
         * let the shell contradict the television. Every branch that prints
         * cluster state also prints how much to trust it: a green light on old
         * data is a lie.
         */
        case "k":
        case "kubectl": {
          const all = rest.includes("--all");
          const [verb, kind] = rest.filter((r) => r !== "--all");
          const trust: Line[] =
            data.feed === "snapshot"
              ? [{ kind: "note", text: m.snapshot }]
              : data.stale
                ? [{ kind: "note", text: m.stale }]
                : [];

          if (verb === "version") {
            const v = data.status?.versions;
            return [
              ...out(
                `Server Version:  ${v?.kubernetes ?? m.unknown}`,
                `Talos Version:   ${v?.talos ?? m.unknown}`,
              ),
              ...trust,
            ];
          }

          if (verb !== "get")
            return err(m.kubectlTry);

          // Widths chosen against PORTRAIT_PX_W's 60-character line, same as
          // the help text above.
          const row = (a: string, b: string, c: string) =>
            `${a.padEnd(17)}${b.padEnd(12)}${c}`;

          switch (kind) {
            case "applications":
            case "application":
            case "apps":
            case "app": {
              const apps = data.status?.gitops?.applications?.list ?? [];
              // Mirrors ArgoView on the desk monitor: with no list, show the
              // root rollup rather than an empty table that reads as "no
              // applications".
              if (!apps.length)
                return [
                  ...out(
                    row("NAME", "SYNC", "HEALTH"),
                    row("genesis (root)", data.argocd.sync, data.argocd.health),
                  ),
                  { kind: "note", text: m.rootOnly },
                  ...trust,
                ];
              const shown = all ? apps : apps.slice(0, APPS_SHOWN);
              const synced = apps.filter((a) => a.sync === "Synced").length;
              const healthy = apps.filter((a) => a.health === "Healthy").length;
              return [
                ...out(
                  row("NAME", "SYNC", "HEALTH"),
                  ...shown.map((a) => row(a.name, a.sync, a.health)),
                ),
                ...(shown.length < apps.length
                  ? [{ kind: "note", text: m.more(apps.length - shown.length) } as Line]
                  : []),
                { kind: "note", text: m.appsSummary(apps.length, synced, healthy) },
                ...trust,
              ];
            }

            case "nodes":
            case "node":
            case "no":
              return [
                ...out(`${data.nodes.ready}/${data.nodes.total} Ready`),
                { kind: "note", text: m.countsOnly },
                ...trust,
              ];

            case "certificates":
            case "certificate":
            case "certs":
            case "cert": {
              const certs = data.status?.security?.certs?.list ?? [];
              const head = `${"NAME".padEnd(24)}EXPIRES`;
              if (!certs.length) {
                // The publisher always sends the site's own leaf; the per-cert
                // list is one of the optional additions.
                const days = certDaysLeft(data.status?.cert?.notAfter);
                if (days === null)
                  return err(m.noCerts);
                const host = site.url.replace(/^https?:\/\//, "");
                return [...out(head, `${host.padEnd(24)}${days}d`), ...trust];
              }
              return [
                ...out(
                  head,
                  ...certs.map((c) => `${c.name.padEnd(24)}${c.daysLeft}d`),
                ),
                ...trust,
              ];
            }

            default:
              return err(m.kindTry(kind || m.nothing));
          }
        }

        case "api":
        case "curl": {
          const path = cmd === "api" ? "/api/v1" : arg;
          if (!path) return err(m.curlNeedsPath);
          if (!path.startsWith("/api/"))
            return err(m.curlOnlyApi);
          try {
            const res = await fetch(path, { cache: "no-store" });
            const raw = await res.text();
            let body = raw;
            try {
              body = JSON.stringify(JSON.parse(raw), null, 2);
            } catch {
              /* not JSON: print as-is */
            }
            return [
              { kind: "note", text: `HTTP ${res.status} ${path}` },
              // Long responses are trimmed rather than scrolling forever; the
              // point is to show the endpoint is real, not to be a JSON viewer.
              ...body.split("\n").slice(0, 40).map(
                (text) => ({ kind: "out", text }) as Line,
              ),
              ...(body.split("\n").length > 40
                ? [{ kind: "note", text: m.truncated } as Line]
                : []),
            ];
          } catch {
            return err(m.requestFailed(path));
          }
        }

        // Calls the real /mcp endpoint, so the room demos the server, not a picture of it.
        case "mcp": {
          if (!arg)
            return out(
              m.mcpHeader(mcp.name),
              mcp.url,
              "",
              ...mcp.tools.map((t) => `${t.name.padEnd(18)} ${t.short}`),
              "",
              m.mcpAdd,
              `  claude mcp add --transport http ${mcp.name} \\`,
              `    ${mcp.url}`,
              m.mcpTry,
            );
          const [tool, ...words] = rest;
          if (!mcp.tools.some((t) => t.name === tool))
            return err(m.noTool(tool));
          const value = words.join(" ");
          const keys: Record<string, string> = { list_case_studies: "stack", get_case_study: "slug", search_blog: "query" };
          const key = keys[tool];
          const args = key && value ? { [key]: value } : {};
          try {
            const res = await fetch("/mcp", {
              method: "POST",
              headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
              body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } }),
            });
            const body = await res.json();
            const answer: string = body.result?.content?.[0]?.text ?? body.error?.message ?? m.noAnswer;
            const lines = answer.split("\n");
            return [
              { kind: "note", text: `→ tools/call ${tool} ${JSON.stringify(args)}` },
              ...lines.slice(0, 40).map((t) => ({ kind: "out", text: t }) as Line),
              ...(lines.length > 40 ? [{ kind: "note", text: m.truncated } as Line] : []),
              { kind: "note", text: m.liveFrom(mcp.url) },
            ];
          } catch {
            return err(m.mcpFailed);
          }
        }

        /* Easter eggs, unlisted in `help` on purpose. Lines stay inside the
           57-character budget of the help text above. */
        case "sudo":
          return [
            ...err(m.sudo[0]),
            ...err(m.sudo[1]),
          ];

        case "rm":
          if (!/-\w*r\w*f|-\w*f\w*r/.test(arg) || !arg.includes("/"))
            return err(m.rmRefuse);
          // Long enough for the removal lines to land before the screen dies.
          window.setTimeout(onCrash, 450);
          return [
            ...err(`rm: ${m.rmRemoving} /etc ...`),
            ...err(`rm: ${m.rmRemoving} /home ...`),
            ...err(`rm: ${m.rmRemoving} /var/lib/etcd ...`),
          ];

        case "sl":
          return out(
            "      ====        ________                ___________",
            "  _D _|  |_______/        \\__I_I_____===__|_________|",
            "   |(_)---  |   H\\________/ |   |        =|___ ___|",
            "   /     |  |   H  |  |     |   |         ||_| |_||",
            "  |      |  |   H  |__--------------------| [___] |",
            "  | ________|___H__/__|_____/[][]~\\_______|       |",
            "  |/ |   |-----------I_____I [][] []  D   |=======|_",
            "__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__",
            " |/-=|___|=    ||    ||    ||    |_____/~\\___/",
            "  \\_/      \\O=====O=====O=====O_/      \\_/",
            "",
            m.sl,
          );

        case "fortune":
          return out(...FORTUNES[lang][Math.floor(Math.random() * FORTUNES[lang].length)]);

        case "coffee":
          return out(
            "    ( (",
            "     ) )",
            "  ........",
            "  |      |]",
            "  \\      /",
            "   `----'",
            "",
            m.coffee,
          );

        case "vi":
        case "vim":
        case "nano":
          return [
            ...out(`${cmd}: ${m.opening(arg || m.newBuffer)}`),
            { kind: "note", text: m.stuck },
            { kind: "note", text: m.pretend },
          ];

        case "ping":
          return out(
            `PING ${arg || "nordbye.it"}: 56 data bytes`,
            "64 bytes: icmp_seq=0 ttl=64 time=0.4 ms",
            "64 bytes: icmp_seq=1 ttl=64 time=0.3 ms",
            "64 bytes: icmp_seq=2 ttl=64 time=9001 ms",
            "",
            m.microwave,
          );

        case "git":
          if (rest[0] === "blame")
            return out(m.blame);
          return err(m.blameOnly);

        case "hack":
          return out(m.hack[0], m.hack[1], "", m.hack[2]);

        default:
          return err(m.notFound(cmd));
      }
    },
    [shelf, data, onOpen, onCrash, lang, m],
  );
}

/**
 * Focuses the shell input when the visitor sits down. Rendered inside the Html
 * layer on purpose: that is its own React root, a commit behind this one, so
 * an effect up in TerminalScreen fires while the input is still disabled and
 * the focus call is dropped.
 */
function FocusWhen({
  active,
  target,
}: {
  active: boolean;
  target: React.RefObject<HTMLInputElement | null>;
}) {
  useEffect(() => {
    if (active) target.current?.focus();
  }, [active, target]);
  return null;
}

export function TerminalScreen({
  position,
  rotation,
  width,
  shelf,
  data,
  active,
  onActivate,
  onExit,
  onCrash,
  /** Stand the monitor on its end. The shell is the one thing in the room a
   *  tall narrow screen genuinely suits — output scrolls vertically. */
  portrait = false,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  width: number;
  shelf: ShelfData;
  data: PanelProps;
  active: boolean;
  onActivate: () => void;
  onExit: () => void;
  /** `rm -rf /` takes the whole viewport down with a fake kernel panic. */
  onCrash: () => void;
  portrait?: boolean;
}) {
  const lang = useRoomLang();
  const t = text[lang];
  const [lines, setLines] = useState<Line[]>(BANNER[lang]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const openUrl = useCallback((url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);
  const run = useCommands(shelf, data, openUrl, onCrash, lang);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const submit = useCallback(async () => {
    const raw = value;
    setValue("");
    if (raw.trim() === "clear") {
      setLines(BANNER[lang]);
      return;
    }
    if (raw.trim() === "exit") {
      setLines((l) => [...l, { kind: "in", text: raw }]);
      onExit();
      return;
    }
    setLines((l) => [...l, { kind: "in", text: raw }]);
    setBusy(true);
    const result = await run(raw);
    setBusy(false);
    setLines((l) => [...l, ...result]);
  }, [value, run, onExit, lang]);

  const pxW = portrait ? PORTRAIT_PX_W : PANEL_PX_W;
  const pxH = portrait ? PORTRAIT_PX_H : PANEL_PX_H;
  const h = width * (pxH / pxW);

  return (
    <group position={position} rotation={rotation}>
      <RoundedBox
        position={[0, 0, -0.018]}
        args={[width + 0.022, h + 0.022, 0.03]}
        radius={0.005}
        smoothness={4}
        castShadow
      >
        <meshStandardMaterial color="#121417" roughness={0.62} metalness={0.25} />
      </RoundedBox>
      <mesh>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial color="#060b11" />
      </mesh>

      {/* The whole panel is the interaction target. Sitting down is `E`; the
          shell only accepts typing once the pointer is released, because a
          locked pointer swallows keystrokes the room needs for movement. */}
      {!active && (
        <Interactive
          label={t.label}
          verb={t.verb}
          detail={t.detail}
          onActivate={onActivate}
        >
          <mesh position={[0, 0, 0.01]} visible={false}>
            <planeGeometry args={[width, h]} />
            <meshBasicMaterial />
          </mesh>
        </Interactive>
      )}

      <Html
        transform
        occlude="blending"
        geometry={<planeGeometry args={[width, h]} />}
        distanceFactor={distanceFactor(width, pxW)}
        position={[0, 0, 0.008]}
        zIndexRange={[10, 0]}
        style={{
          width: `${pxW}px`,
          height: `${pxH}px`,
          pointerEvents: active ? "auto" : "none",
          userSelect: active ? "text" : "none",
        }}
      >
        <div
          className="relative flex h-full w-full flex-col overflow-hidden font-mono"
          style={{
            background:
              "linear-gradient(160deg, #0a1119 0%, #070d14 55%, #060a10 100%)",
            border: `1px solid ${ACCENT}3d`,
            boxShadow: `inset 0 0 60px ${ACCENT}14`,
            color: "#c8d8e8",
            padding: "18px 20px 16px",
            fontSize: "13px",
          }}
          onClick={() => active && inputRef.current?.focus()}
        >
          <div
            className="mb-3 flex items-center justify-between border-b pb-2"
            style={{ borderColor: `${ACCENT}26` }}
          >
            <span
              className="text-[12px] tracking-[0.22em]"
              style={{ color: ACCENT }}
            >
              {t.title}
            </span>
            {/* A real target, not just the `esc` hint this used to be. Touch
                visitors have no Esc key, and entering the terminal pauses the
                room — which hides the walk stick and the look handler — so the
                hint was advertising a key they could not press while every
                other way back was gone. A click also carries user activation,
                which a keypress does not. */}
            {active ? (
              <button
                type="button"
                aria-label={t.leave}
                onClick={(e) => {
                  e.stopPropagation();
                  onExit();
                }}
                className="focus-ring border px-2 py-0.5 text-[10px] tracking-[0.14em] transition-colors"
                style={{ borderColor: `${ACCENT}3d`, color: ACCENT }}
              >
                {t.close}
              </button>
            ) : (
              <span className="text-[10px] tracking-[0.14em] text-[#3f4d5c]">
                {t.pressE}
              </span>
            )}
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1 leading-[1.5]">
            {lines.map((l, i) => (
              <div
                key={i}
                className="whitespace-pre-wrap break-words [font-variant-ligatures:none]"
                style={{
                  color:
                    l.kind === "in"
                      ? "#e8f2fb"
                      : l.kind === "err"
                        ? "#ff9d8a"
                        : l.kind === "note"
                          ? "#5d768a"
                          : "#9fb6cc",
                }}
              >
                {l.kind === "in" ? `$ ${l.text}` : l.text}
              </div>
            ))}
            {busy && <div style={{ color: "#5d768a" }}>…</div>}
          </div>

          <form
            className="mt-2 flex items-center gap-2 border-t pt-2"
            style={{ borderColor: `${ACCENT}1f` }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void submit();
            }}
          >
            <span style={{ color: ACCENT }}>$</span>
            <FocusWhen active={active} target={inputRef} />
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              disabled={!active}
              spellCheck={false}
              autoComplete="off"
              className="flex-1 bg-transparent outline-none"
              style={{ color: "#e8f2fb", fontSize: "13px" }}
              placeholder={active ? "" : t.pressE}
            />
          </form>

          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "repeating-linear-gradient(0deg, rgba(255,255,255,0.028) 0px, rgba(255,255,255,0.028) 1px, transparent 1px, transparent 3px)",
            }}
          />
        </div>
      </Html>
    </group>
  );
}
