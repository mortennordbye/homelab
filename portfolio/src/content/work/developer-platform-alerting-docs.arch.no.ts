import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    platform: "Utviklerplattformen",
  },
  nodes: {
    team: {
      label: "Produktteam",
      role: "Bestiller et miljø og eier applikasjonen",
      why: "Teamet får varsling og dokumentasjon fra plattformen, og justerer begge deler i sitt eget repo.",
    },
    portal: {
      label: "Portal og API",
      role: "Selvbetjening for produktteamene",
      why: "Én innstilling slår på dokumentasjon. Plattformen vet allerede hvem som eier hva, så ingen trenger å vedlikeholde en egen liste.",
    },
    vending: {
      label: "Pipelines for vending",
      role: "Infrastrukturkode og GitHub Actions",
      why: "Det alle team trenger, blir laget på samme måte hver gang, og en forbedring når alle teamene.",
    },
    plugin: {
      label: "Plugin for Claude Code",
      role: "Hjelp til å sette opp, skrive og illustrere dokumentasjon",
      why: "Den felles standarden følger med verktøyet, så utviklerne slipper å lære den først. Den skriver bare fakta som har en kilde.",
    },
    alerts: {
      label: "Varsler i Grafana",
      role: "Varslingsregler som kode",
      why: "Testet i et eget miljø og mot historiske data før de ble tatt i bruk, slik at de første varslene var verdt å lese.",
    },
    docs: {
      label: "Dokumentasjonstjeneste",
      role: "Publiserer fra Git til en nettside og til Confluence",
      why: "Utviklerne skriver rett ved koden, og alle andre leser der de allerede leter.",
    },
    receivers: {
      label: "Teamkanal og SMS",
      role: "Teamet som eier applikasjonen, og den som har vakt",
      why: "Et varsel går til noen som kan gjøre noe med det. Bare kritiske feil går på SMS.",
    },
    readers: {
      label: "Folk og AI-verktøy",
      role: "Leser den samme dokumentasjonen",
      why: "Sidene publiseres også som ren Markdown med en indeks, og AI-verktøy får lesetilgang gjennom MCP.",
    },
  },
  edges: {
    "team>portal": "bestilling",
  },
};

export default text;
