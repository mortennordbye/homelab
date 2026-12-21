import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    sovereign: "Suveren grense, dataene blir i Norge",
  },
  nodes: {
    citizen: {
      label: "Norske borgere",
      role: "Sluttbrukere av tjenestene til transportselskapet",
      why: "Personopplysningene deres må bli i Norge etter GDPR og norske regler.",
    },
    eks: {
      label: "Amazon EKS (gammel)",
      role: "Opprinnelig plattform, nå faset ut",
      scale: "EKS over flere AZ-er i eu-west-*",
      why: "Produksjonstrafikken inneholdt personopplysninger om norske borgere. Myndighetene krevde at arbeidslastene skulle kjøre innenfor landets grenser, på maskinvare som selskapet selv kontrollerer.",
    },
    tf: {
      role: "Deklarativ infrastruktur og leveranse",
      why: "Hver endring går gjennom versjonskontroll og kodegjennomgang, og kan rulles tilbake. Overgangen gikk tjeneste for tjeneste, og veien tilbake var sjekket inn før hvert bytte.",
    },
    harbor: {
      role: "Registry for images og skanner for sårbarheter",
      why: "Hvert image ble skannet før det kunne kjøre i clusteret. Ingen uskannede baselag i produksjon.",
      links: ["goharbor.io"],
    },
    traefik: {
      role: "L7-ingress og TLS-terminering",
      why: "Moden gateway med god integrasjon mot K3s. Den erstattet ALB-laget i EKS uten endringer i tjenestene bak.",
      links: ["traefik.io"],
    },
    k3s: {
      label: "K3s-cluster",
      role: "Kubernetes i eget datasenter, innenfor Norges grenser",
      scale: "3 noder i control plane og n workers på maskinvaren til kunden",
      why: "Lett Kubernetes som passer til selvhostet drift. Samme API-er som EKS, så arbeidslastene ble flyttet uten store kodeendringer.",
    },
    workloads: {
      label: "Kundens arbeidslaster",
      role: "Transporttjenester i produksjon",
      why: "Overgangen gikk per tjeneste i stedet for alt på én gang. Hver arbeidslast ble flyttet når veien tilbake var øvd.",
    },
    telegraf: {
      role: "Agent for metrikker på hver node",
    },
    fluent: {
      role: "Videresender logger",
    },
  },
  edges: {
    "eks>k3s": "migrert",
  },
};

export default text;
