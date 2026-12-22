export const site = {
  name: "Morten Nordbye",
  firstName: "Morten Victor",
  lastName: "Nordbye",
  role: "Senior Platform Engineer",
  location: "Oslo, Norway",
  // CV-only: postal area shown on the printed CV. Never rendered on the website.
  cvAddress: "0882 Oslo",
  email: "morten@nordbye.it",
  phone: "+4797902931",
  phoneDisplay: "+47 97 90 29 31",
  phoneLatex: "(+47) 979 02 931",
  url: "https://nordbye.it",
  homepage: "nordbye.it",
  github: "mortennordbye",
  linkedin: "morten-victor-nordbye",
  // The role in the front-page title. With the name and the separator it must
  // stay within 60 characters, where search results cut a title.
  titleRole: "Azure & Kubernetes Platform Engineer",
  description:
    "Senior Platform Engineer and Azure and Kubernetes consultant in Oslo, Norway. Landing zones, AKS with GitOps, and the platform work that keeps production running.",
  keywords: [
    "Platform Engineer",
    "Cloud Engineer",
    "Cloud Architect",
    "Azure",
    "Kubernetes",
    "AKS",
    "Terraform",
    "GitOps",
    "ArgoCD",
    "Platform Engineering",
    "Infrastructure as Code",
    "Observability",
    "OpenTelemetry",
    "Oslo",
  ],
  hero: {
    rotating: ["Platform Engineer", "Cloud Engineer"],
    headline: "I am a Platform Engineer.",
    sub: "I work as an Azure and Kubernetes consultant in Oslo, through Nimtech. I build and run platforms for customers in sectors such as healthcare, aviation and transport. That covers networking, AKS with GitOps, observability and the rest of what keeps a cluster running well. I am open to new engagements.",
  },
  about: [
    "Skilled ICT Service Operator by trade. Started on the front line in an Operations Centre, monitoring alarms and running incidents across customer environments, then moved into platform and cloud engineering as the workloads followed. Scripting led to automation, automation led to infrastructure as code, and the work shifted from reacting to alerts to building the platforms that produce them.",
    "My work has been Azure platforms for customers across a range of regulated sectors at Basefarm and Orange Business, and now as a Senior Platform Engineer at Nimtech. On the side I run a homelab cluster that doubles as my proving ground for anything I want to try before it touches production.",
  ],
  socials: [
    { label: "GitHub", href: "https://github.com/mortennordbye" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/morten-victor-nordbye" },
    { label: "Blog", href: "https://nordbye.it/blog/" },
  ],
  // Structured data (sameAs) only. `socials` is rendered in the footer, the
  // room and the posts, so a profile added there shows up on every page.
  profiles: [
    "https://www.credly.com/users/morten-victor-nordbye",
    "https://dev.to/mortennordbye",
    "https://hashnode.com/@mortennordbye",
  ],
  // The header promotes one entry to a button rather than a link. It stays in
  // `nav` so the command palette still offers it, and the header filters it out
  // of the inline list so it is not offered twice.
  headerCta: { label: "Contact", href: "/#contact" },
  nav: [
    { label: "About", href: "/#about" },
    { label: "Resume", href: "/#resume" },
    { label: "Work", href: "/#portfolio" },
    { label: "Infrastructure", href: "/#infrastructure" },
    { label: "Blog", href: "/blog/" },
    { label: "My place", href: "/place/" },
    { label: "Contact", href: "/#contact" },
  ] as readonly { href: string; label: string }[],
} as const;

export type Site = typeof site;
