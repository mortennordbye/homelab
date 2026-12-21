import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    harness: "Testoppsett, isolert gjenskaping",
  },
  nodes: {
    spike: {
      label: "Lasttopp",
      role: "Toppen i produksjon som fikk appen til å feile",
      why: "Symptomet dukket opp under lasttoppen og igjen ved neste topp. Uten testoppsettet lot det seg ikke gjenskape når vi ville.",
    },
    prod: {
      label: ".NET-app på AKS",
      role: "Applikasjon i produksjon",
      why: "Liveness- og readiness-probene slo ut under last. Omstartene spredte seg, og appen klarte ikke å skalere opp for å ta unna toppen.",
    },
    probes: {
      label: "Liveness- og readiness-prober",
      role: "Der feilen viste seg",
      why: "Resten av teamet så omstarter og feil ved oppskalering i Log Analytics. Det var symptomet, ikke årsaken.",
    },
    logs: {
      role: "Telemetri om symptomene",
      why: "Nok til å se at noe var galt, men ikke nok til å finne årsaken. Testoppsettet tettet det hullet.",
    },
    repl: {
      label: "Testoppsett for gjenskaping",
      role: "Isolert gjenoppbygging av feilforløpet",
      why: "Samme komponenter som i produksjon, men i mindre skala. Da det feilet hver gang, var årsaken klar. Thread-poolen gikk full under last med mange synkrone kall.",
    },
    hc: {
      label: "Hill Climbing-flagg",
      role: "Justering av runtime",
      why: "Lar skaleringsalgoritmen for thread-poolen reagere kraftigere under lasttopper. Et kortsiktig tiltak mens omskrivingen ble ferdig.",
    },
    async: {
      label: "Async-omskriving (kunden)",
      role: "Varig løsning",
      why: "Utviklerne hos kunden skrev om de synkrone kallene. Jeg gikk gjennom endringene. Applikasjonen har vært stabil siden.",
    },
  },
  edges: {
    "prod>probes": "slår ut",
    "prod>repl": "gjenskapt i",
    "hc>prod": "tiltak",
    "async>prod": "løsning",
  },
};

export default text;
