# Norwegian version

The site has a full Norwegian (bokmål) mirror under `/no/`. English stays at the paths without a
prefix. The two versions share the layout and differ only in text.

## How it is built

- Every page lives in `portfolio/src/app/[lang]/`. `[lang]` is `en` or `no`, and the layout
  sets `<html lang="en">` or `<html lang="nb">`.
- `portfolio/src/proxy.ts` rewrites a request for `/x` to `/en/x`. A request for `/en/x` gets a
  308 to `/x`, so each page has one public URL. Route handlers (`/api/v1`, `/mcp`, `/md`) and
  paths with a file extension skip the proxy.
- Client components read the path with `usePagePath()` (`src/lib/use-page-path.ts`), never
  `usePathname()`. The server renders English pages at `/en/x`, so the raw path breaks hydration.
- `src/lib/i18n.ts` lists the pages that have a Norwegian version (`NORWEGIAN_PAGES`).
  `localePath()` keeps a link English when its page has no Norwegian version yet. A page
  without one calls `pageLang(params, ["en"])` and is a 404 under `/no/`.
- Short text sits in a `Dict` in each component: `{ en: {...}, no: {...} }`. A missing Norwegian
  key fails the typecheck.
- Prose content has a Norwegian twin in `src/content/no/` with the same exports and types.
  Case studies are `<slug>.no.mdx` next to `<slug>.mdx`.
- A case-study diagram keeps its layout in `<slug>.arch.ts`. Its Norwegian text sits in
  `<slug>.arch.no.ts`, keyed by node, group and edge id. `localizeArch()` in
  `src/lib/arch-text.ts` fails the build when a node or label has no Norwegian text.
- `src/app/sitemap.ts` lists both versions with an hreflang pair for each page in
  `NORWEGIAN_PAGES`.
- `/brand`, `/api`, the Markdown copies, `llms.txt`, the MCP server and the CV PDFs stay English.

## Writing rules

Adapt, do not translate. The text must read as if a Norwegian wrote it.

- Job titles, certificate and product names stay English. No "Jeg er X" headings.
- Write "jeg" with a verb, never drop the subject, avoid noun style ("etablering av"). Write
  "vi" when a team did the work. Proof, not adjectives: no "brenner for", "lidenskap",
  "levere verdi", "spennende".
- No colons or semicolons in the site text, Norwegian or English. Rewrite with two sentences
  or a linking word: "med", "som" or "blant annet" in Norwegian, "with", "such as" or
  "including" in English.
- No comma before "og" in a list. A comma between two main clauses that each have a subject.
- Hyphen when an English name forms a compound: Kubernetes-cluster, Terraform-modul. Never
  write the parts apart (særskriving).
- Decimal comma and a space as thousands separator. A spaced en dash between dates with
  months ("jan 2026 – aug 2026"), an unspaced one between years ("2022–2024"). No em dashes.

## Word list

| English | Norwegian |
|---|---|
| case study | prosjekt |
| engagement | oppdrag, never engasjement |
| cluster | et cluster, clusteret, never klynge |
| homelab | homelab, homelaben |
| deploy, roll out | rulle ut, utrulling |
| ship | levere, levert; in long text: satt i produksjon |
| rollback | rulle tilbake |
| reconcile | synkronisere; "reconcile" only for the Argo CD concept |
| operations | drift, drifte |
| observability | overvåking in short text, observability in technical text |
| alerting | varsling |
| incident | hendelse |
| post-mortem | postmortem |
| root cause | rotårsak, rotårsaksanalyse |
| troubleshooting | feilsøking |
| migration | migrering |
| microservices | mikrotjenester |
| requests per day | forespørsler i døgnet |
| landing zone | en landing zone, landing zones |
| pull request | en pull request, PR |
| pipeline | en pipeline |
| registry | et registry |
| Argo CD | two words in prose |
| cloud | sky, skyen, never skydrift |
| platform engineering | Platform engineering |
| leadership | faglig ledelse |
| on-call | vakt |
| customer environment | kundemiljø |
| resume | CV |
| blog post | et innlegg |
