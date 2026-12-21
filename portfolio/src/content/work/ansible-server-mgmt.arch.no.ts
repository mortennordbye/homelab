import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    fleet: "Administrerte Linux-verter",
  },
  nodes: {
    engineer: {
      label: "Meg (commits)",
      role: "Én person står for alle endringer",
      why: "Jeg driver homelaben alene, men med samme review og CI-flyt som jeg ville bygd for et team. Vanen tar jeg med meg inn i kundeoppdrag.",
    },
    gitlab: {
      role: "Sannhetskilde og kjøremiljø for pipelines",
      why: "Hver endring går gjennom lint, dry-run og så apply. Ingen flere raske SSH-innlogginger for å redigere for hånd.",
    },
    ansible: {
      role: "Konfigurasjonsstyring uten agenter",
      why: "Konfigurasjonen ligger i versjonskontroll og kjøres fra en pipeline. Det er samme mønster som jeg vil ha på jobb, og jeg øver på det hjemme først.",
    },
    bootstrap: {
      label: "Bootstrap-rolle",
      role: "Fra ny vert til en kjent og god baseline",
      why: "Brukere, herding, basispakker og overvåkingsagenter. Hver ny Linux-vert starter med vilje fra samme sted.",
    },
    bind: {
      label: "DNS-rolle for BIND",
      role: "Intern autoritativ DNS",
      why: "DNS i homelaben bygges på nytt med én kjøring i pipelinen, ikke med en halv dag med håndredigering av sonefiler.",
    },
    hosts: {
      label: "Linux-verter",
      role: "Selve vertene",
      why: "Bytte av maskinvare er en rolig sak nå. Slett, installer, kjør pipelinen, ferdig.",
    },
  },
  edges: {
    "gitlab>ansible": "starter",
  },
};

export default text;
