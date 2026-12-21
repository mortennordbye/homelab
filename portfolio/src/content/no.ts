// The Norwegian landing page at /no/. Job titles stay in English, as Norwegian
// IT writes them. Service and case-study pages behind it stay in English.
export const no = {
  // Name first, like the front page. Must stay within 60 characters.
  title: "Morten Victor Nordbye | Azure- og Kubernetes-konsulent, Oslo",
  description:
    "Senior Platform Engineer og konsulent innen Azure og Kubernetes i Oslo. Azure-arkitektur, Kubernetes og GitOps, og feilsøking i produksjon.",
  eyebrow: "Tilgjengelig · Oslo og remote",
  headline: "Platform Engineer og konsulent innen Azure og Kubernetes",
  sub: "Basert i Oslo. Jeg bygger og drifter Azure-infrastruktur for kundemiljøer: Azure-nettverk, AKS med GitOps, observability og plattformdelene som holder et cluster stabilt. Senior Platform Engineer i Nimtech. Åpen for konsulent- og plattformoppdrag.",
  servicesHeading: "Tjenester.",
  servicesDescription:
    "Tre områder jeg jobber med. Hvert av dem bygger på noe som allerede er levert, med casestudien lenket under.",
  services: [
    {
      slug: "azure-engineering-and-architecture",
      title: "Azure-arkitektur",
      blurb:
        "Azure-plattformer designet og bygget i Terraform, fra landing zone og nettverk til AKS og overvåking. Migrering av eksisterende tjenester til Azure, tjeneste for tjeneste.",
      proof:
        "Arkitekt på en Azure-migrering · rundt 30 mikrotjenester til AKS, over 33 millioner forespørsler per dag på det meste",
    },
    {
      slug: "platform-engineering",
      title: "Plattformutvikling",
      blurb:
        "Kubernetes-plattformer, GitOps med Argo CD og CI/CD, slik at team kan levere trygt. Hver endring går gjennom en pull request og kan rulles tilbake.",
      proof: "Bygde en GitOps-plattform på Talos · Argo CD app-of-apps på et cluster med seks noder",
    },
    {
      slug: "technical-troubleshooting",
      title: "Feilsøking i produksjon",
      blurb:
        "Rotårsaksanalyse når produksjonen feiler og ingen vet hvorfor, på tvers av nettverk, Kubernetes, operativsystem og applikasjon.",
      proof: ".NET thread-pool starvation funnet og rettet · produksjonen stabil igjen etter en async-refaktorering",
    },
  ],
  readMore: "Les mer (engelsk)",
  caseStudy: "Les casestudien",
  workHeading: "Utvalgte prosjekter.",
  workNote: "Casestudiene er på engelsk.",
  workSlugs: [
    "betting-platform-cloud-migration",
    "sovereign-cloud-migration",
    "dotnet-thread-pool-rca",
    "k8s-homelab",
  ],
  contactHeading: "Kontakt.",
  contactBody:
    "Ta kontakt om skyplattformer, plattformarbeid eller konsulentoppdrag. Jeg leser alt som kommer inn og svarer innen et par arbeidsdager.",
  writeToMe: "Skriv til meg",
  english: "English version",
} as const;
