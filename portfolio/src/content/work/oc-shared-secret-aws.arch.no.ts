import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    aws: "AWS, tenant for driftssenteret",
  },
  nodes: {
    sender: {
      label: "Avsender",
      role: "Har en hemmelighet som skal overleveres",
      why: "Før gikk det via e-post, chat og delte regneark. Ingen av dem består en sikkerhetsgjennomgang, og ingen av dem holder over tid.",
    },
    idp: {
      label: "IdP for driftssenteret",
      role: "Eksisterende autentisering i senteret",
      why: "Ingen ekstra tilgangsdata å forvalte. Alle som allerede har tilgang til senteret, kan bruke verktøyet. Ingen andre kan det.",
    },
    app: {
      label: "App for hemmeligheter",
      role: "Webtjeneste i Python",
      why: "Ett verktøy erstatter de tilfeldige måtene å overlevere på. Det lager en lenke som kan åpnes én gang, og gir den til avsenderen for å sende videre.",
    },
    store: {
      label: "Engangslager",
      role: "Kryptert hemmelighet som kan hentes én gang",
      why: "Lenken virker én gang. Klikk nummer to gir ingenting. Det fjerner den langvarige risikoen ved at en hemmelighet blir liggende i en innboks for alltid.",
    },
    audit: {
      label: "Logg over hentinger",
      role: "Hvem som hentet hva, og når",
      why: "Hvis tilgangsdata senere må byttes ut, er loggen sporet å gå etter. Hele poenget med å gå bort fra e-post var å få dette sporet.",
    },
    recipient: {
      label: "Mottaker",
      role: "Åpner engangslenken",
      why: "Etter hentingen er hemmeligheten borte fra lageret. Bare loggføringen står igjen.",
    },
  },
  edges: {
    "idp>app": "innlogging",
    "app>recipient": "engangslenke",
  },
};

export default text;
