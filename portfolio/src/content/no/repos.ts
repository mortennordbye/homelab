// Norwegian twin of ../repos, for the /place shelf. Same repos in the same order.
import type * as En from "../repos";

export const projectRepos: typeof En.projectRepos = [
  { name: "homelab", object: "et eple på grenen", about: "GitOps-homelab med Talos Kubernetes, Argo CD og Terraform." },
  { name: "lawless-waf", object: "et skjold med cowboyhatt", about: "Justerer falske positiver i Azure WAF uten å betale for Log Analytics." },
  { name: "agentic-dr", object: "en bue for failover", about: "Lager infrastruktur for katastrofegjenoppretting fra IaC i produksjon ved behov." },
  { name: "verksted", object: "et verksted i lommeformat", about: "En arbeidsbenk på egen server for å styre kodeagenter fra mobilen." },
  { name: "headroom", object: "en pil under taket", about: "Privatøkonomi på egen server med budsjett, eiendeler, investeringer og lån." },
  { name: "logeverylift", object: "en vektskive på 20 kg", about: "PWA for treningslogg, laget for mobilen først." },
  { name: "ruter-cli", object: "en løper som jager en trikk", about: "Avgangstavle i terminalen for kollektivtrafikk i Norge." },
  { name: "innestemme", object: "et hus med stemme", about: "Lokal taleassistent i Rust som erstatter Assist i Home Assistant." },
  { name: "openself", object: "et fingeravtrykk", about: "Et åpent filformat for opplysninger om en person." },
  { name: "openvita", object: "en CV med fingeravtrykk", about: "Lager skreddersydde CV-er fra en OpenSelf-profil." },
  { name: "northlight", object: "et mykt lys fra nord", about: "Et rolig og lettlest Hugo-tema for teknisk skriving." },
  { name: "reelsmith", object: "en rødglødende avspillingsknapp på en ambolt", about: "Automatisk pipeline for korte videoer." },
];
