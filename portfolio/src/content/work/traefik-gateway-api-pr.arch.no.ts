import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    listener: "Én listener i Gateway API, etter endringen",
  },
  nodes: {
    clients: {
      label: "TLS-klienter",
      role: "Vertsnavnene a.example, b.example og c.example",
      why: "Et vanlig TLS-oppsett fra virkeligheten. Egne vertsnavn per listener, hver med sitt eget sertifikat. Slik var det hos kunden, og det er ikke uvanlig.",
    },
    upstream: {
      role: "Repository med åpen kildekode",
      why: "Endringen berørte oppslaget av sertifikat-secrets og matchingen på SNI. Den ble gjennomgått og sluppet i v3.7.0 etter flere runder med maintainerne.",
    },
    traefik: {
      label: "Traefik HTTPS-listener",
      role: "TLS-terminering og valg av sertifikat etter SNI",
      why: "Før endringen ble bare ett sertifikat per listener tatt i bruk. Etter endringen slår listeneren opp flere sertifikat-secrets og velger ett etter vertsnavnet i SNI.",
    },
    "cert-b": {
      role: "Én TLSSecret per vertsnavn",
      why: "Sertifikatoppsettet kunden allerede hadde. Endringen lar listeneren binde alle samtidig.",
    },
    backends: {
      label: "Backend-tjenester",
      role: "Mål for HTTPRoute",
      why: "Når TLS er terminert, går trafikken til tjenesten som matcher. Endringen ligger i TLS-laget, og rutingen er uendret.",
    },
  },
  edges: {
    "clients>traefik": "SNI",
    "upstream>traefik": "endring",
  },
};

export default text;
