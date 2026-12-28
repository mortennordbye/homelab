# Portfolio redesign: decisions

The agreed record for the portfolio rebuild. Read this before proposing anything
about how `nordbye.it` looks, moves, or presents content. It exists so that a
decision settled once does not get re-argued from scratch by the next person or
the next agent.

Three companion documents:

`art-direction.md` is the long-form rule book: the register, the materials, the
camera route, the failure modes.
`assets.md` is the shopping list: real Poly Haven slugs, verified licences,
measured byte costs.
`portfolio/branding/README.md` is the LinkedIn banner rule book, unrelated to the
rebuild except that it shares the palette.

The spec that ships is `portfolio/src/content/brand.ts`, rendered at `/brand`. Where this
file and that file disagree, the code is what the site does and this file is what
we meant.

Status as of 2026-08-28: theme and typography locked and committed. Two section
objects are built and shipped in the real site, the portfolio shelf (§8) and the
resume (§13). §12 covers the flat sections, and the pass is now shipped for
every section of the front page: the hero, About, Services, the resume, the case
study pages, contact and the blog. The one card grid left anywhere is
`FeaturedWork`'s no-WebGL fallback list, tracked in `docs/backlog/README.md`.

---

## 1. The theme

**Locked.** The site is not a portfolio, it is a study, and the visitor is being
received in it. A portfolio argues for someone; a room does not argue.

The register is a merge and both halves are load-bearing: **English discipline,
Norwegian material.** English gives the order — joinery, fitted bookcases, a
proper desk, everything planed and squared. Norwegian gives the material and the
light — dark oak rather than mahogany, the forest outside the window, one warm
lamp against an afternoon that went dark at three.

Drop the English half and it becomes a cabin. Drop the Norwegian half and it
becomes a gentlemen's club. Both were explicitly rejected.

The wealth is in what was kept, not what was bought. Rooted rather than rich,
which is why "generational" is the right word and "luxury" is the wrong one. The
feeling to aim at is **calm, not impact**. The expensive quality is a consequence
of the calm and never the thing being chased.

The line that settles texture arguments: **the forest is the view and the
palette, never the construction.** Green is what is outside the window, which is
why it can never be a glowing interface colour. The wood is planed, because it
has been through a workshop. When a texture decision comes up, ask whether a
cabinetmaker or a carpenter made it.

Name: The Study. Rule: one lamp.

## 2. Materials and light

**Locked.** Four materials and no others: warm near-black ground, dark oak,
brass, warm off-white paper. Values are read off `InlineGlobeScene.tsx` rather
than chosen separately, so the spec cannot drift from the render.

One warm key at the upper left. Highlights top-left, shadows long to the lower
right, contact shadows where things meet. Nothing emits light except a screen or
a lamp. Green appears once per view as a lit point.

## 3. Typography

**Locked and shipped.** Source Serif 4 for display and body alike, using its
optical-size axis so one family works from 64px to 13px. Fragment Mono for
labels, measurements and data. **No sans anywhere**, because serif headline over
grotesque body over mono label is the signature of a generated portfolio whatever
families are substituted into it.

Both SIL OFL 1.1, verified upstream. Replaced Inter, JetBrains Mono and Fraunces,
which sat at Google Fonts popularity ranks 5, 59 and 93 of 1,942.

Rejected on the way: Libre Caslon Text (too English, brings the club), Baskervville
with Alegreya, Sorts Mill Goudy with STIX Two Text, Newsreader (best to read, but
riding the current editorial-revival wave and so reads as 2025 taste rather than
inheritance), Faustina, Spectral, Literata.

Noted for the day a paid face is on the table: Monokrom in Oslo draw Satyr, which
would fit the brief better than anything free.

## 4. The interaction model

**This section replaced four earlier models. Read the rejections before proposing
anything, because each one was built, looked at, and dropped for a reason.**

### What is agreed

The site stays the site. No walkable room, no scroll-driven film, no camera on
rails. The existing page structure, section order and layouts are correct and
stay as they are.

What changes is that **selected sections get a photoreal 3D object on a fixed
camera, composed exactly the way the hero already composes the globe**: copy
left, object right, one warm key, everything else falling into the dark. More
moments like the globe.

Not every section needs one. About stays text and a photograph, because that is
the right treatment for it. The portfolio list stays a list.

### What was rejected, and why

**A floating DOM card over the render.** Reads as a UI panel pasted onto a
photograph, which is the exact failure `art-direction.md` warns about. Restyling
the card does not fix it; the problem is that it is a card.

**Text mapped onto the object's surface in perspective (CSS3D).** Technically
works and looks good in motion, and the technique is worth keeping for
transitions. But a whole A4 page shown at once is always text too small to read,
so it cannot be the reading state.

**Click to open an object.** The visitor should not have to interact to see the
content. Interaction may be offered as depth for those who want it, never as a
toll gate.

**A scroll-driven film through the room.** Built in full with nine stations. The
motion worked; the content presentation did not, and more importantly the room
could not be made to look real across its whole surface.

