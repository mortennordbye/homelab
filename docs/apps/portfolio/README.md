# Portfolio

The site at nordbye.it is a Next.js app under `portfolio/`. It is built into an image and
deployed to a stage and a prod namespace. Kargo promotes it from stage to prod. See
[../../platform/delivery/kargo.md](../../platform/delivery/kargo.md). The manifests are in
`k8s/talos/apps/portfolio/` (prod) and `k8s/talos/apps/portfolio-stage/`.

Brand and design decisions are in [brand/](brand/README.md): what is locked, what is rejected,
what is still open, the art direction behind them, and the asset list. Read them before you
propose anything about how the site looks. The LinkedIn banner and its build script are in
`portfolio/branding/`.

The Norwegian version under `/no/`, how it is built and its writing rules: [norwegian.md](norwegian.md). The 3D flat at `/place` has its own guide: [place.md](place.md). The cert list syncs from
Credly and Microsoft Learn: [certs.md](certs.md).

AI agents get a Markdown copy of every page: `/index.md`, `/services/<slug>.md`, `/work/<slug>.md`, `/blog/<slug>.md`,
`/infrastructure.md`, `/api.md`, `/place.md` and `/brand.md`. `/llms.txt` lists them and
`/llms-full.txt` holds all of them in one file. `src/lib/markdown.ts` builds them from the same
content modules as the pages, so a new case study or page section shows up there without a
second edit. A new page needs an entry in `getMarkdownPages()` and, for a new top-level path, a
rewrite in `next.config.ts`. Each copy sends a canonical `Link` header back to its HTML page, and
each page has a `<link rel="alternate" type="text/markdown">`. `robots.txt` allows search, AI
answers and AI training (`Content-Signal`). The smoke tests fail when a link in `llms.txt` breaks.

`/mcp` is a read-only MCP server (Streamable HTTP, stateless, no key) built on the official
TypeScript SDK in `src/app/mcp/route.ts`. Each request builds a new server and transport, so no
session state lives in the pod. The tools read the Markdown builder, `getAllWork()`, the blog
posts and the cluster status file. `mcp` in `src/content/api.ts` is the one list of tools: the
route registers them, and the `/api` sheet, the `/api/v1` index, the Contact section, the footer
colophon, the terminal in My place and the Markdown copies all print it. A new tool needs an entry
there and a `registerTool` call in the route. The path sits behind the same Traefik rate limit as
the rest of the site.

The official MCP registry lists the server from `portfolio/server.json`. The name `it.nordbye/profile`
belongs to the domain: the registry checks a signature against the public key in
`public/.well-known/mcp-registry-auth`. The private key is `portfolio-mcp-registry-key` in Secrets
Manager. To publish a change, raise `version` in `server.json`, then run this in `portfolio/`:

```sh
mcp-publisher login http --domain nordbye.it --private-key "$(BWS_ACCESS_TOKEN=$(bws-token) \
  bws secret get 4f60946b-bad5-4286-8f22-b5300140704e | jq -r .value)"
mcp-publisher publish
```

The hero shows stills before or instead of WebGL: `public/images/globe-poster.webp`,
`globe-poster-mobile.webp` and `room-flat.webp`. They are frames of the live scenes. After a
change to the globe or the scene, run `just hero-posters` in `portfolio/` to capture them again.
The target builds the prod image and screenshots both scenes with headless Chromium on
SwiftShader (`scripts/hero-posters.mts`).

## Blog

Posts are MDX files in `src/content/blog/<slug>.mdx`, served at `/blog/<slug>/`. The file name
is the slug, and the build fails when they differ. The frontmatter schema is
`postFrontmatterSchema` in `src/content/schemas.ts`:

- `tools` files the post under tools on `/blog`. The first one is its mark and its colour. The
  keys are in `src/content/blog-tools.ts`.
- `draws_on` names the case studies the post is about. Each one then lists the post under
  "Written about this". An unknown slug fails the build.
- `draft: true` keeps the post out of every list and route. The newest draft shows on `/blog`
  as the next post, without a link.

Covers live in `public/blog/<slug>/`: `cover.svg` is the source, and `featured.png` is that
SVG rendered with librsvg at 2400x1260 (the command is in `portfolio/branding/blog/IMAGE-STYLE.md`). `/blog`
fetches `cover.svg` and animates it, so the two must match. The post page shows
`featured.webp`, and `featured.png` stays the share image. Run `just covers` in `portfolio/`
after you add or change a cover. Post images are in `public/blog/images/`, and `Img` and
`Figure` read each file's size so the page keeps its space while it loads.

A post page is one reading column (`src/app/blog/[slug]/page.tsx`, styles in
`src/app/blog/post.css`). The Light button in the header switches only `.post-page` to a light
page (`src/lib/post-appearance.ts`). Comments are giscus on GitHub Discussions in
mortennordbye/homelab, one discussion for each page path (`src/components/blog/Comments.tsx`).
Three traps:

- One rehype pass (`rehypeHeadingIds` in `src/lib/post-mdx.ts`) sets the heading ids and
  collects the table of contents, so the page uses `compileMDX`, not `<MDXRemote>`. The smoke
  test fails when a link finds no heading.
- next-mdx-remote removes JavaScript expressions from MDX, so `style={{...}}` in a post does
  nothing. Use a `className` and a rule in `post.css`.
- A link into a post has `prefetch={false}`. A prefetched post preloads its cover and images
  on the page that holds the link, about 300 KB on the front page.

The index, the feed at `/blog/index.xml`, the sitemap, the front page section, `/api/v1/blog`,
the scene in `/place` and MCP `search_blog` all read the posts through `src/lib/posts.ts`. A
new post shows up in each of them after the next deploy.

## Case studies

Case-study architecture diagrams are drawn from `src/content/work/<slug>.arch.ts`.
`src/components/work/route.ts` routes the edges around every box. It runs A* on a sparse grid,
with a cost for bends, shared runs and runs along a group's border. A node therefore never
needs a manual route. If a node is so close to another that no clear lane exists, fix the
layout. Boxes carry the product's own mark from `src/components/work/logos.ts` (simple-icons,
CC0, one tone, no brand colours). A product not in that file falls back to the generic icon in
`brand-icons.ts`. A box too narrow for icon and text drops the icon. Add a mark there when a
diagram names a new product. The card covers in the portfolio list are the same diagram, small
(`WorkCardCover.tsx`).

On phones and with reduced motion the homelab cabinet is the still `cabinet-poster.webp` with a
numbered marker on each device (`SPOTS` in `src/components/infrastructure/InfraBench.tsx`). The
markers are percentages of that picture, so they move when the poster is captured again.

## Career facts

The career facts come from the owner's [OpenSelf](https://github.com/mortennordbye/openself)
profile. A new fact goes into the profile first, then into `resume.ts` or a case study. The
portfolio holds the public wording: edited, in two languages, and without customer names.

`just portfolio check-facts` compares the two. It runs on the laptop only, because the readable
profile is never in CI.

| Output | Meaning |
|---|---|
| `wrong` | An employer, title or date differs, a case study has no link to the profile, or a hidden customer name is in this repo. The command fails. |
| `note` | A case study lists technology that its profile entries do not mention. |
| `changed` | The profile entry changed after its portfolio text was last read. Read the text again, then run `just portfolio check-facts --reviewed <id>`. |

The links are in `portfolio/cv/openself.json`. The file is git-ignored, because the profile ids
contain customer names. `.backup-manifest` covers it. A new case study needs a line in it. Set
`OPENSELF_HOME` when the profile is not in `~/Documents/Code/github/openself/my-openself`.
