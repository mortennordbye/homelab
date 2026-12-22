// The explorable room.
//
// This is an alternative way into the portfolio, never the only one. Every
// section it exposes stays reachable through the normal navigation, so the
// room never has to carry accessibility or SEO on its own.
//
// A Server Component so the shelf contents can be read from the same sources
// the rest of the site uses: the case studies in src/content/work and the
// certifications in src/content/resume. Adding either puts it in the room.

import type { Metadata } from "next";
import { pageMeta } from "@/content/pages";
import { openGraph } from "@/lib/open-graph";
import { getAllWork } from "@/lib/work";
import * as enResume from "@/content/resume";
import * as noResume from "@/content/no/resume";
import { site } from "@/content/site";
import { projectRepos as enRepos } from "@/content/repos";
import { projectRepos as noRepos } from "@/content/no/repos";
import type { CareerData, ShelfData } from "@/components/place/shelf";
import { sourceExcerpt } from "@/lib/source-excerpt";
import PlaceClient from "./PlaceClient";
import { localePath, type Dict, type Lang } from "@/lib/i18n";
import { pageLang, type LangParams } from "@/lib/page-lang";

const path = (lang: Lang) => (lang === "no" ? "/no/place/" : "/place/");

const text: Dict<{
  title: string;
  description: string;
  ogDescription: string;
  heading: string;
  intro: string;
  shelfHeading: string;
  certsHeading: string;
  projectsHeading: string;
  shownAs: (object: string) => string;
  sep: string;
  careerHeading: string;
  back: string;
}> = {
  en: {
    ...pageMeta.place,
    ogDescription:
      "My place in 3D, built from this site's own content: case studies on the shelf, certifications, and real source on the desk monitor.",
    heading: "My place",
    intro:
      "An explorable 3D version of this portfolio. Everything below is reachable through the normal navigation as well.",
    shelfHeading: "Case studies on the shelf",
    certsHeading: "Certifications",
    projectsHeading: "Projects on the wall shelf",
    shownAs: (object) => `Shown as ${object}.`,
    sep: " — ",
    careerHeading: "Career",
    back: "Back to the main portfolio",
  },
  no: {
    title: "Hjemme hos meg",
    description:
      "Gå rundt hjemme hos meg i 3D. Alt er bygget av innholdet på denne siden. Prosjektene står i hylla, og sertifikatene og karrieren henger på veggen. Skjermen på pulten viser ekte kildekode.",
    ogDescription:
      "Gå rundt hjemme hos meg i 3D. Alt er bygget av innholdet på denne siden. Prosjektene står i hylla, og skjermen på pulten viser ekte kildekode.",
    heading: "Hjemme hos meg",
    intro:
      "En 3D-versjon av porteføljen som du kan utforske. Alt under finner du også gjennom den vanlige menyen.",
    shelfHeading: "Prosjekter i hylla",
    certsHeading: "Sertifikater",
    projectsHeading: "Prosjekter i vegghylla",
    shownAs: (object) => `Vises som ${object}.`,
    sep: ", ",
    careerHeading: "Karriere",
    back: "Tilbake til porteføljen",
  },
};

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await pageLang(params);
  const t = text[lang];
  return {
    title: t.title,
    description: t.description,
    alternates: {
      canonical: path(lang),
      languages: { en: "/place/", nb: "/no/place/", "x-default": "/place/" },
      // The Markdown copy is English.
      ...(lang === "en" ? { types: { "text/markdown": "/place.md" } } : {}),
    },
    openGraph: openGraph(lang, {
      url: path(lang),
      title: t.title,
      description: t.ogDescription,
    }),
  };
}

export default async function PlacePage({ params }: LangParams) {
  const lang = await pageLang(params);
  const t = text[lang];
  const { certs, education, experience } = lang === "no" ? noResume : enResume;
  const projectRepos = lang === "no" ? noRepos : enRepos;
  const shelf: ShelfData = {
    books: getAllWork(lang).map((w) => ({
      slug: w.slug,
      title: w.title,
      client: w.client,
      period: w.period,
      summary: w.summary,
      stack: w.stack,
      kind: w.kind,
    })),
    certs: certs.map((c) => ({
      title: c.title,
      issuer: c.issuer,
      date: c.date,
      url: c.url,
    })),
  };

  const career: CareerData = {
    roles: experience.map((e) => ({
      role: e.role,
      company: e.company,
      period: e.period,
    })),
    education: education.map((e) => ({
      title: e.title,
      institution: e.institution,
      period: e.period,
    })),
  };

  // Real code off disk for the desk monitor. Server-side because it is a
  // filesystem read, and it is the same reason this page is not a client one.
  return (
    <>
      {/* The canvas bails out to client-side rendering, so without this the
          server response is 8 words and the room is invisible to screen
          readers and to every crawler that does not run JavaScript. Same
          content the room holds, in the order it holds it — a text
          alternative, not a second page. sr-only: no pixels change. */}
      <section className="sr-only">
        <h1>{t.heading}</h1>
        <p>{t.intro}</p>

        <h2>{t.shelfHeading}</h2>
        <ul>
          {shelf.books.map((b) => (
            <li key={b.slug}>
              <a href={localePath(lang, `/work/${b.slug}/`)}>{b.title}</a>
              {`${t.sep}${b.client}, ${b.period}. ${b.summary}`}
            </li>
          ))}
        </ul>

        <h2>{t.certsHeading}</h2>
        <ul>
          {shelf.certs.map((c) => (
            <li key={c.title}>
              {lang === "en" ? (
                `${c.title}${t.sep}${c.issuer}, ${c.date}`
              ) : (
                <>
                  <span lang="en">{c.title}</span>
                  {`${t.sep}${c.issuer}, ${c.date}`}
                </>
              )}
            </li>
          ))}
        </ul>

        <h2>{t.projectsHeading}</h2>
        <ul>
          {projectRepos.map((p) => (
            <li key={p.name}>
              <a href={`https://github.com/${site.github}/${p.name}`}>{p.name}</a>
              {`${t.sep}${p.about} ${t.shownAs(p.object)}`}
            </li>
          ))}
        </ul>

        <h2>{t.careerHeading}</h2>
        <ul>
          {career.roles.map((r) => (
            <li key={`${r.role}-${r.company}-${r.period}`}>{`${r.role}${t.sep}${r.company}, ${r.period}`}</li>
          ))}
          {career.education.map((e) => (
            <li key={e.title}>{`${e.title}${t.sep}${e.institution}, ${e.period}`}</li>
          ))}
        </ul>

        <p>
          <a href={`${site.url}${localePath(lang, "/")}`}>{t.back}</a>
        </p>
      </section>

      <PlaceClient lang={lang} shelf={shelf} career={career} source={sourceExcerpt()} />
    </>
  );
}
