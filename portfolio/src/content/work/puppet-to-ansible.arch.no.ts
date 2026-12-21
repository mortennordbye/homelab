import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    managed: "Miljøet vi drifter",
  },
  nodes: {
    eng: {
      label: "Ingeniører",
      role: "Teamet som drifter miljøet til daglig",
      why: "Den nye verktøykjeden må passe med måten de allerede jobber på. Oppsettet av rollene er standardisert, så nye ingeniører finner fram raskt.",
    },
    gitlab: {
      role: "Pipeline og sannhetskilde",
      why: "Hver endring går gjennom CI, så avvik i konfigurasjonen blir fanget i review av PR-en i stedet for under en hendelse.",
    },
    puppet: {
      label: "Puppet master (gammel)",
      role: "Opprinnelig konfigurasjonsstyring",
      why: "Hostingleverandøren til kunden faset ut støtten for Puppet. Vi gikk bort fra verktøyet, men beholdt den samme deklarative ideen. Kjøremiljøet endret seg, men sluttilstanden gjorde det ikke.",
    },
    ansible: {
      role: "Konfigurasjonsstyring uten agenter",
      why: "Ingen agenter, ingen sertifikater og ingen master å vedlikeholde. Ressursmodellen fra Puppet ble oversatt til idempotente Ansible-tasks som gir samme resultat uten å overraske dem som kjører dem.",
    },
    mail: {
      label: "E-postservere (Postfix)",
      role: "E-postplattform for kundene",
      why: "Bygd på nytt med Ansible-roller. Den nye versjonen kjørte ved siden av den som Puppet styrte, så kunden kunne sammenligne begge før trafikken ble flyttet.",
    },
    critical: {
      label: "Andre kritiske systemer",
      role: "Linux-servere i produksjon",
      why: "Å bytte en server er nå én kjøring i pipelinen i stedet for en halv dag med manuelt oppsett.",
    },
    monitor: {
      label: "Avvikssjekker",
      role: "Faste CI-kjøringer mot serverne",
      why: "Fanger avvik før de blir grunnen til at en hendelse tar lengre tid enn den burde.",
    },
  },
  edges: {
    "puppet>ansible": "migrert",
  },
};

export default text;
