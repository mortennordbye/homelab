import { PortraitCard } from "@/components/PortraitCard";
import { Reveal } from "@/components/primitives/Reveal";
import { Section } from "@/components/primitives/Section";
import { CareerPath } from "@/components/sections/CareerPath";
import { site } from "@/content/site";
import { skills as enSkills } from "@/content/skills";
import { interests as enInterests } from "@/content/interests";
import { about as noAbout } from "@/content/no/about";
import { skills as noSkills } from "@/content/no/skills";
import { interests as noInterests } from "@/content/no/interests";
import type { Skill } from "@/content/schemas";
import type { Dict, Lang } from "@/lib/i18n";

const content = {
  en: { about: site.about, skills: enSkills, interests: enInterests },
  no: { about: noAbout, skills: noSkills, interests: noInterests },
};

const text: Dict<{
  heading: string;
  stack: string;
  career: string;
  route: string;
  offClock: string;
  outside: string;
  groups: Record<Skill["group"], string>;
}> = {
  en: {
    heading: "About me.",
    stack: "the stack",
    career: "career",
    route: "The route here.",
    offClock: "off the clock",
    outside: "Outside work.",
    groups: {
      platform: "Platform & infrastructure",
      delivery: "Delivery & automation",
      ops: "Operations",
      soft: "Leadership",
    },
  },
  no: {
    heading: "Om meg.",
    stack: "verktøyene",
    career: "karriere",
    route: "Veien hit.",
    offClock: "fritid",
    outside: "Utenom jobb.",
    groups: {
      platform: "Plattform og infrastruktur",
      delivery: "Utrulling og automatisering",
      ops: "Drift",
      soft: "Faglig ledelse",
    },
  },
};

const skillGroups: Skill["group"][] = ["platform", "delivery", "ops", "soft"];

export function AboutSection({ lang = "en" }: { lang?: Lang }) {
  const t = text[lang];
  const { about, skills, interests } = content[lang];
  return (
    <Section
      id="about"
      heading={t.heading}
      className="section-rule"
    >
      <div className="grid gap-8 md:grid-cols-[300px_1fr] md:items-start md:gap-12">
        <PortraitCard />
        <div className="flex flex-col gap-6">
          {about.map((p) => (
            <p key={p} className="text-fg-2 leading-relaxed">
              {p}
            </p>
          ))}
        </div>
      </div>

      <div className="mt-20">
        <p><span className="section-label">{t.stack}</span></p>
        <div className="mt-8 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-4">
          {skillGroups.map((g, gi) => {
            const items = skills.filter((s) => s.group === g);
            if (!items.length) return null;
            return (
              <Reveal key={g} delay={gi * 0.05}>
                <h3 className="border-l-2 border-brass pl-3 eyebrow !text-fg-2">
                  {t.groups[g]}
                </h3>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {items.map((s) => (
                    <li
                      key={s.label}
                      className="group inline-flex items-center gap-2 rounded-[2px] border border-brass/55 px-4 py-1.5 text-sm text-fg transition-colors hover:border-copper"
                    >
                      <span className="h-1 w-1 rounded-full bg-brass transition-colors group-hover:bg-copper" />
                      {s.label}
                    </li>
                  ))}
                </ul>
              </Reveal>
            );
          })}
        </div>
      </div>

      <div className="mt-24">
        <p><span className="section-label">{t.career}</span></p>
        <h3 className="mt-3 text-h2 text-fg">{t.route}</h3>
        <div className="mt-10">
          <CareerPath lang={lang} />
        </div>
      </div>

      <div className="mt-24">
        <p><span className="section-label">{t.offClock}</span></p>
        <h3 className="mt-3 text-h2 text-fg">{t.outside}</h3>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {interests.map((it, i) => (
            <Reveal key={it.title} delay={i * 0.08}>
              <div className="lit flex h-full flex-col p-8">
                <span aria-hidden className="lit-rule mb-6 block" />
                <h4 className="text-h3 text-fg">{it.title}</h4>
                <p className="mt-3 text-sm text-fg-2 leading-relaxed">{it.body}</p>
                {it.activities && (
                  // The same brass chip the stack uses further up, rather than a
                  // new device: the four are a list of things, and the page has
                  // already taught what a list of things looks like.
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {it.activities.map((a) => (
                      <li
                        key={a}
                        className="group inline-flex items-center gap-2 rounded-[2px] border border-brass/55 px-4 py-1.5 text-sm text-fg transition-colors hover:border-copper"
                      >
                        <span className="h-1 w-1 rounded-full bg-brass transition-colors group-hover:bg-copper" />
                        {a}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}
