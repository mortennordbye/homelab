import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import {
  workFrontmatterSchema,
  type Architecture,
  type WorkFrontmatter,
} from "@/content/schemas";
import type { Lang } from "@/lib/i18n";
import { localizeArch, type ArchText } from "@/lib/arch-text";
import sovereignArch from "@/content/work/sovereign-cloud-migration.arch";
import healthcareArch from "@/content/work/healthcare-rhel-migration.arch";
import puppetArch from "@/content/work/puppet-to-ansible.arch";
import k8sHomelabArch from "@/content/work/k8s-homelab.arch";
import tickArch from "@/content/work/tick-grafana-monitoring.arch";
import ansibleMgmtArch from "@/content/work/ansible-server-mgmt.arch";
import workspaceAzureArch from "@/content/work/workspace-azure-platform.arch";
import traefikGwArch from "@/content/work/traefik-gateway-api-pr.arch";
import ocSecretArch from "@/content/work/oc-shared-secret-aws.arch";
import postgresTlsArch from "@/content/work/postgres-tls-healthcare.arch";
import nasPciArch from "@/content/work/nas-pci-rhel-upgrade.arch";
import bettingArch from "@/content/work/betting-platform-cloud-migration.arch";
import dotnetRcaArch from "@/content/work/dotnet-thread-pool-rca.arch";
import openselfArch from "@/content/work/openself.arch";
import devPlatformArch from "@/content/work/developer-platform-alerting-docs.arch";
import sovereignArchNo from "@/content/work/sovereign-cloud-migration.arch.no";
import healthcareArchNo from "@/content/work/healthcare-rhel-migration.arch.no";
import puppetArchNo from "@/content/work/puppet-to-ansible.arch.no";
import k8sHomelabArchNo from "@/content/work/k8s-homelab.arch.no";
import tickArchNo from "@/content/work/tick-grafana-monitoring.arch.no";
import ansibleMgmtArchNo from "@/content/work/ansible-server-mgmt.arch.no";
import workspaceAzureArchNo from "@/content/work/workspace-azure-platform.arch.no";
import traefikGwArchNo from "@/content/work/traefik-gateway-api-pr.arch.no";
import ocSecretArchNo from "@/content/work/oc-shared-secret-aws.arch.no";
import postgresTlsArchNo from "@/content/work/postgres-tls-healthcare.arch.no";
import nasPciArchNo from "@/content/work/nas-pci-rhel-upgrade.arch.no";
import bettingArchNo from "@/content/work/betting-platform-cloud-migration.arch.no";
import dotnetRcaArchNo from "@/content/work/dotnet-thread-pool-rca.arch.no";
import openselfArchNo from "@/content/work/openself.arch.no";
import devPlatformArchNo from "@/content/work/developer-platform-alerting-docs.arch.no";

const WORK_DIR = path.join(process.cwd(), "src/content/work");

const archBySlug: Record<string, Architecture | undefined> = {
  "sovereign-cloud-migration": sovereignArch,
  "healthcare-rhel-migration": healthcareArch,
  "puppet-to-ansible": puppetArch,
  "k8s-homelab": k8sHomelabArch,
  "tick-grafana-monitoring": tickArch,
  "ansible-server-mgmt": ansibleMgmtArch,
  "workspace-azure-platform": workspaceAzureArch,
  "traefik-gateway-api-pr": traefikGwArch,
  "oc-shared-secret-aws": ocSecretArch,
  "postgres-tls-healthcare": postgresTlsArch,
  "nas-pci-rhel-upgrade": nasPciArch,
  "betting-platform-cloud-migration": bettingArch,
  "dotnet-thread-pool-rca": dotnetRcaArch,
  "openself": openselfArch,
  "developer-platform-alerting-docs": devPlatformArch,
};

const archNoBySlug: Record<string, ArchText | undefined> = {
  "sovereign-cloud-migration": sovereignArchNo,
  "healthcare-rhel-migration": healthcareArchNo,
  "puppet-to-ansible": puppetArchNo,
  "k8s-homelab": k8sHomelabArchNo,
  "tick-grafana-monitoring": tickArchNo,
  "ansible-server-mgmt": ansibleMgmtArchNo,
  "workspace-azure-platform": workspaceAzureArchNo,
  "traefik-gateway-api-pr": traefikGwArchNo,
  "oc-shared-secret-aws": ocSecretArchNo,
  "postgres-tls-healthcare": postgresTlsArchNo,
  "nas-pci-rhel-upgrade": nasPciArchNo,
  "betting-platform-cloud-migration": bettingArchNo,
  "dotnet-thread-pool-rca": dotnetRcaArchNo,
  "openself": openselfArchNo,
  "developer-platform-alerting-docs": devPlatformArchNo,
};

// A Norwegian diagram is the English layout with its text swapped. A diagram
// without a Norwegian file fails the build in localizeArch.
function archFor(slug: string, lang: Lang): Architecture | undefined {
  const arch = archBySlug[slug];
  if (!arch || lang === "en") return arch;
  return localizeArch(arch, archNoBySlug[slug] ?? { nodes: {} }, slug);
}

export type WorkMeta = WorkFrontmatter & {
  body: string;
  arch?: Architecture;
};

const cache: Partial<Record<Lang, WorkMeta[]>> = {};

// English is <slug>.mdx, Norwegian <slug>.no.mdx with the same slug.
const fileLang = (file: string): Lang => (file.endsWith(".no.mdx") ? "no" : "en");

export function getAllWork(lang: Lang = "en"): WorkMeta[] {
  const hit = cache[lang];
  if (hit) return hit;
  const files = fs
    .readdirSync(WORK_DIR)
    .filter((f) => f.endsWith(".mdx") && fileLang(f) === lang);
  const items = files.map((file) => {
    const raw = fs.readFileSync(path.join(WORK_DIR, file), "utf8");
    const { data, content } = matter(raw);
    const fm = workFrontmatterSchema.parse(data);
    return { ...fm, body: content, arch: archFor(fm.slug, lang) };
  });
  items.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  cache[lang] = items;
  return items;
}

export function getWorkBySlug(slug: string, lang: Lang = "en"): WorkMeta | undefined {
  return getAllWork(lang).find((w) => w.slug === slug);
}
