import { site } from "@/content/site";
import { pageMeta } from "@/content/pages";
import { certs, education, experience, summary } from "@/content/resume";
import { services } from "@/content/services";
import type { Service } from "@/content/schemas";
import { skills } from "@/content/skills";
import { interests } from "@/content/interests";
import { deployPath, platform, requestPath } from "@/content/infrastructure";
import { apiIntro, endpoints, mcp } from "@/content/api";
import * as brand from "@/content/brand";
import { formatPostDate, getAllPosts, topicTags, type Post } from "@/lib/posts";
import { getAllWork, type WorkMeta } from "@/lib/work";

/**
 * Markdown copies of the pages, for AI agents. Built from the same content
 * modules as the HTML, so a copy cannot say what its page does not.
 */

export type MarkdownPage = {
  /** Route segments under /md, e.g. ["work", "k8s-homelab"]. */
  segments: string[];
  /** The HTML page this copy mirrors. */
  html: string;
  /** The public .md URL (next.config.ts rewrites it to /md/...). */
  md: string;
  title: string;
  render: () => string;
};

const list = (items: readonly string[]) => items.map((i) => `- ${i}`).join("\n");

function table(head: string[], rows: (string | number)[][]): string {
  const line = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
  return [line(head), line(head.map(() => "---")), ...rows.map(line)].join("\n");
}