**Nested scroll (camera holds while a document scrolls inside it).** Rejected as
"a page in a page". The mechanic is sound and reversible, but it is not what the
site should feel like.

### The reasoning that settles it

The globe looks real because it is one object, closely framed, with dark falloff
around it. All the quality is concentrated where the camera points. A room is the
opposite: every surface has to hold up. Since the visitor only ever sees a small
number of fixed framings anyway, building one room to satisfy them is paying for
surface area nobody looks at.

## 5. Realism: the critical finding

This is the most useful technical result of the whole exploration.

Surfaces painted procedurally onto a canvas at runtime — colour only, no normal
map, no roughness map — read as flat-shaded boxes. Every point on a plane takes
light identically and the eye stops believing it is a material. `portfolio/src/components/materials/oak.ts`
already says this and is correct.

Two things fix it, in this order of importance:

**An environment map.** Brass at metalness 1 with nothing to reflect renders as
dull brown plastic. Image-based lighting is the single largest realism lever
available and costs one file. This is why the current `/place` room and every
prototype before the last one looked like a game rather than a photograph.

**Normal and roughness maps.** So a plank has grain that catches light and a
panel has a bevel that does not.

Verified working. `.inspiration/pbr/` holds `wooden_floor_02`, `wooden_panels`
and `black_oak_veneer` (diff, nor_gl, arm at 1K jpg) plus `reading_room_1k.hdr`,
all CC0 from Poly Haven, about 6.3 MB unconverted.

Two implementation notes that cost time to find:

`RGBELoader` is **not** in the vendored three build, though `PMREMGenerator` and
`DataTextureLoader` are. A compact RGBE parser is written in
`.inspiration/section-objects.html` and `scroll-film-poc.html` — header, then
`-Y h +X w`, then either flat or RLE scanlines, exponent bias 136 for the
float conversion. Lift it rather than rewriting it.

ARM maps pack occlusion, roughness and metalness into R/G/B. three reads
roughness from green and metalness from blue, so one file serves both slots. AO
is unusable on plane geometry because three samples `aoMap` from a second UV set.

## 6. The rig

Every object must be lit by the hero's rig, taken verbatim from
`InlineGlobeScene.tsx` rather than re-invented: ambient `#31251a` at 0.42, a key
directional `#ffd49a` at intensity 3 from `(-5.5, 5.5, 4.5)` casting shadows, a
cool bounce `#6f9c72` at 0.5 from `(5, -0.5, 2)`, a spot `#ffca8a` at 26 raking
the tabletop, ACES filmic at 1.05 exposure, camera at fov 32 and z 6.9.

The shipped globe does **not** currently have an environment map. Adding one is
an improvement to the hero as well as the precondition for everything else.

## 7. Performance techniques, all proven in prototype

Render only on frames that move. A scroll-driven scene is stationary for most of
its life; measured zero renders in two seconds while held still, against roughly
120 per second before.

Regenerate the shadow map only on moving frames (`shadowMap.autoUpdate = false`).

Instance repeated geometry. 104 book meshes with 104 materials became one
`InstancedMesh` with per-instance colour.

Share textures and materials across identical objects.

Adaptive pixel ratio with a floor of 1.0, stepping down twice if the median
render cost stays above 14ms. Antialiasing off above 2x device pixels. Shadow map
1024 on high-DPR or narrow viewports.

Stop the easing where the camera would move less than a pixel.

## 8. Shipped: the portfolio shelf

**Built and in the real site.** `portfolio/src/components/work/WorkShelf.tsx` (the facade)
and `WorkShelfScene.tsx` (the scene), mounted by `FeaturedWork` above the list.

Thirteen case studies as thirteen bound volumes on two shelves, client
engagements above and homelab below, split on the frontmatter `kind`. Each shelf
carries its own name on a brass plate, which is what replaced the old
client/homelab filter control: the split is a property of the object now, not
something you operate a control to discover. Every spine is stamped with its own
title, so the whole list is legible without touching anything. One volume stands
face-out showing its cover. Clicking a spine brings that volume out; clicking it
again opens it, and the camera dives at the open leaf until the paper fills the
frame while the route hands over to `/work/<slug>`.

The section is the shelf full width, with the selected volume's title, summary,
client, period and stack running horizontally underneath it. That panel is not
decoration: a canvas carries no text for a screen reader and no keyboard path
into a volume, so the way in lives out there as a real anchor.

Four numbers that took several passes to settle, all worth not re-deriving. The
lens is **20 degrees**, not the hero's 32: a bookcase is a wide subject and at
anything shorter the volumes at the ends of the row splay and read as warped.
`dpr` is **[1, 2]**, because the scene draws on demand and rendering at 1.5 on a
retina panel is visibly soft for no saving. The environment is deliberately
**dim, and the large matte surfaces take almost none of it** — turned up across
the set it lifts every surface at once and the whole shelf goes foggy. And the
shelf plates sit about a unit nearer the camera than the books, so the visible
vertical extent at their depth is much smaller than at the books': frame for the
plates, and the books follow.

