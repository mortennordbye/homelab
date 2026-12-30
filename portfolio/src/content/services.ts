import type { Service } from "./schemas";

// Typed, not parsed: a schema here puts all of zod in the client bundle.
export const services: Service[] = [
  {
    slug: "azure-engineering-and-architecture",
    title: "Azure Engineering & Architecture",
    seoTitle: "Azure Architecture Consultant, Oslo",
    accent: "brand",
    proof: {
      label: "Architect on an Azure migration · ~30 microservices to AKS, 33M+ requests/day at peak",
      workSlug: "betting-platform-cloud-migration",
    },
    blurb:
      "Azure platforms designed and built in Terraform, from landing zone and networking to AKS and observability. I also move existing services to Azure, one at a time.",
    summary:
      "As an Azure consultant in Oslo, I design and build environments that hold up in production and stay understandable for the team that runs them. That covers the architecture decisions, the Terraform that implements them, and the migration of existing workloads onto the result.",
    bullets: [
      "Design landing zones, networking and identity sized to the workload and its compliance needs.",
      "Build the platform in Terraform, with AKS, Front Door, vWAN, Key Vault, ACR and monitoring.",
      "Plan and run migrations onto Azure, service by service, with rollback at each step.",
      "Set up observability and alerting against the Azure Monitor baseline.",
      "Record architecture decisions so the reasoning outlives the engagement.",
    ],
    engagements: {
      items: [
        {
          workSlug: "betting-platform-cloud-migration",
          text: "About 30 services moved from Windows to AKS, one at a time. I took over the architect role on the supplier side midway through the project.",
        },
        {
          workSlug: "workspace-azure-platform",
          text: "I designed and built the landing zone, container hosting, DNS and pipelines. The team that received the platform runs it themselves.",
        },
        {
          workSlug: "dotnet-thread-pool-rca",
          text: "An application on AKS failed under load spikes for three months. I reproduced the failure outside production, and the application has been stable since.",
        },
      ],
      certs: "I hold the Azure certifications Solutions Architect Expert, DevOps Engineer Expert and Administrator Associate.",
    },
  },
  {
    slug: "platform-engineering",
    title: "Platform Engineering",
    seoTitle: "Kubernetes Platform Consultant, Oslo",
    accent: "material",
    proof: {
      label: "Built a GitOps platform on Talos · ArgoCD app-of-apps on a 6-node cluster",
      workSlug: "k8s-homelab",
    },
    blurb:
      "Kubernetes platforms, GitOps and CI/CD that let teams ship safely without thinking about the plumbing. Every change goes through a pull request and can be rolled back.",
    summary:
      "As a Kubernetes consultant in Oslo, I build the platform layer that application teams deploy onto, with clusters, GitOps delivery and the pipelines around them. The goal is a platform that is stable, observable and reversible, where a change goes through a pull request like the rest of the code.",
    bullets: [
      "Design and run Kubernetes clusters, covering networking, storage, ingress and autoscaling.",
      "Set up GitOps with ArgoCD so every change is reviewed, versioned and reversible.",
      "Build CI/CD pipelines with promotion between environments and working rollbacks.",
      "Manage secrets, certificates and policy as part of the platform, not as extras.",
      "Harden clusters against CIS and Pod Security baselines.",
    ],
    engagements: {
      items: [
        {
          workSlug: "sovereign-cloud-migration",
          text: "I was responsible for five Kubernetes clusters at a major public transport operator. We moved two of them from Amazon EKS to an on-premises data centre with no interruption.",
        },
        {
          workSlug: "betting-platform-cloud-migration",
          text: "About 30 services moved from Windows to AKS, one at a time. The platform handles more than 33 million requests per day at peak.",
        },
        {
          workSlug: "postgres-tls-healthcare",
          text: "Two healthcare customers had their clusters upgraded step by step through test, stage and prod. The connection to Norsk Helsenett stayed up throughout.",
        },
      ],
      certs: "I hold the Kubernetes certifications CKA, CKS, KCNA and KCSA.",
    },
  },
  {
    slug: "technical-troubleshooting",
    title: "Technical Troubleshooting",
    seoTitle: "Production Troubleshooting, Oslo",
    accent: "brand2",
    proof: {
      label: ".NET thread-pool starvation found and fixed · production stabilised after an async refactor",
      workSlug: "dotnet-thread-pool-rca",
    },
    blurb:
      "Root-cause analysis when production misbehaves and nobody can say why, across infrastructure, platform and application.",
    summary:
      "When something breaks in a way nobody can explain, I dig until the cause is found and proven, then make sure it stays fixed. I work across the whole stack, because the problem rarely sits where it first shows up.",
    bullets: [
      "Reproduce intermittent failures and narrow them down with logs, metrics and traces.",
      "Trace issues across network, Kubernetes, operating system and application code.",
      "Get production back to a steady state quickly, then fix the cause, not the symptom.",
      "Write up what happened and why, so the team can spot it next time.",
      "Add the monitoring that would have caught it earlier.",
    ],
  },
];
