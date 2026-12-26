"use client";

import { Html } from "@react-three/drei";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { site } from "@/content/site";
import { interests as enInterests } from "@/content/interests";
import { interests as noInterests } from "@/content/no/interests";
import { services as enServices } from "@/content/services";
import { services as noServices } from "@/content/no/services";
import { localePath, type Dict } from "@/lib/i18n";
import type { InfoCard } from "./Hud";
import { Interactive } from "./interaction";
import { useRoomLang } from "./lang";
import { ACCENT } from "./Panels";
import { PAPER } from "@/components/materials/paper";
import type { CareerData } from "./shelf";

const text: Dict<{
  findMe: string;
  open: string;
  read: string;
  lookAt: string;
  socialLabel: (label: string) => string;
  socialHref: (label: string, href: string) => string;
  socialKicker: string;
  opensIn: (href: string) => string;
  openLabel: (label: string) => string;
  contactLabel: string;
  contactKicker: string;
  contactTitle: string;
  location: string;
  email: string;
  phone: string;
  site: string;
  contactBody: string;
  sendEmail: string;
  takeOne: string;
  servicesKicker: string;
  proof: string;
  seeAllServices: string;
  serviceStamp: string;
  gymLabel: string;
  gymDetail: string;
  outsideWork: string;
  fitness: string;
  albumLabel: string;
  albumDetail: (roles: number, education: number) => string;
  careerKicker: string;
  careerTitle: string;
  now: (role: string, company: string) => string;
  row: (what: string, where: string) => string;
  openSpan: string;
  careerStamp: string;
  toolboxLabel: string;
  toolboxDetail: string;
}> = {
  en: {
    findMe: "FIND ME",
    open: "open",
    read: "read",
    lookAt: "look at",
    socialLabel: (label) => label,
    socialHref: (_label, href) => href,
    socialKicker: "social",
    opensIn: (href) => `Opens ${href} in a new tab.`,
    openLabel: (label) => `open ${label}`,
    contactLabel: "my contact card",
    contactKicker: "contact",
    contactTitle: "Get in touch",
    location: site.location,
    email: "Email",
    phone: "Phone",
    site: "Site",
    contactBody: "Available for engagements through Nimtech.",
    sendEmail: "send an email",
    takeOne: "take one",
    servicesKicker: "services",
    proof: "Proof",
    seeAllServices: "see all services",
    serviceStamp: "SERVICE",
    gymLabel: "the gym bag",
    gymDetail: "five times a week",
    outsideWork: "outside work",
    fitness: "Fitness",
    albumLabel: "the album",
    albumDetail: (roles, education) => `${roles} roles · ${education} in education`,
    careerKicker: "career",
    careerTitle: "Where I have worked",
    now: (role, company) => `Now: ${role}, ${company}`,
    row: (what, where) => `${what} — ${where}`,
    openSpan: "now",
    careerStamp: "CAREER",
    toolboxLabel: "the toolbox",
    toolboxDetail: "how this place was built",
  },
  no: {
    findMe: "FINN MEG",
    open: "åpne",
    read: "lese",
    lookAt: "se på",
    socialLabel: (label) => (label === "Blog" ? "Blogg" : label),
    // The Blog link points at the English blog: the Norwegian room sends it to /no/blog/.
    socialHref: (label, href) => (label === "Blog" ? `${site.url}${localePath("no", "/blog/")}` : href),
    socialKicker: "sosiale medier",
    opensIn: (href) => `Åpner ${href} i en ny fane.`,
    openLabel: (label) => `åpne ${label}`,
    contactLabel: "visittkortet mitt",
    contactKicker: "kontakt",
    contactTitle: "Ta kontakt",
    location: "Oslo, Norge",
    email: "E-post",
    phone: "Telefon",
    site: "Nettside",
    contactBody: "Jeg tar oppdrag gjennom Nimtech.",
    sendEmail: "send en e-post",
    takeOne: "ta med en",
    servicesKicker: "tjenester",
    proof: "Levert",
    seeAllServices: "se alle tjenestene",
    serviceStamp: "TJENESTE",
    gymLabel: "treningsbagen",
    gymDetail: "fem ganger i uka",
    outsideWork: "utenom jobb",
    fitness: "Trening",
    albumLabel: "albumet",
    albumDetail: (roles, education) => `${roles} stillinger · ${education} utdanninger`,
    careerKicker: "karriere",
    careerTitle: "Der jeg har jobbet",
    now: (role, company) => `Nå ${role} hos ${company}`,
    row: (what, where) => `${what}, ${where}`,
    openSpan: "nå",
    careerStamp: "KARRIERE",
    toolboxLabel: "verktøykassa",
    toolboxDetail: "slik ble dette bygget",
  },
};

