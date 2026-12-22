// Site-wide Norwegian text. Job titles stay in English, as Norwegian IT writes them.
export const siteNo = {
  // Search results cut a title near 600 px: keep the name first.
  titleRole: "Azure- og Kubernetes-konsulent i Oslo",
  description:
    "Senior Platform Engineer og Azure- og Kubernetes-konsulent i Oslo. Landing zones, AKS med GitOps og plattformarbeidet som holder produksjonsmiljøer i gang.",
  hero: {
    rotating: ["Platform Engineer", "Cloud Engineer"],
    sub: "Jeg bygger og drifter Azure-plattformer for kunder. Det omfatter nettverk, AKS med GitOps, overvåking og resten av det som skal til for at et cluster kjører stabilt. Jeg tar gjerne nye oppdrag.",
  },
  headerCta: { label: "Kontakt", href: "/#contact" },
  nav: [
    { label: "Om meg", href: "/#about" },
    { label: "CV", href: "/#resume" },
    { label: "Prosjekter", href: "/#portfolio" },
    { label: "Infrastruktur", href: "/#infrastructure" },
    { label: "Blogg", href: "/blog/" },
    { label: "Hjemme hos meg", href: "/place" },
    { label: "Kontakt", href: "/#contact" },
  ],
} satisfies {
  titleRole: string;
  description: string;
  hero: { rotating: string[]; sub: string };
  headerCta: { label: string; href: string };
  nav: readonly { href: string; label: string }[];
};
