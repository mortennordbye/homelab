// Norwegian twin of ../resume. Same roles in the same order: careerPathOf
// pairs them by index. The CV PDFs read the English module only.
import type * as En from "../resume";
import { careerPathOf, certs as enCerts } from "../resume";

const MONTHS: Record<string, string> = {
  Jan: "jan",
  Feb: "feb",
  Mar: "mars",
  Apr: "apr",
  May: "mai",
  Jun: "juni",
  Jul: "juli",
  Aug: "aug",
  Sep: "sep",
  Oct: "okt",
  Nov: "nov",
  Dec: "des",
};

export const certs: typeof En.certs = enCerts.map((c) => ({
  ...c,
  date: c.date.replace(/^[A-Z][a-z]{2}/, (m) => MONTHS[m] ?? m),
}));

export const education: typeof En.education = [
  {
    title: "Fagbrev som IKT-servicefagarbeider",
    institution: "Kunnskapsdepartementet",
    period: "Utstedt aug 2023",
    detail:
      "Jeg tok læretiden hos Basefarm / Orange Business, et toårig løp som ender med et nasjonalt anerkjent fagbrev. Jeg fikk bestått meget godt på fagprøven.",
  },
  {
    title: "IKT-servicefag (yrkesfag)",
    institution: "Kuben videregående skole, Oslo",
    period: "2020–2021",
    detail:
      "Et årslangt løp i det grunnleggende i IKT-servicefaget. Det omfattet feilsøking, kommunikasjon med brukere og drift av IT-systemer og -tjenester. Jeg jobbet praktisk med Linux- og Windows-servere i reelle situasjoner.",
  },
  {
    title: "Elektrofag (yrkesfag)",
    institution: "Ullern videregående skole, Oslo",
    period: "2019–2020",
    detail:
      "Et årslangt løp i grunnleggende elektrofag. Jeg bygde og analyserte kretser og fikk dypere kunnskap om maskinvare, som jeg har nytte av i infrastrukturarbeidet i dag.",
  },
];

