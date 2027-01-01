import Link from "next/link";
import { Section } from "@/components/primitives/Section";
import { ResumeBody } from "@/components/sections/ResumeBody";
import { ResumeObject } from "@/components/resume/ResumeObject";
import { certs, education, experience } from "@/content/resume";
import { skills } from "@/content/skills";
import { getAllWork } from "@/lib/work";
import { localePath, type Dict, type Lang } from "@/lib/i18n";

const heading: Dict<string> = { en: "Resume.", no: "CV." };

const source: Dict<{ before: string; link: string; after: string }> = {
  en: { before: "The jobs and dates here are checked against my ", link: "OpenSelf profile", after: ", a career record that I own." },
  no: { before: "Jobbene og datoene her er sjekket mot ", link: "OpenSelf-profilen min", after: ", en karriereprofil jeg eier selv." },
};

/**
 * The resume, in the two states docs/apps/portfolio/brand/decisions.md §4 separates: the
 * object you take a copy from, and the sheet you read.
 *
 * The counts are measured here rather than in the client component, because
 * the work index is read off the filesystem and the sheet in the render is
 * only honest if its page length comes from the same content the LaTeX build
 * sets.
 */
export function ResumeSection({ lang = "en" }: { lang?: Lang }) {
  const work = getAllWork();
  return (
    <Section id="resume" heading={heading[lang]} className="section-rule bg-bg-2/40">
      <ResumeObject
        lang={lang}
        counts={{
          skills: skills.length,
          experience: experience.length,
          clientProjects: work.filter((w) => w.kind !== "homelab").length,
          homelab: work.filter((w) => w.kind === "homelab").length,
          education: education.length,
          certifications: certs.length,
        }}
      />
      <div className="mt-20">
        <ResumeBody lang={lang} />
        <p className="mt-8 text-sm text-fg-2">
          {source[lang].before}
          <Link href={localePath(lang, "/work/openself/")} className="underline underline-offset-4 hover:text-fg">
            {source[lang].link}
          </Link>
          {source[lang].after}
        </p>
      </div>
    </Section>
  );
}
