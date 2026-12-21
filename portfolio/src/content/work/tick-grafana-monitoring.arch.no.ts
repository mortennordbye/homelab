import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    tick: "TICK-stacken",
  },
  nodes: {
    fleet: {
      label: "Vertene i homelaben",
      role: "Alle verter på LAN-et, både fysiske, virtuelle og containere",
      why: "En vert som ikke blir målt, er en blindsone, så alle noder kjørte samme agent.",
    },
    telegraf: {
      role: "Samler metrikker på hver vert",
      scale: "På OS-nivå, med CPU, minne, disk-I/O og nettverk",
    },
    influx: {
      role: "Tidsseriedatabase",
      why: "Laget for innsamling av metrikker med høy kardinalitet. Telegraf og InfluxDB er laget for å fungere sammen (T og I i TICK).",
    },
    chrono: {
      role: "Grensesnitt for utforsking",
      why: "Nyttig for raske sjekker av hvordan en metrikk ser ut, før jeg bestemte om den fortjente et fast panel i Grafana.",
    },
    kapacitor: {
      role: "Varslingsmotor for strømmende data",
      why: "Logikken for varsling ligger ved dataene i stedet for oppå dashbordene.",
    },
    grafana: {
      role: "Dashbordene jeg faktisk ser på",
      why: "Chronograf var til utforsking. Grafana hadde panelene jeg kom tilbake til. Ved å holde dem adskilt forble hoveddashbordene lesbare.",
    },
    discord: {
      label: "Discord-kanal",
      role: "Mottar varsler via webhook",
      why: "Varslene går dit jeg allerede er. En varslingskjede som ingen leser, er det samme som å ikke ha en.",
    },
    ansible: {
      role: "Ruller ut agenter og konfigurasjon for innsamling",
    },
    gitlab: {
      role: "Starter playbooks ved hver commit",
      why: "Samme pipeline-mønster som resten av homelaben. Konfigurasjon for observability glir ut på samme måte som applikasjonskonfigurasjon, så den får samme behandling.",
    },
  },
  edges: {
    "influx>grafana": "spørringer",
    "kapacitor>discord": "webhook",
  },
};

export default text;