Three things worth keeping:

The spread is a title page and nothing more. Opening a volume is navigation, not
a reading state, so the writing lives in exactly one place. This is also what
keeps the rule in section 4 intact: nothing is behind the click, because
thirteen spines and one cover are readable before anyone touches it.

Cover and spine art are generated from the `nodes` and `edges` in each
`*.arch.ts`, the same source the case study's own diagram renders from, so they
cannot drift. The `cover` frontmatter field is deliberately unused: only six of
the thirteen declared images exist, and the ones that do are wide landscape
diagrams that lose their title and most of their topology cropped to a portrait
board. **That gap is still there and is worth fixing or removing.**

The foil is metal in the render rather than a painted colour, and is debossed
via a normal map built from the gradient of the stamp. That is what separates it
from print.

One bug worth recording because the shape of it will recur. Every mesh in a
volume is tagged with its slug by a `traverse` when the volumes are built, and
picking reads that tag. The cover is not built then: it is dressed lazily in an
effect when a volume is selected, because turning all thirteen 768x1158 stamps
into four maps each cost over a second before the shelf could be touched and
twelve of them are never seen. So the cover was added after the traverse and
carried no tag, which made the largest and most obviously pressable thing on
the shelf — the face-out board with the title on it — the one part of a volume
that did nothing. Anything added to a picked object after the tagging pass has
to tag itself.

The shelf also had no cursor. A canvas has none of its own, so nothing on it
looked pressable at all; the hover state was already tracked for the pull-out,
and it now sets the pointer as well.

Also shipped: the resume, a sheet under a brass clip with a pen. See §13.

Still open: writing (a stack of paper under a brass weight), which is the
weakest of the candidates because the shelf already owns bound paper and a
second paper object on the same page reads as the same object twice.

Live versus pre-rendered. Objects can be rendered in the browser or
pre-rendered offline at much higher quality and shown as stills with small live
overlays. Offline looks considerably better; live keeps everything data-driven.
Not decided.

Transitions between sections. This is the part that was meant to be unique and it
is the part least explored under the new model.

The interaction vocabulary, touch, and renaming "Eucalyptus" remain open from
before. The blog's place is settled: see the logbook, 2026-12-20.

## 9. Assets

See `assets.md`. The finding that matters: `/place` already has a working CC0
pipeline, and it looks modern because the assets currently loaded are
`laminate_floor_02`, `plastered_wall_04`, `dirty_carpet` and a photography-studio
HDRI. Swapping slugs changes the register without touching loading code.

## 10. What to do next

1. Look at `.inspiration/section-objects.html`, which renders five objects in the
   hero rig with PBR surfaces and the interior HDRI. Decide which objects are
   right and which sections get one.
2. Add an environment map to the shipped hero globe. Smallest change with the
   largest visible return, and it is a precondition for everything else.
3. Decide live versus pre-rendered.
4. Build one section object end to end in the real site, mounted only when it
   scrolls into view and rendering on demand, and measure it.
5. Design the transitions.

## 11. Prototypes

Gitignored, under `.inspiration/`, served with `python3 -m http.server 8899` from
that directory because they load three.js as ES modules.

`section-objects.html` is the current direction: five objects in the hero rig.
`scroll-film-poc.html` is the abandoned scroll film, kept for the camera code,
the RGBE parser and the perf techniques.
`object-content-poc.html` holds the CSS3D text-on-surface technique.
`content-in-the-room.html` is the four content patterns with real CV text.
`type-lock.html` and `type-study.html` are the typography comparisons.
`room-look-study.html` is five interiors for the `/place` room, deferred.
`pbr/` holds the downloaded Poly Haven assets.

## 12. The flat sections

**Agreed and partly shipped.** Everything above concerns the objects. This
concerns the eighty percent of the site that is not rendered, and it exists
because the objects were never the problem: three photoreal objects were
sitting on top of a dark portfolio template, and once the hero's desk began
bleeding down behind the copy the mismatch became the first thing you see.

The rule, stated so it can be applied without asking: **everything is either an
object or a document, and a card is neither.** Objects are rendered and lit by
the rig in §6. Documents are made of the same four materials from §2 and obey
the same lamp. There is no third category.

Four devices carry it, and three of them are enforcement or reuse rather than
new invention.

**One lamp, in CSS as well as in three.js.** A raised surface takes light on
its top and left edges, goes dark on its right and bottom, and casts down and
to the right. An evenly bordered card is the CSS version of the flat-shaded box
that §5 identifies as the reason three prototypes failed, and the fix is the
same: stop letting every edge take light identically. Expressed once as
`--lit-edge`, `--lit-edge-soft`, `--dark-edge` and `--cast` in `tokens.css`, and
applied through `.lit` in `globals.css`.

