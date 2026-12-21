import type * as en from "../infrastructure";
import type { PipelineHop, PlatformComponent } from "../infrastructure";

export const requestPath: readonly PipelineHop[] = [
  {
    icon: "user",
    name: "Du",
    desc: "HTTPS-forespørsel til nordbye.it",
    meta: "TLS 1.3",
  },
  {
    icon: "globe",
    name: "DNS",
    desc: "Cloudflare DNS peker rett på den offentlige IP-en til clusteret",
    meta: "ingen CDN foran",
  },
  {
    icon: "network",
    name: "Cilium LB",
    desc: "VIP annonsert på L2, lastbalansering med eBPF inn i clusteret",
    meta: "LoadBalancer IPAM",
  },
  {
    icon: "route",
    name: "Traefik",
    desc: "HTTPRoute i Gateway API, sertifikat fra cert-manager",
    meta: "gateway.networking.k8s.io",
  },
  {
    icon: "package",
    name: "portfolio pod",
    desc: "Herdet Node-runtime som serverer Next.js-appen",
    meta: "read-only rootfs",
  },
];

export const deployPath: readonly PipelineHop[] = [
  {
    icon: "commit",
    name: "git push",
    desc: "Commit til main i monorepoet for homelaben",
  },
  {
    icon: "cog",
    name: "GitHub Actions",
    desc: "Bygger imaget og oppdaterer taggen i manifestet i samme kjøring",
  },
  {
    icon: "registry",
    name: "GHCR",
    desc: "Imaget blir pushet og låst til commit-SHA-en, aldri :latest",
  },
  {
    icon: "sync",
    name: "Argo CD",
    desc: "Ser endringen i manifestet i Git og synkroniserer Application-ressursen",
    meta: "app-of-apps",
  },
  {
    icon: "server",
    name: "Talos-cluster",
    desc: "Rullerende oppdatering uten nedetid. Det du ser nå, er resultatet.",
    meta: "genesis",
  },
];

export const platform: readonly PlatformComponent[] = [
  {
    name: "Talos Linux",
    role: "Kubernetes-OS som ikke kan endres på disk og styres via API. Ingen SSH, ingen shell, ingen avvik fra konfigurasjonen.",
  },
  {
    name: "Cilium",
    role: "eBPF-CNI, L2-annonsering og LB-IPAM for VIP-er på bare metal.",
  },
  {
    name: "Traefik",
    role: "Implementasjon av Gateway API. HTTPRoutes, ikke Ingress-annotasjoner.",
  },
  {
    name: "Argo CD",
    role: "GitOps med app-of-apps. Git er den eneste veien for endringer inn i clusteret.",
  },
  {
    name: "cert-manager",
    role: "ACME-sertifikater blir utstedt og fornyet uten at noen rører dem.",
  },
  {
    name: "External Secrets",
    role: "Hemmeligheter blir synkronisert fra et eget lager. Ingen av dem ligger i Git.",
  },
  {
    name: "Prometheus + Grafana",
    role: "kube-prometheus-stack, med dashboards versjonert som kode.",
  },
  {
    name: "Loki + Tempo",
    role: "Loki samler loggene, og Tempo tar imot traces fra Traefik over OTLP.",
  },
];

// Same names and types as the English module.
const _check: Pick<typeof en, "requestPath" | "deployPath" | "platform"> = {
  requestPath,
  deployPath,
  platform,
};
void _check;
