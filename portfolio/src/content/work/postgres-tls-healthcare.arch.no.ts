import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    estate: "Kliniske systemer koblet til Norsk Helsenett",
  },
  nodes: {
    clinical: {
      label: "Kliniske Kubernetes-apper",
      role: "Pasientrettede tjenester",
      why: "Produksjonstrafikk som ikke kan falle ut under en migrering av verter. Oppgraderingene av clusterne gikk i rekkefølge gjennom test, stage og prod for hver kunde.",
    },
    traefik: {
      role: "Ingress til clusteret",
      why: "Rutinglaget sto urørt gjennom oppgraderingen. Bare vertsstacken under databasen ble endret.",
    },
    "pg-old": {
      label: "Postgres på RHEL7",
      role: "Forrige vertsstack",
      why: "RHEL7 nådde slutten av støtteperioden. Migreringen var tvunget fram av livssyklusen til operativsystemet, ikke et valg.",
    },
    "pg-new": {
      label: "Postgres på RHEL9 (TLS)",
      role: "Ny vertsstack med krypterte tilkoblingsstrenger",
      why: "TLS med sertifikater erstattet klienttilkoblinger i klartekst. Med RHEL9 har operativsystemet støtte gjennom neste syklus.",
    },
    ansible: {
      role: "Bygging og oppgradering av verter",
      why: "Samme playbooks for begge kundene. De kan kjøres igjen ved neste store OS-oppgradering, i stedet for at det blir et nytt prosjekt fra bunnen av.",
    },
    fluentbit: {
      role: "Videresending av logger",
      why: "Telemetrien fortsatte gjennom overgangen. Det ble ikke noe hull i det kliniske revisjonssporet.",
    },
    nhn: {
      role: "Nasjonalt helsenett",
      why: "Utveksling av kliniske data. Integrasjonen holdt seg stabil gjennom oppgraderingene hos begge kundene, og det var kravet.",
    },
  },
  edges: {
    "traefik>pg-new": "TLS",
  },
};

export default text;
