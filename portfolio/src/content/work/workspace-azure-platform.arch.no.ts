import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    alz: "WAF Application Landing Zone, Azure-abonnement",
  },
  nodes: {
    team: {
      label: "Mottakende team",
      role: "Avdelingen i Orange som eier appen",
      why: "De beholder eierskapet etter overleveringen. Plattformen må være deres å drifte fra første dag, ikke min.",
    },
    github: {
      role: "Pipelines for plattformen",
      why: "Hver endring i infrastrukturen går gjennom CI. Teamet som tar over, eier repoet og runnerne.",
    },
    tf: {
      role: "Deklarativt abonnement og tjenester",
      why: "Landing zone, hosting av containere og DNS er kode. Plattformen kan rives og bygges opp igjen fra det samme grunnlaget.",
    },
    acr: {
      role: "Privat registry for images",
      why: "Ligger i samme abonnement, styrt med IAM og skannet. Ingen images hentes fra offentlige kilder inn i produksjonsmiljøet.",
    },
    capps: {
      role: "Kjøremiljø for arbeidslasten",
      why: "Passer størrelsen på appen uten å legge drift på AKS-nivå på teamet som tar over. Skalerer per revisjon, ikke per node.",
    },
    dns: {
      role: "Eget domene og ingress",
      why: "Sender det offentlige vertsnavnet til Container Apps-miljøet.",
    },
    users: {
      label: "Brukere av appen",
      role: "Mange ansatte innen IAM og Microsoft 365",
      why: "Tusenvis av brukere bruker appen. Plattformen ligger under, og de ser den aldri.",
    },
  },
  edges: {
    "acr>capps": "images",
  },
};

export default text;