**Paper is the fourth material and it was missing.** §2 has named it since the
theme was locked, and until now it existed only in the print stylesheet and the
LaTeX CV. Nothing on screen was made of it, which is why the hero's tags and the
portrait defaulted to glass. It now has a screen ramp, and two rules travel with
it: paper is warm off-white and never pure white, because a sheet in a room lit
by one lamp is the colour of the lamp; and anything lying on the desk carries a
short hard contact shadow, because that is the whole difference between resting
on a surface and hovering over a photograph.

**Green appears once per view as a lit point.** Not a new decision, §2 already
says it. One scroll of the front page was passing at least four lit green
points. Brass takes over as the marker, green survives as ink and as the single
live state, and the availability lamp is the one thing still allowed to emit.

**Everything states its own provenance.** `FooterStamp` is the best small piece
on the site because it is a measurement the site takes of itself and cannot
fake, and that device should recur rather than sit once at the bottom. It is
the honest version of a stats row and the only decorative element here that
gets better the more real the site becomes. It recurs under three objects: the
shelf states its volume count and the years it spans (`ShelfStamp`), the resume
the selected PDF's size and build date as the server reports them, and the
cabinet the pinned repositories' live star counts (`RepoStamp`).

### The section label, and the plate that failed

The first attempt promoted the portfolio shelf's brass plate to the
section-heading system, drawn in CSS as a gradient sweep with two screw heads.
It read as a glossy gold button and was rejected on sight.

The reason is §5 again, and it is worth writing down because the instinct will
return: a surface painted as a colour gradient with nothing to reflect renders
as a flat-shaded box, and brass at metalness 1 with no environment is dull
brown plastic. That finding was about three.js, where an environment map is at
least available. CSS has none at all, so a convincing brass plate is not
something the DOM can draw. **Brass stays in the render, where it has light.**

Six replacements were built and looked at. What shipped is a short brass rule
above the label, `.section-label`. Brass as a rule is one of the three jobs
`tokens.css` already assigns it, and the only one of the three that does not
have to convince anyone it is metal: a drawn line is a drawn line whatever it
is made of. It is also the weight that survives appearing in every section,
which is the test the plate failed. It fades out to the right so it reads as
drawn rather than as a border, and it is deliberately not folded into
`.eyebrow`, which also labels post dates and proof blocks where a rule would
claim a hierarchy that is not there.

A restrained plate was built first and briefly shipped: matte, desaturated, no
sweep, no screws, light ink on dark metal. It was better than the glossy version
and still a small brown rectangle repeated down the page. It is the fallback if
the rule ever reads as too slight, and the CSS is recoverable from git.

Also rejected:

*A margin mark*, the same idea turned vertical, quietest of the six. It survives
one level down, where the skill group heads already use it, which is what gives
the two levels different marks.
*Card stock*, which works but spends the loudest material on the most repeated
element on the site; paper is better saved for the hero and the portrait, where
it does real work.
*Cutting the label into the ground*, which confirmed the theory the hard way:
on a near-black ground an engraving has no light to catch and reads as damage.

### What shipped

The hero and About only, because that is where the desk bleeds behind the copy
and where the treatments could be judged against the globe. The certifications
are card stock and the two remaining claims are plain type beside them, since
four sheets of paper in a row is louder than one lamp allows. The portrait is a
print with a paper border and a contact shadow rather than a card with a green
radial wash, which also removed the one place green was tinting a whole surface.
The monitor takes the same square cut and contact shadow as everything else on
the desk. The skill pills and the career path are brass. `CareerPath` lost its
own label, because the section's "career" and the block's "the
route" stacked as two labels and read as a mistake.

Services followed, as the first section converted after the pass was reviewed.
Its three cards became the same lit sheets About uses for the interests, which
took an icon in a rounded square, a `/01` counter, a nested proof box and three
green accents out of one grid. The proof link is copper: green once per view is
the rule, and three lit green points in a row was the loudest breach of it on
the page.

The resume followed, and took the biggest piece of card language on the site
with it. See §13.

The case study pages followed, and settled what a subpage is. They read as a
different document while using the same palette and the same two faces, and
none of the four reasons was chromatic: the write-up was a 65ch column centred
in the viewport, so the reading edge moved about 340px right of every edge
above it halfway down the page; the bands were divided by full-bleed
`border-t` rather than the inset, fading `.section-rule`; the write-up arrived
with no head on it, so an MDX `##` landed cold against two headed bands; and
the outcome grid faked its dividers with `gap-px` over `bg-line`, which filled
the empty cells of a four-in-three grid with the gutter colour.

The structural fixes are the floor and were not the decision. The decision is
that **the write-up is paper**, which is §13's split applied one level out: the
shelf is the object, the case study is the artifact, and reading happens in the
document. That is also why the dive into a volume was the best-designed moment
on the site and the arrival was the weakest — the animation promised a page and
delivered more dark ground.

