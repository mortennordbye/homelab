import type { Dict } from "@/lib/i18n";

/** Every word a visitor meets on the way into the server and inside it.
 *  Site copy rule: no colons, semicolons or em dashes in either language. */
export type ServerText = {
  locale: string;
  goIn: string;
  forHardware: string;
  back: string;
  hardware: string;
  inside: (host: string) => string;
  controls: string;
  skip: string;
  tapSkip: string;
  read: string;
  goOut: string;
  processor: string;
  cores: string;
  coresValue: (cores: number, threads: number) => string;
  clock: string;
  memory: string;
  storage: string;
  network: string;
  runs: string;
  controlPlane: string;
  worker: string;
  noAnswer: string;
  readAt: (when: string) => string;
  wayIn: string;
  labelMemory: string;
  labelStorage: string;
  labelNetwork: string;
  cpuBody: (host: string) => string;
  nodesReady: string;
  of: (a: string, b: string) => string;
  pods: string;
  cpuInUse: string;
  coreUnit: string;
  syncCount: (n: string) => string;
  memoryTitle: (size: string) => string;
  memoryBody: (host: string) => string;
  clusterMemory: string;
  networkBody: string;
  lastDay: string;
  requestCount: (n: string) => string;
  errors: string;
  errorCount: (n: number, shown: string) => string;
  diskTitle: (size: string) => string;
  diskBody: string;
  volumes: string;
  volumeCount: (n: string) => string;
  claimed: string;
  appBody: string;
  appState: string;
  states: Record<string, string>;
  unknown: string;
  wayOut: string;
};

export const text: Dict<ServerText> = {
  en: {
    locale: "en",
    goIn: "go inside",
    forHardware: "press I for the hardware",
    back: "Back to the room",
    hardware: "Hardware",
    inside: (host) => `You are inside ${host}`,
    controls: "Click to look around. WASD to walk, Shift to run, space to jump, C to crouch, E to use.",
    skip: "Press any key to skip",
    tapSkip: "Tap to skip",
    read: "read",
    goOut: "go back out",
    processor: "Processor",
    cores: "Cores",
    coresValue: (cores, threads) => `${cores} cores, ${threads} threads`,
    clock: "Base clock",
    memory: "Memory",
    storage: "Storage",
    network: "Network",
    runs: "Runs",
    controlPlane: "Control plane",
    worker: "Worker",
    noAnswer: "No live numbers right now. The cluster did not answer.",
    readAt: (when) => `Live from the cluster, measured ${when}.`,
    wayIn: "The way in",
    labelMemory: "the lit edge shows memory in use",
    labelStorage: "Proxmox and its virtual machines",
    labelNetwork: "every request comes through here",
    cpuBody: (host) =>
      `The processor of ${host}. Three machines like this one run Genesis, the Kubernetes cluster behind this site. Argo CD keeps it the way Git says.`,
    nodesReady: "Nodes ready",
    of: (a, b) => `${a} of ${b}`,
    pods: "Pods running",
    cpuInUse: "CPU in use",
    coreUnit: "cores",
    syncCount: (n) => `${n} syncs in 24 hours`,
    memoryTitle: (size) => `${size} memory`,
    memoryBody: (host) =>
      `The memory of ${host}, with one of my projects on each chip. The lit edge on top shows how much memory the whole cluster uses.`,
    clusterMemory: "Memory in cluster",
    networkBody:
      "Every request to this site comes in here, as light in the copper. Cloudflare answers for the address, the UniFi gateway filters the traffic, and Traefik sends it to the right app.",
    lastDay: "Last 24 hours",
    requestCount: (n) => `${n} requests`,
    errors: "Server errors",
    errorCount: (n, shown) => (n === 0 ? "none" : shown),
    diskTitle: (size) => `${size} disk`,
    diskBody:
      "This disk holds Proxmox and the disks of the virtual machines. The large data lives on the NAS next to this machine, and a restore test checks the backups every month.",
    volumes: "Volumes",
    volumeCount: (n) => `${n} volumes`,
    claimed: "Space set aside",
    appBody:
      "KEDA scales this app to zero when nobody uses it. The next request wakes it, and the lamp comes on.",
    appState: "Right now",
    states: { awake: "awake", asleep: "asleep" },
    unknown: "unknown",
    wayOut: "The way out",
  },
  no: {
    locale: "nb",
    goIn: "gå inn",
    forHardware: "trykk I for maskinvaren",
    back: "Tilbake til stua",
    hardware: "Maskinvare",
    inside: (host) => `Du er inne i ${host}`,
    controls: "Klikk for å se deg rundt. Gå med WASD, løp med Shift, hopp med mellomrom, huk deg med C, bruk ting med E.",
    skip: "Trykk en tast for å hoppe over",
    tapSkip: "Trykk for å hoppe over",
    read: "lese om",
    goOut: "gå ut igjen",
    processor: "Prosessor",
    cores: "Kjerner",
    coresValue: (cores, threads) => `${cores} kjerner, ${threads} tråder`,
    clock: "Grunnfrekvens",
    memory: "Minne",
    storage: "Lagring",
    network: "Nettverk",
    runs: "Kjører",
    controlPlane: "Control plane",
    worker: "Worker",
    noAnswer: "Ingen ferske tall akkurat nå. Clusteret svarte ikke.",
    readAt: (when) => `Rett fra clusteret, målt ${when}.`,
    wayIn: "Veien inn",
    labelMemory: "den lysende kanten viser minne i bruk",
    labelStorage: "Proxmox og de virtuelle maskinene",
    labelNetwork: "all trafikk kommer inn her",
    cpuBody: (host) =>
      `Prosessoren i ${host}. Tre slike maskiner kjører Genesis, Kubernetes-clusteret bak denne siden. Argo CD sørger for at alt er slik det står i Git.`,
    nodesReady: "Noder klare",
    of: (a, b) => `${a} av ${b}`,
    pods: "Poder som kjører",
    cpuInUse: "CPU i bruk",
    coreUnit: "kjerner",
    syncCount: (n) => `${n} synker siste døgn`,
    memoryTitle: (size) => `${size} minne`,
    memoryBody: (host) =>
      `Minnet i ${host}, med ett av prosjektene mine på hver brikke. Den lysende kanten på toppen viser hvor mye minne hele clusteret bruker.`,
    clusterMemory: "Minne i clusteret",
    networkBody:
      "All trafikk til denne siden kommer inn her, som lys i kobberet. Cloudflare svarer for adressen, UniFi-gatewayen filtrerer, og Traefik sender trafikken videre til riktig app.",
    lastDay: "Siste døgn",
    requestCount: (n) => `${n} forespørsler`,
    errors: "Serverfeil",
    errorCount: (n, shown) => (n === 0 ? "ingen" : shown),
    diskTitle: (size) => `Disk på ${size}`,
    diskBody:
      "Her ligger Proxmox og diskene til de virtuelle maskinene. De store datamengdene ligger på NAS-en ved siden av, og en gjenopprettingstest sjekker sikkerhetskopiene hver måned.",
    volumes: "Volumer",
    volumeCount: (n) => `${n} volumer`,
    claimed: "Reservert plass",
    appBody:
      "KEDA skalerer denne appen til null når ingen bruker den. Neste besøk vekker den, og da tennes lampen.",
    appState: "Akkurat nå",
    states: { awake: "våken", asleep: "sover" },
    unknown: "ukjent",
    wayOut: "Veien ut",
  },
};
