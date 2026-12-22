import { HOUSE as enHouse, type Device, type DeviceId } from "../hardware";
import type { Lang } from "@/lib/i18n";

/**
 * Norwegian text for the devices in ../hardware.ts. Model names, numbers and
 * host names stay in the English data; only the prose is here.
 */
type DeviceText = Pick<Device, "label" | "role" | "tag">;

const HOST_ROLE =
  "Proxmox VE. Kjører én Talos-VM som control plane og én som worker. Står på høykant i et 3D-printet stativ.";

export const deviceText: Record<DeviceId, DeviceText> = {
  hyper1: { label: "hyper1", role: HOST_ROLE, tag: "Proxmox-node · hyper1" },
  hyper2: { label: "hyper2", role: HOST_ROLE, tag: "Proxmox-node · hyper2" },
  hyper3: { label: "hyper3", role: HOST_ROLE, tag: "Proxmox-node · hyper3" },
  modem: {
    label: "Modem",
    role: "Linjen inn. Alt under avhenger av den, og ingenting overvåker den.",
    tag: "Modem fra leverandøren",
  },
  gateway: {
    label: "Gateway",
    role: "Ruting, brannmur og DHCP for hele hjemmet, også VLAN-et til clusteret.",
    tag: "Gateway / ruter",
  },
  ha: {
    label: "Home Assistant",
    role: "Hjemmeautomasjon. Den står med vilje utenfor clusteret, slik at hjemmet fungerer selv om Kubernetes er nede.",
    tag: "Home Assistant-maskin",
  },
  nas: {
    label: "NAS",
    role: "Alle persistente volumer i clusteret, over NFS. Den kjører også en VM med Proxmox Backup Server.",
    tag: "NAS · delt lagring og backup",
  },
  switch: {
    label: "Switch",
    role: "Hver maskin i skapet er koblet hit. To av de åtte portene er ledige.",
    tag: "Administrert switch",
  },
  sonos: {
    label: "Sonos",
    role: "Høyttaleren i skapet. Den grupperes og styres fra Home Assistant, som også spiller det åpenbare i rommet på /place.",
    tag: "Smarthøyttaler",
  },
  ap: {
    label: "Tilgangspunkt",
    role: "WiFi 6 for hele hjemmet. Alt trådløst kobler seg hit, også Home Assistant-maskinen med Zigbee-koordinatoren.",
    tag: "WiFi 6-tilgangspunkt",
  },
  zigbee: {
    label: "Zigbee",
    role: "Zigbee-koordinator, paret med Home Assistant. Alle sensorer og knapper i hjemmet snakker med denne antennen, ikke med clusteret.",
    tag: "Zigbee-koordinator",
  },
  hue: {
    label: "Hue Bridge",
    role: "Hub for lyset, paret med Home Assistant og ikke med clusteret.",
    tag: "Hub for smartlys",
  },
};

/** Every fact key the devices in ../hardware.ts use. */
type FactKey =
  | "type"
  | "monitored"
  | "cpu"
  | "storage"
  | "network"
  | "os"
  | "ram"
  | "capacity"
  | "cache"
  | "dsm"
  | "ports"
  | "control"
  | "host"
  | "control plane"
  | "worker";

const factKey: Record<FactKey, string> = {
  type: "type",
  monitored: "overvåket",
  cpu: "cpu",
  storage: "lagring",
  network: "nettverk",
  os: "os",
  ram: "ram",
  capacity: "kapasitet",
  cache: "cache",
  dsm: "dsm",
  ports: "porter",
  control: "styring",
  host: "vert",
  "control plane": "control plane",
  worker: "worker",
};

/** Fact values that are prose. Model names and numbers are not listed and stay as they are. */
const factValue: Record<string, string> = {
  "Cable modem": "Kabelmodem",
  No: "Nei",
  "Gateway / router": "Gateway / ruter",
  "Managed switch": "Administrert switch",
  "Smart speaker": "Smarthøyttaler",
  "WiFi 6 access point": "WiFi 6-tilgangspunkt",
  "Zigbee coordinator": "Zigbee-koordinator",
  "Smart lighting hub": "Hub for smartlys",
};

/** A device with its prose in the given language. English returns the device unchanged. */
export function localDevice(device: Device, lang: Lang): Device {
  if (lang === "en") return device;
  return {
    ...device,
    ...deviceText[device.id],
    facts: device.facts.map(([k, v]) => [factKey[k as FactKey] ?? k, factValue[v] ?? v]),
  };
}

/** Norwegian twin of HOUSE, for the /place room. Model names stay. */
export const HOUSE: typeof enHouse = {
  flexMini: {
    model: enHouse.flexMini.model,
    tag: "Administrert switch",
    facts: [["type", "Administrert switch"], ["overvåket", "Nei"]],
  },
  bleProxy: {
    model: enHouse.bleProxy.model,
    tag: "Bluetooth-proxy",
    facts: [["type", "Bluetooth-proxy"], ["formål", "Lengre rekkevidde for Bluetooth"]],
  },
  camera: {
    model: enHouse.camera.model,
    tag: "Overvåkingskamera",
    facts: [["type", "Overvåkingskamera"], ["formål", "Kameraovervåking innendørs"]],
  },
  voice: {
    model: enHouse.voice.model,
    tag: "Talesatellitt",
    facts: [["type", "Talesatellitt"], ["formål", "Talestyring (ESPHome, Wi-Fi)"]],
  },
  climate: {
    model: enHouse.climate.model,
    tag: "Zigbee-sensor for inneklima",
    facts: [["type", "Zigbee-sensor for inneklima"], ["formål", "Temperatur og luftfuktighet innendørs (ZHA)"]],
  },
  vibration: {
    model: enHouse.vibration.model,
    tag: "Zigbee-sensor for vibrasjon",
    facts: [["type", "Zigbee-sensor for vibrasjon"], ["formål", "Registrerer vibrasjon og helning (ZHA)"]],
  },
  contact: {
    model: enHouse.contact.model,
    tag: "Zigbee-sensor for dør og vindu",
    facts: [["type", "Zigbee-sensor for dør og vindu"], ["formål", "Viser om dør og vindu er åpne eller lukket (ZHA)"]],
  },
  leak: {
    model: enHouse.leak.model,
    tag: "Zigbee-sensor for vannlekkasje",
    facts: [["type", "Zigbee-sensor for vannlekkasje"], ["formål", "Varsler om vannlekkasje (ZHA)"]],
  },
};