Two objections were weighed and did not survive contact with the content. §8
warns that a second paper object reads as the same object twice, but the shelf
and the sheet are on different pages and reached in sequence, so bound paper
then loose paper is the rhyme rather than the repetition. And a long sheet is a
lot of light for one lamp — except the thirteen bodies run 136 to 510 words,
median 255, so the longest sheet is about two viewport heights. The same
arithmetic is what ruled out deleting the bands entirely: at 175 words a
continuous column with nothing around it reads as thin, not as calm.

Four alternatives were built and looked at in `.inspiration/subpage-study.html`
before this was picked: the structural fix alone, a sticky specification rail,
a marginal-label spread, and the fully continuous document. The spread is the
one worth revisiting if the subpages ever need a stronger point of view; it was
set aside because it spends the page's structure on a book metaphor the shelf
has already made, and because the margin has no honest answer below 900px.

The blog section followed, and it is the one that did not fit the pattern. The
backlog described it as a card problem; it was a picture problem. Each cover
carries its own black, which is not `--bg`, so a card around it put two grounds
a hairline apart and the image read as a rectangle pasted onto the desk.
Swapping the border for `.lit` would have changed the frame and left that
intact. So the box is gone entirely: the cover is mounted as a `.print` and the
type sits on the ground beside it.

The measurement is the part worth carrying. The covers are 1200x630, the Open
Graph ratio, because they are authored to `portfolio/branding/blog/IMAGE-STYLE.md` for feeds, and
the section was rendering them at 16/9, throwing away a sixth of every cover's
width. The observability post lost the end of its own strapline. §8 records the
same finding about the shelf, where it is the reason the `cover` frontmatter
field went unused; the same art fails the same way in any cell narrower than it
is. Anything on this site that shows a blog cover has to declare 1200/630.

Three alternatives were built in `.inspiration/blog-study.html` before this was
picked: a warm grade over the print returning to full colour on hover, a contact
sheet carrying all three frames on one sheet of paper, and a lead print with the
other two as thumbnails on index rows. The grade is the one worth revisiting.
It is the only version that answers the palette rather than the seam, it is two
declarations on top of what shipped, and deleting them lands back on what is
there now. It was set aside because the covers are designed to be legible at
feed size and desaturating them spends some of that.

`mdx-components.tsx` was not touched. It hard-codes the dark ramp, and
`.paper-prose` re-inks it from outside `@layer`, so the overrides win on
cascade order rather than specificity and no component has to carry a surface
it does not otherwise care about. The bullet loses its green there: §2 spends
green once per view as a lit point, and a dot printed on paper is neither.

Everything else still uses the old card language. See `docs/backlog/README.md`.

## 13. The resume: the object and the page

**Shipped.** This is the second section object in the real site and the first
one that answered the question §4 spent four rejected prototypes on: where the
text actually gets read.

The answer is a split, and it is the reusable part. **The object is not the way
in to the content, it is the way to the artifact.** Reading happens in the
document, with no click. Taking happens on the desk.

That resolves every rejection in §4 at once, because all four of them were
attempts to make one thing do both jobs. Text on the sheet in perspective is
unreadable at any camera distance that still shows the object. Click-to-open
puts the one thing a visitor came for behind a toll gate, which is fine for
thirteen legible spines and not fine for a single sheet. A PDF embed is the one
element on the site that cannot be made of any of the four materials.

### The page

`ResumeBody` is a sheet of paper, and it is the first surface on the site made
of the fourth material at full size. 48rem, ink at 8.9:1, dates and places in
the margin, prose in the column, three runs on one sheet rather than three
panels beside each other. It replaced a two-column card grid with lucide icons
and timeline dots.

The sheet is set as a broadsheet, and the length is paid for with width rather
than with cuts. Every word of every role is on it. At full prose in one column
the six roles ran to 8,600px, eight and a half screens and 53 percent of the
whole front page; in two columns on a 60rem sheet the same words run to
5,800px. Collapsing the older roles to one line each was tried first and
rejected: it read as a shorter document rather than a better one, and the point
of putting the resume on paper is that all of it is there.

Three things follow from the columns, and each replaced something that looked
wrong before it:

*Everything is flush left off one edge.* The first pass kept dates in a margin
and ran the prose across the full width, so each role's title began two hundred
pixels to the right of its own first line. A margin and a full measure cannot
both be right, and the columns are what the length needs, so the dates became an
overline.

*Paragraphs break across the column and a rule is drawn between.* Holding them
whole left the left column ending half way down with a hole under it, because a
seven-line paragraph does not fit in what is left. Letting them break and
drawing the boundary is what a newspaper does and is the only version where
both columns fill.

*The masthead carries the contact block on the right.* With the name alone the
top of the sheet was a headline over five hundred pixels of empty paper.
Education and certifications run two-up for the same reason: a four-line entry
given 848px of measure is mostly empty paper.

