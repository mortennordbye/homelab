import type { Architecture } from "@/content/schemas";

const arch: Architecture = {
  viewBox: { w: 1100, h: 500 },
  groups: [
    {
      id: "platform",
      label: "Developer platform",
      bounds: { x: 250, y: 50, w: 540, h: 400 },
      tone: "accent-dashed",
    },
  ],
  nodes: [
    {
      id: "team",
      kind: "external",
      label: "Product team",
      x: 40,
      y: 230,
      width: 160,
      detail: {
        role: "Orders an environment and owns the application",
        why: "The team gets alerting and documentation from the platform, and adjusts them in its own repository.",
      },
    },
    {
      id: "portal",
      kind: "ingress",
      label: "Portal and API",
      x: 280,
      y: 110,
      width: 200,
      detail: {
        role: "Self-service for the product teams",
        why: "One setting turns documentation on. The platform already knows who owns what, so nobody maintains a separate list.",
      },
    },
    {
      id: "vending",
      kind: "gitops",
      label: "Vending pipelines",
      x: 280,
      y: 230,
      width: 200,
      detail: {
        role: "Infrastructure code and GitHub Actions",
        why: "What every team needs is created in the same way each time, and an improvement reaches all teams.",
      },
    },
    {
      id: "plugin",
      kind: "compute",
      label: "Claude Code plugin",
      x: 280,
      y: 350,
      width: 200,
      detail: {
        role: "Help to set up, write and illustrate documentation",
        why: "The common standard comes with the tool, so a developer does not have to learn it first. It writes only facts that have a source.",
      },
    },
    {
      id: "alerts",
      kind: "observ",
      label: "Default alerts in Grafana",
      x: 560,
      y: 110,
      width: 200,
      detail: {
        role: "Alert rules as code",
        why: "Tested in a separate environment and against historical data before release, so the first alerts were worth reading.",
      },
    },
    {
      id: "docs",
      kind: "compute",
      label: "Documentation service",
      x: 560,
      y: 230,
      width: 200,
      detail: {
        role: "Publishes from Git to a site and to Confluence",
        why: "Developers write next to the code, and everybody else reads it where they already look.",
      },
    },
    {
      id: "receivers",
      kind: "external",
      label: "Team channel and SMS",
      x: 860,
      y: 110,
      width: 200,
      detail: {
        role: "The owning team, and the person on watch",
        why: "An alert goes to somebody who can act on it. Only critical faults go by SMS.",
      },
    },
    {
      id: "readers",
      kind: "external",
      label: "People and AI tools",
      x: 860,
      y: 230,
      width: 200,
      detail: {
        role: "Read the same documentation",
        why: "The pages are also published as plain Markdown with an index, and AI tools get read-only access through MCP.",
      },
    },
  ],
  edges: [
    { from: "team", to: "portal", label: "order" },
    { from: "portal", to: "vending" },
    { from: "vending", to: "alerts", style: "supply" },
    { from: "vending", to: "docs", style: "supply" },
    { from: "team", to: "plugin" },
    { from: "plugin", to: "docs" },
    { from: "alerts", to: "receivers", style: "telemetry" },
    { from: "docs", to: "readers" },
  ],
};

export default arch;
