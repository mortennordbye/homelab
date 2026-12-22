import { serviceSchema, type Service } from "../schemas";
import type * as en from "../services";

const raw: Service[] = [
  {
    slug: "azure-engineering-and-architecture",
    title: "Azure-arkitektur",
    seoTitle: "Azure-konsulent, Oslo",
    accent: "brand",
    proof: {
      label:
        "Arkitekt på en Azure-migrering · rundt 30 mikrotjenester flyttet til AKS, over 33 millioner forespørsler i døgnet på det meste",
      workSlug: "betting-platform-cloud-migration",
    },
    blurb:
      "Azure-plattformer designet og bygget med Terraform, fra landing zone og nettverk til AKS og overvåking. Jeg flytter også eksisterende tjenester til Azure, én og én.",
    summary:
      "Som Azure-konsulent i Oslo designer og bygger jeg miljøer som tåler produksjon og er lette å forstå for teamet som drifter dem. Det omfatter arkitekturvalgene, Terraform-koden som implementerer dem og migreringen av eksisterende tjenester over til det nye miljøet.",
    bullets: [
      "Jeg designer landing zones, nettverk og identitet tilpasset tjenestene og kravene de må oppfylle.",
      "Jeg bygger plattformen i Terraform, med AKS, Front Door, vWAN, Key Vault, ACR og overvåking.",
      "Jeg planlegger og gjennomfører migreringer til Azure, én tjeneste om gangen, og hvert steg kan rulles tilbake.",
      "Jeg setter opp overvåking og varsling med baselinen for Azure Monitor som utgangspunkt.",
      "Jeg dokumenterer arkitekturvalgene, slik at begrunnelsen lever videre etter at oppdraget er over.",
    ],
  },
  {
    slug: "platform-engineering",
    title: "Platform engineering",
    seoTitle: "Kubernetes-konsulent, Oslo",
    accent: "material",
    proof: {
      label: "GitOps-plattform på Talos · Argo CD app-of-apps på et cluster med seks noder",
      workSlug: "k8s-homelab",
    },
    blurb:
      "Kubernetes-plattformer, GitOps med Argo CD og CI/CD, slik at teamene kan rulle ut trygt uten å tenke på det som ligger under. Hver endring går gjennom en pull request og kan rulles tilbake.",
    summary:
      "Som Kubernetes-konsulent i Oslo bygger jeg plattformlaget som applikasjonsteamene ruller ut på, med clustere, GitOps og pipelinene rundt dem. Målet er en plattform som er stabil, har god overvåking og kan rulles tilbake, der en endring går gjennom en pull request som resten av koden.",
    bullets: [
      "Jeg designer og drifter Kubernetes-clustere, med nettverk, lagring, ingress og autoskalering.",
      "Jeg setter opp GitOps med Argo CD, slik at hver endring blir gjennomgått, versjonert og kan rulles tilbake.",
      "Jeg bygger CI/CD-pipelines som flytter en versjon fra miljø til miljø og kan rulle tilbake når noe feiler.",
      "Jeg håndterer hemmeligheter, sertifikater og policy som en del av plattformen, ikke som tillegg.",
      "Jeg herder clusterne etter CIS og Pod Security Standards.",
    ],
  },
  {
    slug: "technical-troubleshooting",
    title: "Feilsøking i produksjon",
    seoTitle: "Feilsøking i produksjon, Oslo",
    accent: "brand2",
    proof: {
      label: "Thread-pool starvation i .NET funnet og rettet · stabil produksjon etter omskriving til async",
      workSlug: "dotnet-thread-pool-rca",
    },
    blurb:
      "Rotårsaksanalyse når noe feiler og ingen vet hvorfor, på tvers av infrastruktur, plattform og applikasjon.",
    summary:
      "Når noe feiler og ingen kan forklare hvorfor, graver jeg til årsaken er funnet og bevist. Så sørger jeg for at feilen ikke kommer tilbake. Jeg jobber på tvers av hele stacken, fordi problemet sjelden ligger der det først viser seg.",
    bullets: [
      "Jeg gjenskaper feil som kommer og går, og snevrer dem inn med logger, metrikker og traces.",
      "Jeg følger feilen på tvers av nettverk, Kubernetes, operativsystem og applikasjonskode.",
      "Jeg får produksjonen raskt stabil igjen og retter deretter årsaken, ikke symptomet.",
      "Jeg skriver ned hva som skjedde og hvorfor, slik at teamet kjenner det igjen neste gang.",
      "Jeg legger til overvåkingen som ville ha fanget feilen tidligere.",
    ],
  },
];

export const services: typeof en.services = raw.map((s) => serviceSchema.parse(s));