*The hierarchy is carried by size, weight, case and position, because paper
has one hue.* The dark layout could hand it to colour — the company was green,
the period a grey eyebrow, the role a heading — and the first pass on paper
spent none of that and nothing in its place: role, company and body were all
regular serif within half a step of each other. Every entry now has four
registers and no two of them are the same kind of type. The run label is mono,
uppercase, at full ink over a 2px rule. The title is the only semibold thing in
an entry. The date is mono, small, pushed to the right edge on the title's own
baseline, which is where a reader scanning a CV looks for it and which also
stops the entry opening with two quiet lines before anything with weight in it.
The company or issuer sits under the title in the second ink at body size.

*The two-up runs are ruled, and their metadata is one line.* A gutter alone was
not separation: rows size to the tallest cell, so a short entry beside a long
one left a field of white with no boundary in it and reading down a column you
could not tell where one certificate ended and the next began. A rule over
every row is how a printed directory has always solved that. The date, the
credential and the link then collapsed onto a single mono line, because they
are the same kind of thing — the paperwork behind the certificate — and stacked
they made four near-identical lines an entry that had to be read before they
could be told apart.

### The fold

Two roles stand above the fold, the current engagement and the one before it,
and the rest is one press away. Closed the sheet is 2,300px and the whole front
page is 11,800px; open it is 5,800px and 15,400px. Nothing is cut either way.

It is a `<details>` rather than a state hook, and that is the reason
`ResumeBody` is still a server component: no client JavaScript, keyboard and
screen-reader behaviour for free, the folded text still in the DOM for
crawlers, find-in-page opening it on a hit, and — the part a CSS clip gets
wrong — nothing below the fold is focusable while it is closed.

The control went through two versions and the first one failed in the way that
matters. It was a line of caption-sized type between two hairlines, which is
the exact shape of a divider, so it was read as one and the rest of the record
went unopened. Discreet is not the same as invisible, and a control nobody
presses is a control that is not there.

The constraint on fixing it is that colour was unavailable: §2 spends green
once per view and this section already spends it on the take action beside the
object. So the affordance had to come from shape, contrast and motion. What it
is now is a bordered box at full 8.9:1 ink, 273 by 47, with a circled arrow in
it and a line under it naming what is behind — four more roles, education,
certifications — because the count is known and a reader deciding whether to
press deserves it. That is what a control printed on a form looks like, which
is the only kind of button a sheet of paper can carry.

The arrow nods, two and a half pixels once every three and a half seconds, and
stops the moment the fold opens. It is there for discovery and nothing else.
This does not breach §4's rule against interaction as a toll gate: that rule is
about the objects, and it is about content a visitor cannot otherwise reach.
Here the fold is inside the document, and the document is the thing that was
already open.

Two things worth not re-deriving. The paper gradient stops at `--paper-2` and
never reaches `--paper-3`: the label ink falls to 3.98:1 against the darker
stock, and a sheet this tall is read at its foot as well as its head. And the
ink needed two more steps, `--paper-ink-2` and `--paper-ink-3`, both solved
against `--paper-2` rather than `--paper` for the same reason.

The honest framing of why this exists: a long read at 17px on a near-black
ground is the thing every dark portfolio gets wrong, and inverting the palette
to fix it would put a white panel in a room lit by one lamp.

### The object

An A4 sheet at true ratio on the desk, under a hinged brass clip, with a pen
across the corner and two more sheets under it — one sheet alone reads as a
decal, a small stack reads as paper. Desk, rig and environment are the hero's,
which is why `makeOak` moved out of `InlineGlobeScene.tsx` into
`components/materials/oak.ts`: the desk under the resume has to be the same
desk the globe stands on, and that is only true if it comes from the same
function. The desk is dimmed with a colour multiplier rather than by touching
the rig, because at this camera distance it fills the frame and undimmed it
takes the light the sheet is supposed to have.

The face is set as ruled measure rather than as body copy, which is §4's
finding applied rather than fought. What makes it honest is that the counts are
real: one bar per experience entry, per certification, per case study. Turning
a section off visibly shortens the page, because the leading is solved for the
runs that are switched on. A fixed step either truncated the last two runs with
everything enabled or left half the sheet blank on the résumé.

This replaced the download row and the customizer popover outright. The same
four toggles drive the same seventeen pre-built PDFs; they are no longer a
dropdown over a page, they are what is printed on the sheet in the clip.
Clicking the sheet lifts it out and downloads that variant, which is
interaction as depth rather than as a toll gate.

The controls are real markup and render on every viewport and under reduced
motion. The object is pure enhancement above them, and where it is skipped it
renders nothing at all rather than an empty strip of desk.

Green appears once in the section, on the take action, which §2 reserves for
the one action that matters on a screen. The toggles are brass.

## Logbook

**2026-12-21, /blog ground.** The `/blog` index sits on the warm near-black of §2
(`#0d0a08`) and not the site's green-black, which read as flat green behind the
prints. The study lamp lights it: a warm pool at the upper left, a soft glow down the
timeline, and dark edges. The light that follows the pointer and the tint of a filtered
tool sit on the same layer. The study is `blog-background-study.html` in
`.inspiration/`, option 1.