/**
 * The remaining portfolio sections as objects: socials, contact, services,
 * the two interests, and the career.
 *
 * Two rules for all of them. Anything meant to be looked at presents a face to
 * the room, big enough to put a crosshair on. And it is a thing somebody would
 * own: none of these hangs on a wall any more, because six portfolio panels
 * screwed to a flat is the failure `docs/apps/portfolio/brand/art-direction.md` names — a UI
 * pasted over a photograph — committed in three dimensions.
 */

/**
 * The social links, as a note held to the fridge door by magnets — which is
 * where a flat keeps the things it wants to hand. They were a row of framed
 * tiles screwed to the wall above the desk, which is not something anybody has.
 *
 * The marks are still Simple Icons (CC0) through a CSS mask in one `Html`
 * layer, because a logo built from geometry is unreadable from anywhere you
 * would stand. The note is what makes that layer legal: `occlude="blending"`
 * lays an occlusion plane behind the DOM, and behind transparent DOM that
 * plane is a dark rectangle floating on the door. Every other layer in the
 * room paints an opaque background for the same reason. Here the opaque thing
 * is a piece of paper, which is also the only reason three social links would
 * be on a fridge at all.
 *
 * Rendered as a child of the fridge door, so it swings with it. Placed in
 * world space instead it would hang in mid-air the moment somebody opened the
 * fridge. Origin is the centre of the door's outer face, local +z out of it.
 */
const SOCIAL_ICON: Record<string, { file: string; colour: string }> = {
  GitHub: { file: "github", colour: "#e6edf3" },
  LinkedIn: { file: "linkedin", colour: "#4aa3f0" },
  Blog: { file: "rss", colour: "#f0913a" },
};

const NOTE_W = 0.21;
const NOTE_H = 0.285;
const NOTE_PX = 560;
/** Where the note sits on the door, measured up from the door's centre. */
const NOTE_Y = 0;
/** The magnets holding it, in metres from the note centre. Two, off-square,
 *  because a note held by one magnet hangs askew and by four reads as framed. */
const MAGNET_AT: [number, number][] = [
  [-0.068, 0.117],
  [0.071, 0.121],
];
const MAGNET_D = 0.03;

