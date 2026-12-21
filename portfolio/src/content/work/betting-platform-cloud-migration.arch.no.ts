import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    azure: "Landing zone i Azure",
  },
  nodes: {
    users: {
      label: "Kunder · 33 mill. kall/kampdag",
      role: "Trafikk til spillplattformen",
      why: "Migreringen måtte skje tjeneste for tjeneste. En samlet overgang på én gang var for stor risiko ved topplast.",
    },
    fd: {
      role: "Global edge og perimeter",
      why: "Én edge med WAF foran clusteret. TLS mot kundene termineres her.",
    },
    traefik: {
      role: "Ingress til clusteret",
      why: "Traefik på Gateway API erstattet NGINX. Endringen upstream for flere sertifikater per listener kom fra kravene til denne kunden.",
    },
    aks: {
      label: "AKS · ~30 .NET-tjenester",
      role: "Kjøremiljø for mikrotjenester",
      why: "Hver forgjenger sto til etterfølgeren var verifisert i produksjon, og først da ble trafikken flyttet. Overgangen ga ingen tvungne regresjoner.",
    },
    windows: {
      label: "Windows-servere hos Orange",
      role: "Vert før migreringen",
      why: "Hver tjeneste flyttet ut for seg. Den gamle verten sto på ved siden av den nye til trafikken ble flyttet, så å rulle tilbake var bare en endring i rutingen.",
    },
    tfargo: {
      role: "Leveranse av plattformen",
      why: "All infrastruktur er kode, med GitOps på toppen. Varslene er Terraform-kode etter AMBA-baselinen, med samme sannhetskilde som arbeidslastene.",
    },
    monitor: {
      role: "Pipeline for telemetri",
      why: "Bygd fra bunnen av på Azure Monitor Workspace og Log Analytics. Sender data videre til Managed Grafana for driftsbildet.",
    },
    grafana: {
      role: "Dashbord og vakt",
      why: "Én Grafana for alle workspaces med telemetri. Som managed tjeneste gir den teamet ingen Grafana-verter å drifte.",
    },
  },
};

export default text;
