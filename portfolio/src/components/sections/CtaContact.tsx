import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/primitives/Button";
import { ContactCard } from "@/components/sections/ContactCard";
import { site } from "@/content/site";
import { mcp } from "@/content/api";
import type { Dict, Lang } from "@/lib/i18n";

const text: Dict<{
  eyebrow: string;
  heading: string;
  body: string;
  channel: string;
  write: string;
  askAi: string;
  answers: string;
  clients: string;
}> = {
  en: {
    eyebrow: "Available · Oslo & remote",
    heading: "Contact.",
    body: "Reach out about cloud engineering, platform work or consulting engagements. I read everything that lands in the inbox and reply within a couple of working days.",
    channel: "Engagements run through Nimtech.",
    write: "Write to me",
    askAi: "or ask your AI first",
    answers: "It answers from this site.",
    clients: "Other clients and tools",
  },
  no: {
    eyebrow: "Ledig for oppdrag · Oslo og remote",
    heading: "Kontakt.",
    body: "Send meg en melding om Azure, Kubernetes, plattformarbeid eller et mulig oppdrag. Jeg leser alt som kommer inn, og svarer innen et par arbeidsdager.",
    channel: "Oppdrag går gjennom Nimtech.",
    write: "Skriv til meg",
    askAi: "eller spør AI-en din først",
    answers: "Den svarer ut fra denne nettsiden.",
    clients: "Andre klienter og verktøy",
  },
};

export function CtaContact({ lang }: { lang: Lang }) {
  const t = text[lang];
  return (
    <section
      id="contact"
      className="scroll-mt-24 section-rule"
      style={{ paddingTop: "var(--space-section-y)", paddingBottom: "var(--space-section-y)" }}
    >
      <div className="mx-auto grid max-w-[var(--container-wide)] items-center gap-12 px-6 md:grid-cols-12 md:gap-8 md:px-8">
        {/* min-w-0: the command in the <pre> below would otherwise widen the
            grid track past a phone screen. */}
        <div className="min-w-0 md:col-span-6">
          <p className="eyebrow flex items-center gap-2">
            <span className="lamp-breathe inline-block h-1.5 w-1.5 rounded-full bg-accent" />
            {t.eyebrow}
          </p>
          <h2 className="mt-6 text-display-lg text-fg leading-[1]">{t.heading}</h2>
          <p className="mt-6 max-w-xl text-fg-2">{t.body}</p>
          <p className="mt-3 max-w-xl text-sm text-fg-3">{t.channel}</p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Button
              href={`mailto:${site.email}`}
              variant="primary"
              size="lg"
              iconRight={<ArrowRight size={16} aria-hidden />}
            >
              {t.write}
            </Button>
            <Button href={`https://www.linkedin.com/in/${site.linkedin}`} variant="link">
              LinkedIn
            </Button>
          </div>
          <div className="mt-10 max-w-xl border-t border-line pt-6">
            <p className="eyebrow">{t.askAi}</p>
            <pre className="mt-3 overflow-x-auto rounded-[2px] border border-line bg-bg-2/60 p-4 font-mono text-xs leading-relaxed text-fg-2">
              <code>{mcp.claudeCommand}</code>
            </pre>
            <p className="mt-3 text-sm text-fg-2">
              {t.answers}{" "}
              <Link
                href="/api/#mcp"
                className="focus-ring text-fg underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
              >
                {t.clients}
              </Link>
            </p>
          </div>
        </div>

        {/* The card is the second way to take the contact details, and the
            only one that leaves you with a file. It is not the only one:
            everything on it is also in the mailto above and in the page's
            structured data, so a browser that refuses the download or a
            reader who never discovers the gesture loses nothing. */}
        {/* A div, not an aside: a complementary landmark inside <main> fails
            the landmark audit. */}
        <div className="md:col-span-6 md:justify-self-end">
          <ContactCard lang={lang} />
        </div>
      </div>
    </section>
  );
}
