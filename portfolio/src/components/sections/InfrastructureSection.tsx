import { Section } from "@/components/primitives/Section";
import { InfraBench } from "@/components/infrastructure/InfraBench";
import { RepoStamp } from "@/components/RepoStamp";
import type { Dict, Lang } from "@/lib/i18n";

const text: Dict<{ heading: string; description: string }> = {
  en: {
    heading: "This site is the case study.",
    description:
      "No Vercel, no Netlify. The page you are reading was built by CI, pushed to a registry, and reconciled by ArgoCD onto a self-hosted Talos Kubernetes cluster in Oslo. This is the cabinet it runs in, and the set is reading the cluster.",
  },
  no: {
    heading: "Denne nettsiden er også et prosjekt.",
    description:
      "Ingen Vercel, ingen Netlify. Siden du leser nå, er bygget i CI, lagt i et registry og rullet ut av Argo CD til et eget Kubernetes-cluster med Talos, her i Oslo. Dette er skapet den kjører i, og TV-en viser status fra clusteret.",
  },
};

export function InfrastructureSection({ lang = "en" }: { lang?: Lang }) {
  return (
    <Section
      id="infrastructure"
      heading={text[lang].heading}
      description={text[lang].description}
      className="section-rule"
      bleed={
        <>
          <InfraBench lang={lang} />
          <div className="mt-10 px-6">
            <div className="mx-auto max-w-[var(--container-wide)]">
              <RepoStamp lang={lang} />
            </div>
          </div>
        </>
      }
    />
  );
}