export const experience: typeof En.experience = [
  {
    role: "Senior Platform Engineer",
    company: "Nimtech",
    location: "Oslo",
    period: "okt 2026 – nå",
    current: true,
    description: [
      "Jeg jobber som konsulent i Nimtech, og er senior plattformingeniør hos kundene til selskapet. Arbeidet kombinerer arkitektur, praktisk plattformutvikling og SRE.",
      "Oppdraget nå er hos et stort norsk konsern med virksomhet i flere sektorer, som har sin egen utviklerplattform på Kubernetes i Azure. Jeg har arkitekturansvar for standard varsling og dokumentasjon, og bygger begge deler inn i vending og selvbetjening i plattformen, slik at produktteamene får dem når de bestiller et miljø.",
      "Jeg har bygget AI-støtte inn i dokumentasjonsløsningen, med en plugin for Claude Code laget for hele organisasjonen og dokumentasjon som AI-verktøy kan lese gjennom MCP.",
      "Jeg rapporterer til CIO og CTO hos kunden, og avklarer retningen med dem annenhver uke.",
    ],
    timeline: {
      note: "Konsulent. Platform engineering, arkitektur og SRE.",
    },
  },
  {
    role: "Cloud Engineer",
    company: "Orange Business",
    location: "Oslo",
    period: "jan 2026 – sep 2026",
    description: [
      "Jeg var cloud engineer i Oranges oppdragsteam og ble plassert hos kunder etter en konsulentmodell. I løpet av året hadde jeg tre oppdrag. Det var en Azure-migrering for en kunde med en bettingplattform, en Azure-plattform for en intern avdeling i Orange som jeg designet alene, og en gjennomgang av Azure-driften hos en kunde i offentlig sektor.",
      "På bettingoppdraget tok jeg over arkitektansvaret på Orange-siden i april 2026 da den forrige arkitekten sluttet, og fra da av gikk alle tekniske beslutninger i oppdraget gjennom meg. Jeg gjorde mesteparten av arbeidet med Terraform-modulene på tvers av plattformen (AKS, vWAN, Front Door, ACR, Log Analytics, Managed Grafana, kjernetjenester i Argo CD) og skrev om store deler etter hvert som arkitekturen endret seg. Jeg bygde observability-stacken fra bunnen av, med produksjonsvarsler i Terraform mot AMBA-baselinen. Jeg migrerte rundt 30 mikrotjenester fra Windows Server og .NET driftet av Orange over til AKS, tjeneste for tjeneste, med topper på over 33 millioner forespørsler i døgnet på kampdager.",
      "Jeg drev arkitekturarbeidet etter migreringen. Det omfattet migreringen av ServiceBus til kundens nye abonnement, flyttingen av kundens hoveddomene til Azure DNS og en DR-plan for bortfall av en Azure-region, basert på at alt rulles ut på nytt fra kode og med runbooks for førstelinjen. Policy-as-code med EPAC kom ikke på plass innenfor oppdraget, så det gikk i stedet til kundens CISO som en arkitekturbeslutning (ADR). Oppdraget ble avsluttet i august 2026, og plattformen ble overlevert til Managed Services og kundens technical account manager. Jeg jobbet også sammen med kundens team for å stabilisere produksjonen etter migreringen. Et gjentakende mønster med .NET thread-pool starvation ble avdekket gjennom observability, gjenskapt i et testoppsett bygget av kundens egne komponenter og løst med en async-refaktorering som kundens utviklere ledet.",
      "Under migreringen ble bettingkunden flyttet fra NGINX Ingress Controller til Traefik med Gateway API. Flere TLS-sertifikater på én listener krevde en nødløsning (ett listener-navn per sertifikat), så jeg bidro med patchen upstream som lar Gateway API slå opp flere sertifikat-secrets på én listener direkte. Den er merget og sluppet i Traefik v3.7.0.",
      "For den interne avdelingen i Orange designet og leverte jeg Azure-plattformen under avdelingens automatiseringsprodukter for Entra ID og Microsoft 365, som styrer konfigurasjon som kode på tvers av 15 kundetenants. Arbeidet dekket oppsettet av abonnementer etter WAF Application Landing Zone, ACR og Container Apps for hosting, Azure DNS og GitHub-repoet med Terraform-pipelines, slik at teamet som overtok, drifter plattformen selv. Utrullingen av images er satt opp slik at Terraform er eneste sannhetskilde for hva som kjører, og føderert OIDC erstatter langlivede tokens.",
      "På oppdraget i offentlig sektor gjennomgikk jeg et Azure-miljø levert som lift-and-shift og gjorde funnene om til tiltak som driftsteamet eier. Jeg sporet 90 dager med hull i SQL point-in-time restore tilbake til det som utløste dem, bygde en Azure-workbook som viser hver brutt backupkjede og årsaken til den, og lukket et patchetterslep på 250 dager på Linux-vertene med en rutine for å holde dem oppdatert.",
      "Til daglig jobbet jeg med Azure (AKS, vWAN, Front Door, Key Vault, ACR, AMW, LAW, Managed Grafana), Terraform, Argo CD, Helm, Kustomize, External Secrets Operator, cert-manager, OpenTelemetry Collector og Traefik.",
    ],
    timeline: {
      note: "Azure-plattformer, Terraform, GitOps, overvåking.",
    },
  },
  {
    role: "System Consultant / Technical Account Manager",
    company: "Orange Business",
    location: "Oslo",
    period: "aug 2025 – jan 2026",
    description: [
      "Etter førstegangstjenesten kom jeg tilbake til Orange Service Delivery 3 i den samme rollen som System Consultant og TAM, med en portefølje av driftskunder parallelt. Jeg var TAM for en B2B SaaS-kunde og en pasientrettet helsekunde, de facto teknisk eier av RHEL-serverne til luftfartskunden, der den tildelte TAM-en jobbet mest med Windows, og hadde ansvar som teammedlem på to Kubernetes-clustere hos helsekunder.",
      "På PCI-miljøet til luftfartskunden hadde jeg ansvaret for programmet for nye hovedversjoner av RHEL. ClamAV nådde end-of-life på RHEL7 (under utvidet support), og applikasjonen kunne ikke rulles ut på nytt innenfor tidsvinduet som fantes. Det tvang fram en in-place-oppgradering til RHEL8 av PCI-miljøet på rundt 40 verter. IPA tåler ikke en in-place-oppgradering, så IPA-nodene ble bygget på nytt som en ren installasjon på nye VM-er med RHEL9, og autentiseringslaget gikk fra passordsynkronisering til AD-trust mot PCI-domenet i Windows AD. Jeg bygde CIS-herdingen på nytt som en Ansible-rolle for å gjenopprette baselinen som in-place-oppgraderingen delvis hadde nullstilt. I et parallelt løp rullet jeg ut OpenTelemetry-agenten fra Sumologic på alle de 150 RHEL-vertene med Ansible.",
      "Hos to helsekunder kjørte jeg koordinerte programmer for rullerende oppgraderinger på tre lag (Kubernetes, OS og kjernetjenester, blant annet Traefik og Fluent Bit) i stage- og prod-miljøene hos begge, og holdt de kliniske arbeidslastene som er koblet til NHN, i drift underveis. Norsk Helsenett (NHN, det regulerte helsenettet med strenge krav til peering og etterlevelse) var en aktiv avhengighet hos begge kundene.",
      "Til daglig jobbet jeg med RHEL 7/8/9, Kubernetes, Ansible, PostgreSQL, F5 BIG-IP, Sumologic med OpenTelemetry, IPA og Active Directory.",
    ],
    timeline: {
      role: "System Consultant",
      note: "Helse og luftfart, Kubernetes og RHEL on-prem.",
    },
  },
  {
    role: "SSS-instruktør, brann og havari",
    company: "Sjøforsvaret",
    location: "KNM Tordenskjold",
    period: "aug 2024 – aug 2025",
    description: [
      "Jeg avtjente førstegangstjenesten ved Sjøforsvarets sikkerhetsskole (SSS) på KNM Tordenskjold. Etter et kvalifiseringsprogram på seks måneder ble jeg sertifisert som selvstendig instruktør. Jeg underviste rekrutter, offiserer og kystvakt- og sjøoffiserselever gjennom øvelser med levende ild, røykdykk og havariøvelser.",
      "Jeg designet og rullet ut sikkerhetsbaselinen for enhetens arbeidsstasjoner for digitale eksamener. Maskinene hadde gått uten sentral Group Policy, og sluttbrukerkontoene kjørte med lokale administratorrettigheter. Jeg innførte en herdingsprofil styrt av GPO (fjerning av privilegert tilgang, håndheving av kontosperring og passordpolicy) med PowerShell, slik at maskinparken fulgte standard policy for arbeidsstasjoner. Jeg erstattet manuell oppretting av kontoer og statusrapportering med automatiserte PowerShell-verktøy som enheten eier videre.",
      "Gjennom året i førstegangstjenesten holdt jeg en selvhostet plattform for Kubernetes, GitOps og CI i gang for å holde meg faglig oppdatert. Den ble grunnmuren for dagens homelab-plattform.",
    ],
    timeline: {
      role: "Instruktør i Sjøforsvaret",
      company: "KNM Tordenskjold",
      note: "Hendelseshåndtering, undervist med ro under press.",
    },
  },
  {
    role: "System Consultant / Technical Account Manager",
    company: "Orange Business",
    location: "Oslo",
    period: "aug 2023 – aug 2024",
    description: [
      "Jeg var System Consultant i Orange Service Delivery 3 og hadde en parallell konsulentportefølje på rundt sju kunder innen luftfart (PCI og ikke-PCI), transport, helse (to), B2B SaaS og offentlig sektor. Jeg var TAM for to av dem og de facto teknisk eier hos andre der oppdragsmodellen krevde det. Konsulentarbeidet dreide seg om Linux- og RHEL-plattformer, Kubernetes, automatisering og nettverk, og omfattet også Windows Server og hele infrastrukturteamets ansvar der kunden krevde det. Integrasjoner mot Norsk Helsenett (NHN, det regulerte helsenettet med strenge krav til peering og etterlevelse) for utveksling av kliniske data var en avhengighet som gikk igjen hos flere kunder.",
      "Jeg migrerte Kubernetes-plattformen i produksjon hos en kunde i transportsektoren fra en stor leverandør av offentlig sky til Kubernetes on-prem, for etterlevelse av GDPR og krav til datalokalisering. Jeg valgte en blue-green-strategi med lagringen bygget på nytt på NetApp NFS. Den dekket de to clusterne (test og prod) som utgjorde den interne utviklerplattformen, og ga en ren overgang. Kunden hadde fem clustere under driftsavtalen med seks noder hver.",
      "Hos en B2B SaaS-kunde gjennomførte jeg migreringen av konfigurasjonsstyring fra Puppet til Ansible. Jeg skrev alle Ansible-rollene alene, lagret dem i GitLab on-prem og rullet dem ut med Jenkins, og erstattet e-post-, applikasjons-, jumphost- og Postgres-servere. Samtidig kjørte jeg en blue-green-utrulling på nytt av applikasjonsserverne fra RHEL7 til RHEL8/9. Begge sporene gikk parallelt gjennom oppdraget før førstegangstjenesten.",
      "Hos en pasientrettet helsekunde bygde jeg en egen bro for tilgangslogger fra Prometheus til TICK, som førte kundens foretrukne datamodell i Prometheus inn i den sentrale TICK-stacken. Jeg satte også opp åtte nye VM-er ved siden av de eksisterende og rullet ut F5 WAF på nytt, med migrering av policyer, på et ryddigere nettverkssegment.",
      "Hos to andre helsekunder hadde jeg ansvaret for vertsstacken for Postgres, med en full ny utrulling fra RHEL7 til RHEL9 og deretter migrering av tilkoblingsstrenger til TLS med sertifikater. Jeg driftet også kjernetjenestene i Kubernetes (Traefik, Fluent Bit) og clusterdrift på OS-nivå (CoreDNS-overstyringer, ulimit-tuning) i miljøene deres. NHN-integrasjon for utveksling av kliniske data var en aktiv avhengighet hos begge.",
      "For en norsk kunde i offentlig sektor hadde jeg ansvaret for den selvhostede Atlassian-plattformen (Jira, Confluence, MySQL), leverte oppgraderinger til nye hovedversjoner og driftet nettverkskanten rundt med F5 og Cisco, overvåket med TICK.",
      "Til daglig jobbet jeg med Kubernetes, RHEL, Ansible, Jenkins, Argo CD, Terraform, PostgreSQL, F5 BIG-IP, TICK (Telegraf, InfluxDB, Chronograf, Kapacitor) og GitLab (on-prem). Python, Bash og PowerShell brukte jeg ved behov.",
    ],
    timeline: {
      role: "System Consultant",
      note: "Kubernetes og Linux for kunder i regulerte bransjer.",
    },
  },
  {
    role: "Operations Technician",
    company: "Basefarm / Orange Business",
    location: "Oslo",
    period: "aug 2021 – aug 2023",
    description: [
      "Jeg jobbet i Operations Center hos Basefarm, senere Orange Business. Jeg var førstelinje for rundt 250 kunder i Norge, Sverige og Nederland og håndterte hendelser, endringsønsker, alarmer og hele ITIL-flyten (event, incident, change og service request) på tvers av OSI-modellen.",
      "Innen fem måneder etter at jeg begynte, fikk jeg rollen som leder for Incident Team (INO), en intern rolle som gikk på rundgang i OC-teamet, og senere også rollen som leder for Change Team (CNO). I den siste fasen gikk jeg over i skiftrotasjonen for seniorer, som betydde at jeg alene hadde førstelinjeansvaret om natten for alle de 250 kundene.",
      "Jeg jobbet i førstelinjen med kundemiljøer on-prem, i Azure og i AWS, med overvåking av plattformer, håndtering av alarmer og gjennomføring av endringer for alle de 250 kundene.",
      "Ved siden av skiftarbeidet hadde jeg flere interne ansvarsområder. Jeg var vedlikeholdsansvarlig for større CAB-godkjente infrastrukturendringer om natten (beslutninger om å rulle tilbake, eskaleringer og statusrapportering hver time), administrerte CMDB og sto for onboarding og introduksjon til CNO-teamet for rundt 25 nyansatte.",
      "Blant mine egne leveranser i perioden var et verktøy for å dele hemmeligheter, driftet i AWS, som hele driftssenteret tok i bruk (og som erstattet en manuell overlevering), en forward proxy med Squid som jeg bygde fra bunnen av med Ansible mens jeg var utlånt til en intern utviklingsavdeling, og en reserveleverandør for SMS som jeg fant og integrerte for å fjerne avhengigheten av én leverandør for levering av RSA-tokens og tilbakestilling av passord.",
      "Til daglig jobbet jeg med Linux og Windows Server, VMware ESXi, NetApp og Rubrik, Cisco-brannmurer og -switcher, F5 BIG-IP, SolidDNS, Digicert, Squid, Ansible, Azure og AWS. Jeg tok AWS Fundamentals-sertifiseringen i perioden.",
    ],
    timeline: {
      note: "Hybride miljøer, alarmmottak, full skiftrotasjon.",
    },
  },
  {
    role: "Kursholder i programmering",
    company: "Oslo kommune",
    location: "Oslo",
    period: "2018–2019",
    description: [
      "Jeg var deltidsinstruktør i programmering for Oslo kommunes tilbud etter skoletid (Utdanningsetaten) mens jeg selv gikk på ungdomsskolen. Sammen med en annen instruktør lærte jeg grupper på femte trinn grunnleggende programmering gjennom veiledede oppgaver der de bygde spill, på fire skoler i Oslo. Det var første gang jeg underviste i teknologi, og jeg lærte hvor mye det faktisk hjelper å forklare ting enkelt.",
    ],
  },
];

export const careerPath: typeof En.careerPath = careerPathOf(experience);

export const summary: string =
  "Jeg jobber som platform engineer med automatisert og sikker infrastruktur i regulerte bransjer. Jeg har fokus på Azure-native plattformer, Kubernetes (AKS og on-prem med Talos), GitOps med Argo CD og CI/CD basert på Terraform. Jeg har jobbet med kunder innen helse og luftfart, der integrasjoner med F5 WAF, SIEM og IDS trengs for å møte strenge krav til etterlevelse og tilgjengelighet. Til daglig jobber jeg med plattformdelene et cluster er avhengig av, blant annet Traefik, Cilium, External Secrets Operator, cert-manager, Prometheus og OpenTelemetry. Hjemme drifter jeg også et Talos-cluster med seks noder som en åpen lab. Konfigurasjon og eksperimenter ligger på GitHub.";