**2026-12-21, hero.** The blog sits in the hero, beside the room. This replaces the
rejection of a hero link to the newest post in the 2026-12-20 entry: with the blog only
lower on the page, a first-screen visitor did not find it. The three newest covers lie
as a small stack of prints, the newest on top, and hover fans them out. A copper line
says "The blog" and the post count, and opens `/blog`; below it the short title, date
and reading time of the newest post open that post. The room card stacks its caption
under its screen so the two cards line up, and its side note "The same work, as a
place you can move around in" goes. The prints are still, as on the rest of the
front page. The study is `blog-findable-variants.html` in `.inspiration/`, variant 3.

**2026-12-21, post page.** A blog post is no longer a sheet. The cream sheet with
brown ink was hard to read over a 20-minute post: the case for paper in §12 was made
for case studies of 136 to 510 words, and a post is up to ten times that. A post is
now one centred column of 44rem on the dark ground, with 20px text at 11.6:1. This
replaces "a post page is a sheet and follows §2" in the two entries below. Case
studies stay on paper. Readability wins over the theme on a post page, so two
exceptions are agreed. First, a Light button in the header switches the post, and
only the post, to a warm light page (`#f4eee3`, text at 12.9:1); the header and the
related prints stay dark, and the choice is kept in localStorage. Second, giscus
comments load a third-party script and iframe on every post. The post page also has
everything the Hugo blog had: a reading progress line on the header, a sticky table
of contents, heading links, a copy button on code, image zoom, breadcrumbs, the
cover, tags, an author box, share links and previous and next. The study is
`post-reading-full-study.html` in `.inspiration/`.

**2026-12-22.** The CV has two more folds on phones only. The certificates show the five
newest, and the long role above the main fold shows its first paragraph. They took six phone
screens before the reader reached the projects. Desktop shows everything, and the full text is
always in the HTML.

**2026-12-22.** The project list on phones shows three projects per shelf, and "Show 7 more
projects" opens the rest. The full list of thirteen was too long to scroll past. The fold is a
`<details>`, like the one on the CV, so every link stays in the HTML. Arrows are SVG icons and
not the text arrow, because iOS draws that one as an emoji.

**2026-12-28.** The fjord behind the coats in `/place` replaces the forest in the snow. It is bright and
large on purpose, as the opposite of the dark flat. The mountains are real height data, so that the
place reads as Norway and not as a fantasy world. The coats get colour and embroidered flowers on the
way in, and that walk is the loading screen.

**2026-12-27.** The bedroom wardrobe in `/place` hides a way into a forest at night, with snow and
one lamp. It is a secret, so no text on the page names it before the doors are open. The forest is
our own: it uses no name, figure or picture from a book or a film, and it is not a Christmas scene.

**2026-12-27.** Visitors to `/place` can go into one of the servers in the TV bench. The way in is
the machine itself, not the front door, which still leads to the site. Green stays with the lights of
nodes that are ready, and all other light in there is brass or amber. The flight inside is the one
camera move in `/place` that the visitor does not steer. Any key ends it, and reduced motion removes
it. A stairwell with mailboxes and a cellar was tried as another place to go, and left out.

**2026-12-26.** `/place` breaks §1 and §2 on purpose. It now copies the owner's real flat: green
and white walls, light oak, white fronts, grey floor boards and the owner's own furniture, with
ceiling spots and scenes that work like the lights at home. The owner chose a true picture of the
flat over the study with dark oak and one lamp. The scene opens in the Relax light, so it still
sits beside the dark pages. The exception covers the scene, its loading picture and its card on
the front page. The rest of the site follows §1 and §2.

**2026-12-22.** The 3D scene is called "My place" ("Hjemme hos meg") and its address is `/place/`.
The old name said "fun" and the menu said "Room", but the scene is a whole flat and it changes
when the owner moves. The name must not name a type of building. "Home" was rejected because it
reads as the front page. `/fun/` redirects. The Norwegian menu says "Hjemme", because the full
name wraps in the header at 1024 px.

**2026-12-21.** The nav has two groups. About, Resume, Work and Infrastructure scroll
the front page and come first. A short rule follows, then Blog and Room, which open
another page and carry a small out arrow. The arrow is `fg-3` at rest and copper on
hover or on its own page. The mobile menu uses a hairline in place of the rule. This
replaces "the nav follows the page order" from the 2026-12-20 entry: Blog moves from fourth to
fifth place, but stays the first item after the rule, and the plain "Blog" link in
the bar below `lg` stays. The study is `nav-split-study.html` in `.inspiration/`.

**2026-12-20, end of post.** A post ends with "More from the blog": three still prints,
the posts that share the most tools first, then the newest (`getRelatedPosts`). The tool
colour exception extends to this block. The post itself stays a sheet and follows §2.