function homeMarkdown(): string {
  const work = getAllWork();
  return `# ${site.firstName} ${site.lastName}

> ${site.description}

${site.hero.sub}

## About

${site.about.join("\n\n")}

${summary}

## Skills

${list(skills.map((s) => s.label))}

## Interests

${interests.map((i) => `### ${i.title}\n\n${i.body}${i.activities ? `\n\n${list(i.activities)}` : ""}`).join("\n\n")}

## Experience

${experience
  .map((e) => {
    const desc = Array.isArray(e.description) ? e.description : [e.description];
    return `### ${e.role}, ${e.company}\n\n${[e.location, e.period].filter(Boolean).join(" · ")}\n\n${desc.join("\n\n")}`;
  })
  .join("\n\n")}

## Education

${education.map((e) => `### ${e.title}\n\n${e.institution} · ${e.period}${e.detail ? `\n\n${e.detail}` : ""}`).join("\n\n")}

## Certifications

${list(certs.map((c) => `${c.title}, ${c.issuer}, ${c.date}${c.url ? ` (${c.url})` : ""}`))}

## Case studies

${list(work.map((w) => `[${w.title}](${site.url}/work/${w.slug}.md): ${w.summary}`))}

## Services

${services
  .map(
    (s) =>
      `### ${s.title}\n\n${s.summary}\n\n${list(s.bullets)}${s.proof ? `\n\nProof: ${s.proof.label}${s.proof.workSlug ? ` ([case study](${site.url}/work/${s.proof.workSlug}.md))` : ""}` : ""}`,
  )
  .join("\n\n")}

## Contact

- Ask your AI: MCP server at ${mcp.url}
- Email: ${site.email}
- Location: ${site.location}
${list(site.socials.map((s) => `${s.label}: ${s.href}`))}
`;
}

function serviceMarkdown(s: Service): string {
  const work = getAllWork();
  const title = (slug: string) => work.find((w) => w.slug === slug)?.title ?? slug;
  return `# ${s.title}

> ${s.blurb}

- Provider: ${site.firstName} ${site.lastName}, ${site.role}
- Location: ${site.location}

${s.summary}

## What the work covers

${list(s.bullets)}
${s.engagements ? `\n## Relevant engagements\n\n${list(s.engagements.items.map((e) => `[${title(e.workSlug)}](${site.url}/work/${e.workSlug}.md): ${e.text}`))}\n\n${s.engagements.certs}\n` : ""}
## Contact

${site.hero.sub}

Email: ${site.email}
`;
}

function workMarkdown(w: WorkMeta): string {
  return `# ${w.title}

> ${w.summary}

- Author: ${site.firstName} ${site.lastName}, ${site.role}
- Type: ${w.kind === "professional" ? "client case study" : "homelab case study"}
- Client: ${w.client}
- Role: ${w.role}
- Period: ${w.period}
- Stack: ${w.stack.join(", ")}

## Outcomes

${list(w.outcomes)}

${w.body.trim()}
`;
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const absolute = (url: string) => (url.startsWith("/") ? `${site.url}${url}` : url);

/** The blog's MDX components as plain Markdown. Code fences are left as they are. */
function plainMdx(body: string): string {
  return body
    .split(/^(```[\s\S]*?^```[^\S\n]*$)/m)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/<div className="post-badges">.*<\/div>/g, "")
            .replace(/<(?:Img|Figure)\b[^>]*>/g, (tag) => `![${attr(tag, "alt") ?? ""}](${absolute(attr(tag, "src") ?? "")})`)
            .replace(/<GitHubRepo\b[^>]*>/g, (tag) => `https://github.com/${attr(tag, "repo")}`)
            .replace(/<TimelineItem\b[^>]*>/g, (tag) => {
              const detail = [attr(tag, "subheader"), attr(tag, "badge")].filter(Boolean).join(", ");
              return `\n${attr(tag, "header")}${detail ? ` (${detail})` : ""}:`;
            })
            .replace(/<\/?(?:Gallery|Note|Timeline|TimelineItem)\b[^>]*>/g, "")
            .replace(/\]\(\//g, `](${site.url}/`),
    )
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function postMarkdown(p: Post): string {
  return `# ${p.title}

> ${p.description}

- Author: ${site.firstName} ${site.lastName}, ${site.role}
- Published: ${formatPostDate(p.date)}
- Topics: ${topicTags(p.tags).join(", ")}

${plainMdx(p.body)}
`;
}

function infrastructureMarkdown(): string {
  const hops = (path: typeof requestPath) =>
    path.map((h, i) => `${i + 1}. ${h.name}: ${h.desc}${h.meta ? ` (${h.meta})` : ""}`).join("\n");
  return `# ${pageMeta.infrastructure.title}

> ${pageMeta.infrastructure.description}

## Request path

${hops(requestPath)}

## Deploy path

${hops(deployPath)}

## Platform

${list(platform.map((p) => `${p.name}: ${p.role}`))}

## Live status

The current cluster state is JSON at ${site.url}/api/v1/infra. The source is the public repository https://github.com/mortennordbye/homelab.
`;
}

function apiMarkdown(): string {
  return `# ${pageMeta.api.title}

> ${pageMeta.api.description}

${apiIntro.blurb}

Base URL: ${apiIntro.base}. OpenAPI 3.1: ${site.url}/api/v1/openapi.json

${endpoints
  .map(
    (e) =>
      `## ${e.method} ${e.path}\n\n${e.summary}\n\n${e.detail}\n\n- Auth: ${e.auth}\n- Caching: ${e.caching}\n\n\`\`\`sh\n${e.curl}\n\`\`\``,
  )
  .join("\n\n")}

${mcpMarkdown()}
`;
}

function mcpMarkdown(): string {
  return `## MCP server

Read-only, no key. Endpoint: ${mcp.url} (Streamable HTTP).

\`\`\`sh
${mcp.claudeCommand}
\`\`\`

Other clients: \`${mcp.jsonConfig}\`

${list(mcp.tools.map((t) => `\`${t.name}\`: ${t.description}`))}`;
}

function placeMarkdown(): string {
  const work = getAllWork();
  return `# ${pageMeta.place.title}

> ${pageMeta.place.description}

My place is a WebGL scene, and it holds the same content as the rest of the site. Each object below has a plain page.

## On the shelf

${list(work.map((w) => `[${w.title}](${site.url}/work/${w.slug}.md)`))}

## Elsewhere in my place

- Certifications and career timeline: ${site.url}/index.md
- Brand system: ${site.url}/brand.md
`;
}

function brandMarkdown(): string {
  const t = brand.theme;
  return `# ${pageMeta.brand.title}

> ${pageMeta.brand.description}

## Theme: ${t.name}

${t.gloss}. ${t.rule}

${t.line}

${t.intro}

${t.register.intro.join("\n\n")}

### What it is

