import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    prod: "Herdet produksjonsmiljø",
  },
  nodes: {
    patient: {
      label: "Pasienttrafikk",
      role: "Sluttbrukere av den livskritiske tjenesten",
      why: "Øktene deres kan ikke brytes. Null nedetid var det viktigste kravet i hele migreringen.",
    },
    rhel7: {
      label: "RHEL 7 (gammel)",
      role: "Opprinnelig plattform, nå faset ut",
      why: "Utdatert og nær slutten av støtten fra leverandøren. Migrert bort før end-of-life.",
    },
    ansible: {
      label: "Ansible-roller",
      role: "Provisjonering og konfigurasjon",
      why: "RHEL9 ble bygd fra bunnen av ved siden av RHEL7 i stedet for å migreres in place. De samme playbookene kan bygge miljøet på nytt om flere år.",
    },
    f5: {
      role: "L7-brannmur for webapplikasjoner",
      why: "Regelsettene ble standardisert og lagt i versjonskontroll. Det ga færre engangsregler per miljø og færre overraskelser under hendelser.",
    },
    rhel9: {
      label: "RHEL 9-appservere",
      role: "Herdet applikasjonsplattform",
      scale: "Rullet ut parallelt med RHEL7, og trafikken ble flyttet ved overgangen",
      why: "Bygd med Ansible fra et rent ISO-image i stedet for å løftes over fra RHEL7. Alt som var rart med de gamle serverne, ble igjen på de gamle serverne.",
    },
    pg: {
      role: "Hoveddatabasen for applikasjonen",
      why: "Bygd på nytt med konfigurasjon styrt av Ansible. Backup og gjenoppretting ble øvd før overgangen.",
    },
    jumphost: {
      role: "Kontrollert vei inn for administrasjon",
      why: "Erstattet SSH for administrasjon fra hvor som helst. Hver privilegert økt går nå gjennom ett inngangspunkt med revisjonslogg.",
    },
    filebeat: {
      role: "Sender logger fra hver vert",
    },
    logstash: {
      role: "Sentral pipeline for logger",
      why: "Loggene samles på ett sted, så hendelseshåndtering betyr ikke lenger å logge inn på hver vert for å sjekke.",
    },
    siem: {
      role: "Sikkerhetsovervåking som tjeneste",
      why: "Korrelasjon og hendelseshåndtering fra ende til ende. Tilsynsmyndighetene i helsesektoren bryr seg mindre om at logger samles inn, og mer om at noen faktisk ser på dem.",
    },
  },
  edges: {
    "rhel7>rhel9": "migrert",
  },
};

export default text;