**2026-12-20, last.** The blog must not be hard to find, so two things change. The
Blog section moves to just after Work, and the nav follows the page order: About,
Resume, Work, Blog, Infrastructure, Room. This is the one change to the section
order that §4 locked. Posts and case studies support each other, and Resume and Work
stay first because a hiring reader comes for them. Below the `lg` breakpoint the nav
is in the menu, so the header also keeps a plain "Blog" link next to the search
button on every page. A link to the newest post in the hero was tried in a mockup
and rejected: the hero has the name, the globe and the room, and one more item there
competes with them.

**2026-12-20, later.** The front page blog section follows `/blog`. It showed the
covers as cream paper prints, so a visitor met two blog styles one click apart. The
three newest posts are now the same lit prints as the index, from one component
(`PostPrint`), and the tool colour exception extends to this section. They stay
still: no living covers, tilt or lamp, because the front page already runs the
globe, and the covers' animation costs a steady share of a CPU core. This replaces
the paper print of the 2026-08-28 entry; its finding, no box around a cover that
carries its own black, still holds.

**2026-12-20.** The blog's place, open since §8, is `/blog` on this site, and its index
breaks §2 the way the repo shelf does. Each post is a print on a timeline, newest at the
top, and casts its tool's own colour: the first entry of the post's `tools` frontmatter,
defined in `src/content/blog-tools.ts`. Green stays the one lit point, on the newest post.
The owner chose this over a map of posts and case studies and over isometric covers
redrawn in the four materials; the studies are `blog-map-study.html`,
`blog-gallery-study.html`, `blog-timeline-study.html` and `blog-live-study.html` in
`.inspiration/`. The covers stay the ones authored to `portfolio/branding/blog/IMAGE-STYLE.md`, at 1200/630,
and come alive in the page: the index fetches each cover's SVG and runs light along its
own connectors. The SVGs in `public/blog/<slug>/cover.svg` are the
sources. The exception
covers `/blog` only; a post page is a sheet and follows §2.

**2026-11-06.** The repo shelf in `/place` breaks §2 on purpose. Its twelve objects first
followed the four materials and read as a row of brass curios nobody could match to a project.
The owner chose the icons' own colours instead: each object is its repo's icon made physical,
with emissive parts where the icon glows. The exception covers that shelf only. The rules for
it are in `place.md` under "The repo shelf".

**2026-08-29.** The cabinet's selection cue. A 3 cm nudge towards the camera was
the whole answer to "which one did I press", and at the distance that object is
framed from, it is invisible; the chips above the render carry the state, but
they are off screen by the time anyone is looking at the render. §4 is what
fixed it: the rig drops to half output while something is selected and one warm
lamp stands over the picked device, so the answer to which one is which one is
in the light. Worth carrying: the lamp has to be mounted whatever the state, at
zero intensity when nothing is picked, because adding or removing a light
rewrites the program key of every material in the scene and that recompile lands
as a stall on the click that caused it.

**2026-08-28.** §12, the contact block and the blog section, which between them
close the front page. Two findings. The contact card re-derived §13's split
without being asked to: `--accent` is solved against `--bg` and lands near
2.4:1 on `--paper-2`, so green cannot go on paper, and the object ends up
stating while the dark ground takes. And the blog section is the case where the
materials rule was the wrong diagnosis. The border was not the problem, the
picture was, and the fix was to delete the box rather than restyle it.

**2026-08-25, later.** §12, the case study pages. The finding worth carrying is
that the subpage read as foreign for structural reasons and not chromatic ones,
so no amount of restyling a piece would have fixed it — the reading edge moved,
which is the one thing a page cannot survive. The second finding is that
counting the words first is what settled the choice between five options: the
bodies are short enough that a sheet is a page and long enough that deleting the
bands would leave nothing.

**2026-08-25.** §13, the resume. The finding worth carrying is the split
between reading and taking: every interaction model §4 rejected was an attempt
to make one surface do both, and separating them makes the object cheap and the
page better at the same time. Also the first real use of paper at full size,
which turned up the gradient/contrast constraint now recorded in §13.

**2026-08-24, later still.** §12. The conclusion that took longest to reach
is that the site did not need more rendered objects to feel like one thing; it
needed the part that is not rendered to be made of the same materials as the
part that is. The brass plate failing in CSS for exactly the reason §5 gives
for three.js is the most reusable finding of the day.

**2026-08-24, later.** Four interaction models built and rejected before landing
on "more moments like the globe". The realism finding in section 5 is the reason
three of them failed and is the thing most worth carrying forward: without an
environment map and normal maps, nothing rendered will look like anything but a
game, however good the composition is.

**2026-08-24.** Theme, register and typography locked. Fonts swapped in the real
site, closing a long-standing gap where `brand.ts` claimed IBM Plex Sans was in
use and that Inter was deliberately absent, while `layout.tsx` had been importing
Inter the whole time. Imagery rules split into on-site (hyperreal) and off-site
(flat, survives feed re-compression). `portfolio/branding/README.md` caught up with the
banner it describes. Camera and content prototyped. Assets researched.