${list(t.register.is)}

### What it is not

${list(t.register.isNot)}

### Materials

${table(["Name", "Hex", "Use"], t.materials.map((m) => [m.name, m.hex, m.use]))}

### Light

${table(["Name", "Hex", "Use"], t.light.map((m) => [m.name, m.hex, m.use]))}

### How the page behaves

${t.page.map((p) => `- ${p.rule}: ${p.detail}`).join("\n")}

### Never

${list(t.never)}

${t.tension}

## Colour

Brand hue ${brand.brandHue}, material hue ${brand.materialHue}.

${brand.colorGroups
  .map(
    (g) =>
      `### ${g.title}\n\n${g.intro ? `${g.intro}\n\n` : ""}${table(
        ["Token", "Hex", "Contrast", "Use"],
        g.swatches.map((s) => [s.name, s.hex, s.cr ?? "", s.use ?? ""]),
      )}`,
  )
  .join("\n\n")}

### Semantic

${table(
  ["Name", "Light", "Dark", "Contrast light", "Contrast dark", "Note"],
  brand.semantic.map((s) => [s.name, s.light, s.dark, s.crLight, s.crDark, s.note]),
)}

### Data series

${table(["Series", "Label", "Light", "Dark"], brand.dataSeries.map((d) => [d.name, d.label, d.light, d.dark]))}

## Type

${brand.fonts.map((f) => `### ${f.family} (${f.role})\n\n${f.why}\n\n- Weights: ${f.weights}\n- Licence: ${f.license}\n- Source: ${f.source}`).join("\n\n")}

### Scale

${table(
  ["Role", "Size", "Weight", "Line height", "Tracking", "Face"],
  brand.typeScale.map((s) => [s.role, s.size, s.weight, s.lh, s.tracking, s.face]),
)}

## Spacing, radii and motion

${table(["Spacing token", "px"], brand.spacing.map((s) => [s.token, s.px]))}

${table(["Radius token", "px", "Use"], brand.radii.map((r) => [r.token, r.px, r.use]))}

${table(["Motion token", "ms", "Easing", "Use"], brand.motion.map((m) => [m.token, m.ms, m.ease, m.use]))}

## Imagery

${brand.imagery.intro}

### On the site

${brand.imagery.onsite.intro}

${list(brand.imagery.onsite.rules)}

### Off the site

${brand.imagery.offsite.intro}

${list(brand.imagery.offsite.rules)}

## Accessibility

${brand.a11y.map((a) => `- ${a.rule}: ${a.detail}`).join("\n")}

## Licensing

${table(["Item", "Licence", "Commercial use", "Note"], brand.licensing.cleared.map((l) => [l.item, l.license, l.commercial, l.note]))}
`;
}

export function getMarkdownPages(): MarkdownPage[] {
  const page = (segments: string[], html: string, md: string, title: string, render: () => string) => ({
    segments,
    html: `${site.url}${html}`,
    md: `${site.url}${md}`,
    title,
    render,
  });
  return [
    page(["index"], "/", "/index.md", `${site.firstName} ${site.lastName}`, homeMarkdown),
    ...services.map((s) =>
      page(["services", s.slug], `/services/${s.slug}/`, `/services/${s.slug}.md`, s.title, () => serviceMarkdown(s)),
    ),
    ...getAllWork().map((w) =>
      page(["work", w.slug], `/work/${w.slug}/`, `/work/${w.slug}.md`, w.title, () => workMarkdown(w)),
    ),
    ...getAllPosts().map((p) =>
      page(["blog", p.slug], `/blog/${p.slug}/`, `/blog/${p.slug}.md`, p.title, () => postMarkdown(p)),
    ),
    page(["infrastructure"], "/infrastructure/", "/infrastructure.md", pageMeta.infrastructure.title, infrastructureMarkdown),
    page(["api"], "/api/", "/api.md", pageMeta.api.title, apiMarkdown),
    page(["place"], "/place/", "/place.md", pageMeta.place.title, placeMarkdown),
    page(["brand"], "/brand/", "/brand.md", pageMeta.brand.title, brandMarkdown),
  ];
}
