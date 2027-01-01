import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    machine: "Maskinen til eieren",
  },
  nodes: {
    owner: {
      label: "Eieren",
      role: "Legger inn og bekrefter alle fakta",
      why: "Et verktøy kan spørre, og det kan skrive ned svaret. Bare eieren avgjør hva som stemmer.",
    },
    assistant: {
      label: "AI-assistent",
      role: "Intervjuer eieren og skriver ned svarene",
      why: "Det den ikke vet, blir stående som et åpent spørsmål. Den kan lagre en ny kryptert versjon, men har aldri nøkkelen som åpner den.",
    },
    webapp: {
      label: "Lokal webapp",
      role: "Redigering, historikk og profilen på en gitt dato",
      why: "Kjører bare på maskinen. Hver lagring er en commit som viser hvem som gjorde endringen.",
    },
    profile: {
      label: "Profil",
      role: "Markdown-filer med egen Git-historikk",
      why: "Én fil for hver jobb og hvert oppdrag. Lett å lese for folk, verktøy og AI, og aldri sjekket inn i lesbar form.",
    },
    view: {
      label: "Offentlig visning",
      role: "Det andre kan se",
      why: "Private deler og skjulte kunder tas bort på ett sted, så hvert verktøy slipper å ha egne regler.",
    },
    guard: {
      label: "Kryptering og vakt",
      role: "Kryptering med age og Git-hooks",
      why: "Profilen og historikken blir én kryptert fil. Vakten stopper en commit som har noe lesbart i seg.",
    },
    cv: {
      label: "OpenVita",
      role: "CV-bygger",
      why: "Skriver en CV fra profilen. En påstand uten støtte i profilen blir svekket eller fjernet.",
    },
    github: {
      label: "Offentlig repo",
      role: "Inneholder bare den krypterte filen",
      why: "Den samme vakten kjører en gang til på GitHub, så en push som hoppet over de lokale sjekkene, blir likevel fanget opp.",
    },
  },
  edges: {
    "assistant>profile": "svar",
    "guard>github": "push",
  },
};

export default text;
