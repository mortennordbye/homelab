import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    cluster: "K3s-cluster, første generasjon",
  },
  nodes: {
    user: {
      label: "Klienter på LAN",
      role: "Interne og eksterne brukere av homelaben",
      why: "En homelab har ingen managed lastbalanserer, så MetalLB delte ut L2-VIP-er på LAN-et for å gjøre tjenestene tilgjengelige.",
    },
    metallb: {
      role: "L2-lastbalanserer for bare metal",
      why: "Gjør jobben en managed lastbalanserer i skyen ville gjort i produksjon, med ARP-baserte VIP-er på LAN-et.",
    },
    traefik: {
      role: "Ingress-kontroller og TLS-terminering",
      why: "Samme gateway som jeg bruker på jobb. I homelaben prøver jeg ut ting før de når kundene.",
    },
    certmgr: {
      role: "Automatisk utstedelse av TLS-sertifikater",
      why: "Alle interne og offentlige tjenester får sertifikater uten manuelt arbeid, og de fornyes av seg selv.",
    },
    k3s: {
      role: "Kubernetes-cluster",
      scale: "Ett rack, dimensjonert for privat infrastruktur",
      why: "Jeg gikk bort fra ren Docker. Homelaben får samme grundighet som infrastrukturen hos kunder, fordi det er der jeg lærer hva som virker.",
    },
    gitlab: {
      label: "GitLab CE (selvhostet)",
      role: "Sannhetskilde og CI/CD",
      why: "Selvhostet, så homelaben ikke er avhengig av noe utenfor racket. Den kjører både kildekontroll og pipelines.",
    },
    argocd: {
      role: "GitOps-reconciler",
      why: "Clusteret er det repoet sier at det er. Ingen klikking i dashbordet for å gjøre endringer.",
    },
    helm: {
      role: "Pakking av applikasjoner",
    },
    apps: {
      label: "Apper (bl.a. forrige nettside)",
      role: "Arbeidslaster i clusteret",
      why: "Den forrige versjonen av denne nettsiden og staging-miljøet kjørte på denne stacken. Homelaben holdt dem i drift mens jeg lærte plattformen.",
    },
  },
  edges: {
    "argocd>k3s": "synkroniserer",
  },
};

export default text;