export function FridgeMagnets({ onOpen }: { onOpen: (card: InfoCard) => void }) {
  const t = text[useRoomLang()];
  const socials = site.socials.map((s) => ({
    label: t.socialLabel(s.label),
    href: t.socialHref(s.label, s.href),
    icon: SOCIAL_ICON[s.label],
  }));
  const pxH = Math.round((NOTE_H / NOTE_W) * NOTE_PX);
  /** Authored pixels per metre, so the rows in the DOM and the picking planes
   *  in front of them are laid out from one number. */
  const ppm = NOTE_PX / NOTE_W;
  const rowH = NOTE_H * 0.19;
  /** Row i's centre, measured from the note centre. The heading takes the top
   *  third, so the rows hang off the bottom of the note rather than being
   *  spread down all of it. */
  const rowY = (i: number) => NOTE_H / 2 - NOTE_H * 0.4 - rowH * (i + 0.5);

  return (
    <group position={[0, NOTE_Y, 0]}>
      {/* the paper, with a curl of thickness so it has an edge and a shadow */}
      <mesh position={[0, 0, 0.0015]} castShadow receiveShadow>
        <boxGeometry args={[NOTE_W, NOTE_H, 0.003]} />
        <meshStandardMaterial color={PAPER.sheet} roughness={0.93} />
      </mesh>

      {MAGNET_AT.map(([mx, my]) => (
        <mesh
          key={`${mx}`}
          position={[mx, my, 0.006]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[MAGNET_D / 2, MAGNET_D / 2, 0.007, 20]} />
          <meshStandardMaterial color="#1b2027" roughness={0.5} metalness={0.25} />
        </mesh>
      ))}

      <Html
        transform
        occlude="blending"
        distanceFactor={(NOTE_W / NOTE_PX) * 400}
        position={[0, 0, 0.0035]}
        zIndexRange={[10, 0]}
        style={{
          width: `${NOTE_PX}px`,
          height: `${pxH}px`,
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        <div
          className="flex h-full w-full flex-col"
          /* Top padding clears the magnets: the heading sat under both of
             them at the note's own 34px margin. */
          style={{ background: PAPER.stock, color: PAPER.ink, padding: "92px 34px 40px" }}
        >
          <div
            className="font-mono"
            style={{ fontSize: "31px", letterSpacing: "0.16em", fontWeight: 600 }}
          >
            {t.findMe}
          </div>
          <div style={{ height: "3px", background: "#cfc6b4", margin: "16px 0 6px" }} />
          <div className="flex flex-1 flex-col justify-start">
            {socials.map((item) => {
              const icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center"
                  style={{ height: `${rowH * ppm}px`, gap: "16px" }}
                >
                  <div
                    style={{
                      width: "34px",
                      height: "34px",
                      flex: "0 0 34px",
                      backgroundColor: icon?.colour ?? PAPER.ink,
                      filter: "saturate(0.7) brightness(0.72)",
                      WebkitMaskImage: `url(/icons/social/${icon?.file}.svg)`,
                      maskImage: `url(/icons/social/${icon?.file}.svg)`,
                      WebkitMaskRepeat: "no-repeat",
                      maskRepeat: "no-repeat",
                      WebkitMaskPosition: "center",
                      maskPosition: "center",
                      WebkitMaskSize: "contain",
                      maskSize: "contain",
                    }}
                  />
                  <span style={{ fontSize: "30px", fontWeight: 600 }}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Html>

      {socials.map((item, i) => (
        <Interactive
          key={item.label}
          label={item.label}
          verb={t.open}
          detail={item.href.replace(/^https?:\/\//, "")}
          onActivate={() =>
            onOpen({
              kicker: t.socialKicker,
              title: item.label,
              subtitle: item.href.replace(/^https?:\/\//, ""),
              rows: [],
              body: t.opensIn(item.href),
              href: item.href,
              hrefLabel: t.openLabel(item.label),
            })
          }
        >
          {(hovered) => (
            <group position={[0, rowY(i), 0.005]}>
              <mesh visible={false}>
                <planeGeometry args={[NOTE_W - 0.02, rowH]} />
                <meshBasicMaterial />
              </mesh>
              {/* Hover rings the row rather than lighting it: the layer above
                  paints the paper opaquely, so a lit mesh under it would never
                  be seen. */}
              <mesh position={[0, 0, -0.003]} visible={hovered}>
                <planeGeometry args={[NOTE_W - 0.006, rowH + 0.008]} />
                <meshBasicMaterial color="#ffd9a6" />
              </mesh>
            </group>
          )}
        </Interactive>
      ))}
    </group>
  );
}

/**
 * A contact card standing in a holder on the desk — it must say "here is how
 * to reach me" at a glance, from across the desk. Text is real DOM through
 * `Html`: lettering built from geometry is unreadable at standing distance.
 */
export function ContactCard({
  position,
  rotation = [0, 0, 0],
  onOpen,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  onOpen: (card: InfoCard) => void;
}) {
  const W = 0.148;
  const H = 0.092;
  const PX_W = 592;
  const PX_H = 368;
  /* Leaned back like a card in a stand. Upright would present the best face to
     the room, but a card standing dead vertical on a desk reads as a screen. */
  const LEAN = -0.34;
  const t = text[useRoomLang()];

  return (
    <Interactive
      label={t.contactLabel}
      verb={t.read}
      detail={site.email}
      onActivate={() =>
        onOpen({
          kicker: t.contactKicker,
          title: t.contactTitle,
          subtitle: t.location,
          rows: [
            { k: t.email, v: site.email },
            { k: t.phone, v: site.phoneDisplay },
            { k: t.site, v: site.homepage },
          ],
          body: t.contactBody,
          href: `mailto:${site.email}`,
          hrefLabel: t.sendEmail,
        })
      }
    >
      {(hovered) => (
        <group position={position} rotation={rotation}>
          {/* brushed steel holder */}
          <RoundedBox
            position={[0, 0.006, 0.004]}
            args={[W + 0.03, 0.012, 0.038]}
            radius={0.003}
            smoothness={3}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#9aa0a6" roughness={0.34} metalness={0.85} />
          </RoundedBox>

          <group position={[0, 0.012 + (H / 2) * Math.cos(LEAN), 0]} rotation={[LEAN, 0, 0]}>
            {/* the card itself */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[W, H, 0.0022]} />
              <meshStandardMaterial
                color={hovered ? "#fffdf8" : "#f6f3ec"}
                roughness={0.86}
                emissive={hovered ? "#ffd9a6" : "#000000"}
                emissiveIntensity={hovered ? 0.34 : 0}
              />
            </mesh>
            <Html
              transform
              occlude="blending"
              distanceFactor={(W / PX_W) * 400}
              position={[0, 0, 0.0016]}
              zIndexRange={[10, 0]}
              style={{
                width: `${PX_W}px`,
                height: `${PX_H}px`,
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {/* The card stock is painted here, not left to the mesh behind.
                  A transparent layer over a thin card on a dark desk renders as
                  light text on black — the whiteboard taught this exact lesson
                  one wall away. */}
              <div
                className="flex h-full w-full flex-col justify-center"
                style={{
                  padding: "0 46px",
                  color: "#1e2732",
                  background: "linear-gradient(150deg, #fdfbf6 0%, #f2eee5 100%)",
                }}
              >
                <div style={{ fontSize: "46px", fontWeight: 600, lineHeight: 1.1 }}>
                  {site.firstName} {site.lastName}
                </div>
                <div
                  className="font-mono"
                  style={{
                    fontSize: "25px",
                    letterSpacing: "0.1em",
                    color: "#7c8894",
                    marginTop: "10px",
                  }}
                >
                  {site.role.toUpperCase()}
                </div>
                <div
                  style={{
                    height: "2px",
                    background: "#d6d0c4",
                    margin: "22px 0 20px",
                  }}
                />
                <div className="font-mono" style={{ fontSize: "27px", color: "#2b3642" }}>
                  {site.email}
                </div>
                <div
                  className="font-mono"
                  style={{ fontSize: "27px", color: "#6b7683", marginTop: "8px" }}
                >
                  {site.phoneDisplay}
                </div>
              </div>
            </Html>
          </group>
        </group>
      )}
    </Interactive>
  );
}

/**
 * The three services, as a leaflet rack by the door: an offer belongs where a
 * visitor is already leaving. The pockets are real geometry — a printed
 * pocket on a flat board reads as a flat board.
 */
const SERVICE_TONE: Record<string, string> = {
  brand: ACCENT.brand,
  material: ACCENT.copper,
  brand2: ACCENT.info,
};

/**
 * The services, as three leaflets stood on the shoe bench by the front door —
 * post that came through the letterbox and got propped up so it would not be
 * forgotten. They were in a steel pocket rack screwed to the living room wall,
 * which is a thing that exists in a doctor's waiting room and nowhere else.
 *
 * The paper itself is unchanged, and so is the reason it stands upright rather
 * than lying in a pile: a flat stack presents only its top sheet to a standing
 * eye line, which is the failure the certificates had before they were stood
 * up. Anything meant to be looked at presents a face to the room.
 *
 * Origin at the middle of the row, at the paper's own centre. The caller leans
 * the whole group back against the wall; the leaflets do not lean
 * individually, because rotated paper cannot share one flat `Html` layer and
 * three layers here was a fifth of the room's total.
 */
export function ServiceLeaflets({
  position,
  rotation = [0, 0, 0],
  onOpen,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  onOpen: (card: InfoCard) => void;
}) {
  const LEAF_W = 0.135;
  const LEAF_H = 0.205;
  const GAP = 0.01;
  /** Authoring width of one leaflet inside the shared layer. */
  const LEAF_PX = 300;
  const lang = useRoomLang();
  const t = text[lang];
  const services = lang === "no" ? noServices : enServices;

  const n = services.length;
  const totalW = n * LEAF_W + (n - 1) * GAP;
  const xOf = (i: number) => -totalW / 2 + LEAF_W / 2 + i * (LEAF_W + GAP);

  const pxW = Math.round((totalW / LEAF_W) * LEAF_PX);
  const pxH = Math.round((LEAF_H / LEAF_W) * LEAF_PX);
  const gapPx = (GAP / LEAF_W) * LEAF_PX;

  return (
    <group position={position} rotation={rotation}>
      {services.map((svc, i) => (
        <group key={svc.slug} position={[xOf(i), 0, 0]}>
          {/* the sheet itself, for thickness and the shadow it throws on the
              one behind it */}
          <mesh position={[0, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[LEAF_W, LEAF_H, 0.004]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.88} />
          </mesh>

          <Interactive
            label={svc.title}
            verb={t.takeOne}
            detail={svc.blurb}
            onActivate={() =>
              onOpen({
                kicker: t.servicesKicker,
                title: svc.title,
                subtitle: svc.blurb,
                rows: svc.proof ? [{ k: t.proof, v: svc.proof.label }] : [],
                body: svc.summary,
                /* The bullets deliberately do not come along. `tags` renders
                   10px chips for stack labels, and a full sentence in one
                   reads as a layout accident; the section on the site is one
                   click away and lays them out properly. */
                href: localePath(lang, "/#services"),
                hrefLabel: t.seeAllServices,
              })
            }
          >
            {(hovered) => (
              <group position={[0, 0, 0.003]}>
                <mesh visible={false}>
                  <planeGeometry args={[LEAF_W, LEAF_H]} />
                  <meshBasicMaterial />
                </mesh>
                {/* Hover shows as a ring peeking around the sheet rather than
                    a glow on it: the layer above paints the paper opaquely, so
                    lighting the mesh underneath would never be seen. */}
                <mesh position={[0, 0, -0.006]} visible={hovered}>
                  <planeGeometry args={[LEAF_W + 0.016, LEAF_H + 0.016]} />
                  <meshBasicMaterial color="#ffd9a6" />
                </mesh>
              </group>
            )}
          </Interactive>
        </group>
      ))}

      <Html
        transform
        occlude="blending"
        distanceFactor={(totalW / pxW) * 400}
        position={[0, 0, 0.0035]}
        zIndexRange={[10, 0]}
        style={{
          width: `${pxW}px`,
          height: `${pxH}px`,
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        <div className="flex h-full w-full" style={{ gap: `${gapPx}px` }}>
          {services.map((svc) => {
            const tone = SERVICE_TONE[svc.accent] ?? ACCENT.brand;
            return (
              <div
                key={svc.slug}
                className="flex flex-col"
                style={{
                  width: `${LEAF_PX}px`,
                  flex: `0 0 ${LEAF_PX}px`,
                  padding: "27px 21px",
                  /* Paper painted here, not left to the mesh: the entré has one
                     small lamp in it and an unlit plane behind a transparent
                     layer renders near-black. */
                  background: PAPER.stock,
                  color: PAPER.ink,
                }}
              >
                <div
                  className="font-mono"
                  style={{
                    fontSize: "15px",
                    letterSpacing: "0.18em",
                    color: tone,
                    filter: "brightness(0.72)",
                  }}
                >
                  {t.serviceStamp}
                </div>
                <div
                  style={{
                    height: "3px",
                    background: tone,
                    margin: "10px 0 14px",
                    width: "44px",
                  }}
                />
                <div style={{ fontSize: "27px", fontWeight: 600, lineHeight: 1.15 }}>
                  {svc.title}
                </div>
                <div
                  style={{
                    fontSize: "16px",
                    lineHeight: 1.35,
                    color: "#5d6875",
                    marginTop: "13px",
                  }}
                >
                  {svc.blurb}
                </div>
              </div>
            );
          })}
        </div>
      </Html>
    </group>
  );
}

/** Gym bag in the corner — the fitness half of the About section. */
export function GymBag({
  position,
  rotation = [0, 0, 0],
  onOpen,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  onOpen: (card: InfoCard) => void;
}) {
  const lang = useRoomLang();
  const t = text[lang];
  const fitness = (lang === "no" ? noInterests : enInterests).find((i) => i.icon === "fitness");
  return (
    <Interactive
      label={t.gymLabel}
      verb={t.lookAt}
      detail={t.gymDetail}
      onActivate={() =>
        onOpen({
          kicker: t.outsideWork,
          title: fitness?.title ?? t.fitness,
          rows: [],
          // The activities moved out of the body and into chips on the About
          // card, which this room has no equivalent of, so they are appended
          // back onto the sentence here rather than lost.
          body: [fitness?.body, fitness?.activities?.join(", ")]
            .filter(Boolean)
            .join(" "),
        })
      }
    >
      {(hovered) => (
        <group position={position} rotation={rotation}>
          {/* body */}
          <RoundedBox
            position={[0, 0.13, 0]}
            args={[0.44, 0.24, 0.24]}
            radius={0.09}
            smoothness={5}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              color={hovered ? "#3f4a55" : "#333c46"}
              roughness={0.88}
              emissive={hovered ? "#ffd9a6" : "#000000"}
              emissiveIntensity={hovered ? 0.22 : 0}
            />
          </RoundedBox>
          {/* handles */}
          {[-0.06, 0.06].map((x) => (
            <mesh key={x} position={[x, 0.27, 0]} rotation={[0, 0, 0]} castShadow>
              <torusGeometry args={[0.055, 0.008, 8, 20, Math.PI]} />
              <meshStandardMaterial color="#20262c" roughness={0.7} />
            </mesh>
          ))}
          {/* zip line */}
          <mesh position={[0, 0.243, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.36, 0.012]} />
            <meshStandardMaterial color="#8b949e" roughness={0.5} metalness={0.6} />
          </mesh>
        </group>
      )}
    </Interactive>
  );
}

/**
 * The career, as a photo album stood in the hall cabinet with the case studies.
 * It was a framed print of the whole timeline, hung on the wall over
 * the kitchen return — a chart of your own jobs is not a thing anybody frames.
 *
 * The cover carries the years and the current role and nothing else. The album
 * is 0.24 across against the print's 0.62, so the timeline itself would render
 * at a third of the type size it needed; it goes on the card, where every role
 * and every line of education already was.
 */
export function PhotoAlbum({
  position,
  rotation = [0, 0, 0],
  career,
  onOpen,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  career: CareerData;
  onOpen: (card: InfoCard) => void;
}) {
  const W = 0.24;
  const H = 0.3;
  const T = 0.042;
  const PX_W = 480;
  const PX_H = Math.round((H / W) * PX_W);

  const t = text[useRoomLang()];
  const now = career.roles[0];
  /* The span comes off the data rather than being written down. A period is
     "Aug 2021 — Aug 2023" or "Jan 2026 — Present", so the years in it are
     whatever four digits it holds — and a role with only one of them is the
     one still running, which is what "now" is for. Reading the end off the
     clock instead would date the album to this year even if the last job
     ended three years ago. */
  const years = career.roles.flatMap((r) => r.period.match(/\d{4}/g) ?? []);
  const open = career.roles.some((r) => (r.period.match(/\d{4}/g) ?? []).length < 2);
  const span = years.length
    ? `${years.reduce((a, b) => (a < b ? a : b))}–${
        open ? t.openSpan : years.reduce((a, b) => (a > b ? a : b))
      }`
    : "";

  return (
    <Interactive
      label={t.albumLabel}
      verb={t.open}
      detail={t.albumDetail(career.roles.length, career.education.length)}
      onActivate={() =>
        onOpen({
          kicker: t.careerKicker,
          title: t.careerTitle,
          subtitle: now ? t.now(now.role, now.company) : undefined,
          rows: [
            ...career.roles.map((r) => ({
              k: r.period,
              v: t.row(r.role, r.company),
            })),
            ...career.education.map((e) => ({
              k: e.period,
              v: t.row(e.title, e.institution),
            })),
          ],
        })
      }
    >
      {(hovered) => (
        <group position={position} rotation={rotation}>
          {/* The boards, in cloth. Rounded hard on the spine edge and barely at
              all on the fore edge, which is most of what tells a bound album
              from a box. */}
          <RoundedBox args={[W, H, T]} radius={0.006} smoothness={4} castShadow receiveShadow>
            <meshStandardMaterial
              color="#4a3b31"
              roughness={0.86}
              emissive={hovered ? "#ffd9a6" : "#000000"}
              emissiveIntensity={hovered ? 0.22 : 0}
            />
          </RoundedBox>
          {/* the block of pages, set in from the boards on three sides */}
          <mesh position={[0.004, 0, 0]} receiveShadow>
            <boxGeometry args={[W - 0.012, H - 0.01, T - 0.014]} />
            <meshStandardMaterial color="#ded6c4" roughness={0.94} />
          </mesh>
          {/* the spine band */}
          <mesh position={[-W / 2 + 0.018, 0, T / 2 + 0.001]}>
            <planeGeometry args={[0.006, H - 0.03]} />
            <meshStandardMaterial color="#8a6133" roughness={0.6} metalness={0.3} />
          </mesh>

          {/* The label on the cover: paper stuck to cloth, not printing on it,
              because a cover that carries type edge to edge reads as a book
              jacket and this is meant to be somebody's album. */}
          <mesh position={[0.012, 0.012, T / 2 + 0.0012]} receiveShadow>
            <planeGeometry args={[W - 0.075, H * 0.42]} />
            <meshStandardMaterial color={PAPER.sheet} roughness={0.92} />
          </mesh>
          <Html
            transform
            occlude="blending"
            distanceFactor={(W / PX_W) * 400}
            position={[0.012, 0.012, T / 2 + 0.0022]}
            zIndexRange={[10, 0]}
            style={{
              width: `${PX_W - 150}px`,
              height: `${Math.round(PX_H * 0.42)}px`,
              pointerEvents: "none",
              userSelect: "none",
            }}
          >
            <div
              className="flex h-full w-full flex-col justify-center"
              style={{ background: PAPER.stock, color: PAPER.ink, padding: "0 26px" }}
            >
              <div
                className="font-mono"
                style={{ fontSize: "34px", letterSpacing: "0.24em", fontWeight: 600 }}
              >
                {t.careerStamp}
              </div>
              <div
                className="font-mono"
                style={{ fontSize: "30px", color: "#8b8271", marginTop: "10px" }}
              >
                {span}
              </div>
              {now && (
                <div style={{ fontSize: "26px", lineHeight: 1.25, marginTop: "18px" }}>
                  {now.company}
                </div>
              )}
            </div>
          </Html>
        </group>
      )}
    </Interactive>
  );
}

/** What the toolbox opens: how the room itself was made. */
const BUILT_WITH: Dict<InfoCard> = {
  en: {
    kicker: "how this place was built",
    title: "Hand-built, in the browser",
    subtitle: "Next.js, React Three Fiber and a lot of three.js",
    rows: [
      { k: "Framework", v: "Next.js 16 and React 19, in TypeScript" },
      { k: "3D", v: "three.js through React Three Fiber" },
      { k: "Helpers", v: "drei for the screens and mirrors, postprocessing for the grade" },
      { k: "Models", v: "Mostly boxes and cylinders in code; Poly Haven and MakeHuman (CC0) for the rest" },
      { k: "The cat", v: "Maxwell by Zhuier on Sketchfab, licensed CC BY 4.0 and shrunk to fit" },
      { k: "Screens", v: "Real web pages on the glass, fed by the site's own /api/v1" },
      { k: "Hosting", v: "A Docker image on the homelab's Talos cluster, shipped by Kargo and ArgoCD" },
    ],
    body:
      "Almost everything here is drawn in code: furniture from boxes and cylinders, the rug and the blind from textures painted on a canvas. Only the floor and wall surfaces, the two prints over the television, the cat and your body are downloaded. The monitors and the television are ordinary web pages laid onto the glass, which is why the text stays sharp and the shell on the desk actually runs. It ships the same way as the rest of the site, onto the cluster sitting on the TV bench.",
    tags: ["Next.js", "React", "three.js", "React Three Fiber", "drei", "Tailwind", "TypeScript"],
    href: "https://github.com/mortennordbye/homelab/tree/main/portfolio/src/components/place",
    hrefLabel: "read the source",
  },
  no: {
    kicker: "slik ble dette bygget",
    title: "Håndlaget i nettleseren",
    subtitle: "Next.js, React Three Fiber og mye three.js",
    rows: [
      { k: "Rammeverk", v: "Next.js 16 og React 19, skrevet i TypeScript" },
      { k: "3D", v: "three.js gjennom React Three Fiber" },
      { k: "Hjelpemidler", v: "drei for skjermene og speilene, postprocessing for fargetonen" },
      { k: "Modeller", v: "Stort sett bokser og sylindere i kode. Poly Haven og MakeHuman (CC0) for resten" },
      { k: "Katten", v: "Maxwell av Zhuier på Sketchfab, lisens CC BY 4.0, krympet for å få plass" },
      { k: "Skjermer", v: "Ekte nettsider på glasset, med data fra nettsidens eget /api/v1" },
      { k: "Hosting", v: "Et Docker-image på Talos-clusteret i homelaben, rullet ut av Kargo og Argo CD" },
    ],
    body:
      "Nesten alt her er tegnet i kode. Møblene er bokser og sylindere, og teppet og rullegardinen har teksturer som er malt på et canvas. Bare gulvet, veggene, de to bildene over TV-en, katten og kroppen din lastes ned. Skjermene og TV-en er vanlige nettsider lagt på glasset. Derfor er teksten skarp, og terminalen på pulten kjører på ordentlig. Alt rulles ut på samme måte som resten av nettsiden, til clusteret som står på TV-benken.",
    tags: ["Next.js", "React", "three.js", "React Three Fiber", "drei", "Tailwind", "TypeScript"],
    href: "https://github.com/mortennordbye/homelab/tree/main/portfolio/src/components/place",
    hrefLabel: "les kildekoden",
  },
};

/**
 * A carpenter's tote on the dining table, a hammer and a screwdriver in it:
 * the room's colophon. Origin on the table top, long side along local x.
 */
export function Toolbox({
  position,
  rotation = [0, 0, 0],
  onOpen,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  onOpen: (card: InfoCard) => void;
}) {
  const L = 0.34;
  const W = 0.16;
  const H = 0.09;
  const T = 0.012;
  const wood = <meshStandardMaterial color="#8a6a45" roughness={0.7} metalness={0} />;
  const steel = <meshStandardMaterial color="#7d8186" roughness={0.35} metalness={0.85} />;
  const lang = useRoomLang();
  const t = text[lang];

  return (
    <Interactive label={t.toolboxLabel} verb={t.open} detail={t.toolboxDetail} onActivate={() => onOpen(BUILT_WITH[lang])}>
      <group position={position} rotation={rotation}>
        {/* the tray: a floor and four sides */}
        <mesh position={[0, T / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[L, T, W]} />
          {wood}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`l${s}`} position={[0, H / 2, s * (W / 2 - T / 2)]} castShadow>
            <boxGeometry args={[L, H, T]} />
            {wood}
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[s * (L / 2 - T / 2), H, 0]} castShadow>
            <boxGeometry args={[T, H * 2, W]} />
            {wood}
          </mesh>
        ))}
        {/* the handle bar between the tall ends */}
        <mesh position={[0, H * 1.75, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, L - T, 12]} />
          <meshStandardMaterial color="#6e5236" roughness={0.6} metalness={0} />
        </mesh>

        {/* the hammer, laid across the open top: a handle and a head */}
        <group position={[0.02, H + 0.012, 0.035]} rotation={[0, 0.35, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.012, 0.014, 0.3, 12]} />
            <meshStandardMaterial color="#a3794a" roughness={0.55} metalness={0} />
          </mesh>
          <mesh position={[0.15, 0, 0]} castShadow>
            <boxGeometry args={[0.03, 0.03, 0.11]} />
            {steel}
          </mesh>
        </group>
        {/* a screwdriver beside it, in the tray */}
        <group position={[-0.03, T + 0.012, -0.04]} rotation={[0, -0.2, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.05, 0, 0]}>
            <cylinderGeometry args={[0.013, 0.013, 0.09, 10]} />
            <meshStandardMaterial color="#b4472f" roughness={0.5} metalness={0} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0.04, 0, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.1, 8]} />
            {steel}
          </mesh>
        </group>
      </group>
    </Interactive>
  );
}
