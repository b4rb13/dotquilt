# Dotquilt design spec

**Status:** the components follow "System, refined" (owner, 2026-11-18). The website and docs follow **"Horizon"** (owner, 2026-12-30: "Horizon + Workbench"), a dark-first look on shadcn/ui with UI SDK as its base. Review new visual work against this file, not against taste in the moment. Changing anything here is an owner decision.

Tokens as CSS: [tokens.css](tokens.css). The website, the docs and shadcn's own variables all read them. Earlier rounds in `design/directions*/` are history only.

## Character

Composed and unhurried; data settles into place instead of snapping.
- **Near-black and near-white, one accent.** Teal is used sparingly: primary actions, the selected choice, the idle glow and charts.
- **The product is the picture.** Large plain type, a lot of room, and real loaders doing their work. No illustrations, textures, mascots or display fonts.
- **Loaders are judged in context.** The homepage, the playground and the examples show them inside realistic product UI (dashboards, cards, tables, chat), not as isolated specimens.
- **Hairlines, not shadows.** Cards are told apart by a 1 px line and a slightly lighter surface.
- **Motion is long and eased.** Nothing quick, linear, flickering or snapping.

## Colour

The palette comes from shadcn's mist preset, with teal as the accent.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | #FFFFFF | #050708 | page canvas, nav |
| `surface` | #FFFFFF | #0C1012 | cards, panels |
| `subtle` | #F1F3F3 | #171D1F | quiet fills, the current page |
| `ink` | #090B0C | #F9FBFB | primary text |
| `muted` | #56676A | #9CA8AB | secondary text |
| `faint` | #5F7073 | #8B979A | tertiary text, axis labels |
| `line` | #E3E7E8 | white 9% | hairlines |
| `line-2` | #CFD6D7 | white 17% | stronger dividers, control borders |
| `accent` | #007176 | #65D2D2 | primary buttons, selection, chart line, focus |
| `accent-ink` | #FFFFFF | #061116 | text on accent |
| `accent-soft` | #E2F1F1 | #10282A | accent backgrounds |
| `positive` / soft | #1F7350 / #E6F4ED | #7CD0A4 / #12271D | positive deltas, status |
| `negative` | #BE0212 | #FF7A7C | negative deltas, errors |
| `warning` / soft | #80591A / #FAF1DF | #E3BB74 / #2A2212 | warnings |
| `info` / soft | #365D9C / #EBF1FB | #A3BFF0 / #172235 | informational status |

Every text colour meets WCAG AA (4.5:1) on `bg`, `surface` and `subtle` in both themes.

**Code** sits on `surface` in dark and #F9FBFB in light, inside a hairline: keywords teal, strings green, types blue, attributes sand (see tokens.css).

## Marks (the loader dots)

- **Default mark:** a round dot, 4.4 px, on a 9 px grid (4.6 px gap).
- **Colour:**
  - light: slate #6E7889 at 37% resting opacity, up to 90% at peak
  - dark: #8E99AB at 44% resting, up to 92%
  - Placeholders must stay clearly visible on both themes. Treat these opacities as minimums when tuning.
- **Glow accent:** #4F8F93 (light) / #8DC4C5 (dark), only inside the idle glow.
- **On the website** loaders use the site's own `mark` and `mark-glow`, set through the same CSS variables an app would use. The playground shows the defaults.
- **Alternative marks** are a component option with the same positions and motion. Only the drawn shape and spacing change.
  - dash: 9.4 × 3.4 px, rounded caps, 13 × 9.5 px pitch. Best for text lines and table rows; on charts it follows the line. Avoid it for TextLoader glyphs and large fields, where it reads as hatching.
  - square: 4 × 4 px, 1.1 px corner radius, 8.5 px pitch. Crisp at small sizes; makes a clean pixel font for TextLoader.
- **Only whole marks** (2026-11-19). Blocks spread whole marks to their edges; lines end on their last whole mark (CSS `round()`, so older browsers keep the cut mark); a circle up to 12 marks across shows only the marks that fit in it whole (owner, 2026-12-30), and under 45 px its dots and their pitch shrink with it, and at 54 to 57 and 72 to 73 px the pitch is 1 px tighter, so an avatar of any size is round (2026-12-31); a larger one fades over its last few pixels, so marks its edge cuts read as soft, not as slivers. A chart's field ends on its last whole column and row (2026-12-31).
- **TextLoader glyphs** sit on a 5 × 7 matrix with a square pitch that follows the line height, centred in each character, with marks about 70% of the pitch: distinct, LED-like marks that never touch. Squares are two thirds of the pitch; dashes span nearly all of it, like scanlines.
- Marks use only the text-adjacent slate plus the soft glow, so they sit inside any app without imposing a brand colour. Apps can override all of this through the component CSS variables.

## Typography

- **Faces:** Inter (variable) for display and body; Geist Mono (variable) for code and commands. Both are served from the site.
- **Display:** weight 500, letter-spacing −0.045em, line-height about 1. The homepage's headline is clamp(46px, 8.4vw, 120px); the other landing pages' are a step smaller; a docs H1 is 36–46 px.
- **Section headings and titles:** weight 500, one step of size apart. Weight never does what size can.
- **Large numbers (KPIs, TextLoader content):** weight 500, tight tracking, tabular figures.
- **Body:** 14 px in UI, 15 px / 1.65 in docs prose, 18 px lead text. Measure about 68ch.

## Shape, space, elevation

- **Radii:** 8 px for controls, 14 px for cards and panels, 18 px for large containers. Filters, badges and avatars are fully round.
- **Control heights:** 32–36 px, 44 px large; every control is at least 44 px tall on a phone.
- **Hairlines:** 1 px `line`; `line-2` for controls and where hierarchy needs it.
- **Shadows** lift overlays only (menus, search).
- **Page width:** landing pages run edge to edge, 32 px in (16 px on phones), 1600 px at most. The docs keep their three columns.

## Motion

**Curves:**
- **Settle** `cubic-bezier(.22, 1, .36, 1)`: content entering, UI transitions, panels and tabs. Long tail, no overshoot.
- **Fade** `cubic-bezier(.33, 0, .2, 1)`: opacity of revealed content.
- **Sine in-out:** marks, the idle glow and chart glides.

**Durations:**
- UI transitions: 320 ms.
- Handoff total: 1.1 s.
- Content fade-in: 700 ms.
- Content rise: 910 ms (1.3× the fade).
- Row stagger 80 ms, cell stagger 28 ms. Staggers are capped so the whole handoff stays within its total.

**Idle (pending):** a soft glow drifts across each placeholder every 2.8 s on a sine curve, with a wide Gaussian edge so marks brighten and dim gradually. The whole field also breathes ±7% every 3.2 s. There are no hard bands and no on/off flicker.

**Handoff (ready): take shape, then hand over** (owner's direction, 2026-11-19: every reveal at the level of the chart's):
- **Take shape (first ~55%).** Each mark travels in a wave, on the sine curve, to where the real content is: skeleton lines grow or shrink to the length and place of each real text line (two rows of marks per line, more for large figures), blocks and circles reshape to the real image or avatar, typing dots unroll into the message's lines, a TableLoader's marks gather into each cell's text, and a placeholder card or bubble grows to the real one's width and height (settle curve). Marks the content doesn't need fold into the nearest line and fade.
- **Lit while travelling.** A moving mark takes the teal accent, as if the idle glow carried it, and settles to ink (62%) on arrival. Teal stays brief and sparing.
- **Hand over (from ~46%).** The content wipes in along a soft 36 px front at the idle glow's 104° angle, so lower lines follow a little later; right-to-left text wipes from the right. Marks leave exactly where the front passes them, and the placeholder's own shapes (a bubble) give way along the same front.
- **Text with no line of its own,** such as a time at the end of a row, takes the marks that already stand there, or its marks appear in place. No mark crosses the row alone.
- **Lists and grids.** Placeholder and real items pair in order, and marks stay in their own card. Spare placeholder cards fade where they are, the last one first. Real cards beyond the placeholders open in their own place, marks included, as the region makes room. When an empty state replaces a list, nothing takes shape: the cards fade and the content wipes in sooner.
- **Height glides.** The region moves from the placeholder's height to the content's over about half the handoff (sine), so what follows it never jumps. When it shrinks, it waits for the spare cards to fade first. Charts, dissolves, fades and custom handoffs glide the same way; one shorter than about 650 ms spends most of its time on it.
- **Tables pair row by row,** header first. Spare rows fade where they are, extra rows appear in their own place, and a message that replaces the table waits for its marks to fade.
- Total 1.1 s, as before. It must never jump, at the start or at the end.
- **On a slow connection** data can arrive before the code that lets marks travel. The content then wipes in along an upright front over 700 ms, and marks leave where it passes. Marks never lie over real content.
- `dissolve()` (marks dim, shrink and drift up; content rises 5 px as a 2 px blur clears) stays available as an alternative.

**Chart:** the field glides onto the real line over about 570 ms, then the line draws in over about 570 ms. This is the reference the other handoffs follow. Under the line the field always reaches the baseline: rows from above the line go out, and come back below the last one.

**TextLoader:** while pending, each character changes about every 500 ms and cross-fades over 200 ms, so most of them can be read at any moment. An amount never starts with a zero, and letters beside digits (the unit in `00 min`) keep still. On handoff the dot-matrix marks slide into the real characters' shapes, lit while they travel, then the value wipes in left to right as they leave.

**Refreshing (owner's pick, 2026-11-19: "Thread"):** while a region refreshes, a single row of whole marks sits 3 px above its top edge, across its width, so the content never moves. It eases in over 320 ms and the glow drifts along it once (2.8 s, sine), then the row rests until the refresh ends. Reduced motion and pause show the still row; forced colours draw a dotted line. An app's own `refresh-indicator` replaces it. When the refresh lands, the row fades out over 240 ms.

**What changed (`refresh-effect="changes"`, opt-in, on a region or a TextLoader):** when a refresh lands, each value that changed is a run of accent marks from the first frame: one row for small text, more for large. They brighten (110 ms), hold (110 ms), then leave from the start of the value to its end while its letters fade in. A figure that keeps its length and its first digits keeps those too: from $48,215 to $48,920 only `920` gives way, and is uncovered as its marks leave. Values follow each other by 28 ms. Nothing else moves. Past 24 values the content eases in as a whole. Reduced motion and pause swap at once.

**Pointer responses (opt-in, `pointer-response`; owner, 2026-12-31: "more variants of hover effects, not only highlight"):** on devices with a fine pointer, the marks around it answer. Every loader draws them the same way, and they ease in and out over about 0.3 s and follow the pointer without snapping.

- `lift`: marks within 56 px light up in the accent, strongest at the pointer, fading linearly. Nothing moves.
- `grow`: marks swell, at most to the space they have, so they never touch.
- `part`: marks make way, up to about 7 px. `gather`: marks lean in, as close as they fit. Neighbours never cross, and none leaves the placeholder's own outline.
- `ripple`: a ring travels out from where the pointer moves, at most one every 280 ms, and is gone after 1.1 s.
- `trail`: marks stay lit along the pointer's path and fade within 0.9 s.

They answer the visitor, not the clock, so they go on after the idle motion rests. Never under reduced motion, pause, touch or forced colours.

**Reduced motion / pause:**
- No idle glow or breathing.
- The handoff swaps at once, with no fade, rise or blur (owner decision, 2026-11-20; an earlier draft asked for a 240 ms fade).
- The visitor's pause setting has the same effect.
- The runtime's existing reduced-motion and pause behaviour stays.

## Website and docs

- **Homepage, "Horizon" (owner, 2026-12-30).** A landscape of dots under one sentence. Scrolling flattens it into the resting shape of a chart's placeholder, where a real ChartLoader takes over and hands over to the chart while the cards around it load. The landscape drifts for four seconds after the last scroll or pointer move, then rests. Then a wall of cards behind one button: press and hold keeps everything loading, letting go delivers; each card names its component and links to it. Then one message shows the handoff slowly, and refreshing. Then six promises (accessibility, motion, server rendering, CSP, theming), each linked to the page that proves it. Then how it is added, with the install command per framework and sizes from `bun run size`.
- **Playground, "Workbench" (owner, 2026-12-30).** Every option on the left, the loader and its code on the right, and below them a wall of cards that follows the same style. The settings live in the link.
- **Examples:** three whole apps with a network speed, a screen size and the time of every request; then each loader on its own.
- **Docs:** left navigation, a reading column of about 68ch, an on-page table of contents and a live preview with Start loading / Reveal. Code tabs cover every framework. API tables list type, default and description per prop.
- **Interactive parts** are React islands from shadcn/ui on UI SDK (`apps/site/src/components/ui`), drawn on the server. Everything that is only read stays static HTML.
- **Copy:** plain user-facing language only. No milestones, freezes or "provisional" wording.
- **Themes:** dark until a visitor chooses; light at parity, and "Auto" follows the system.
- **Dependencies:** a visitor's browser makes no request to another origin: the fonts (Inter and Geist Mono, from Fontsource) are served from the site itself, since 2026-11-21. Vercel Web Analytics (cookieless, owner's request, 2026-11-20) is served from the site's own origin, and the GitHub star count in the header is read once at build time.

## How marks map onto the runtime (decided in 4b, 2026-11-19)

The defaults live in `packages/core/src/internal/marks.ts`; each family adopts them as its 4b slice lands (see AUDIT.md). Apps override them with these custom properties:

| Property | Default | Notes |
| --- | --- | --- |
| `--dotquilt-dot-size` | 4.4px | mark diameter |
| `--dotquilt-dot-gap` | 4.6px | space between marks; pitch = size + gap = 9 px |
| `--dotquilt-color` | `light-dark(#6E7889, #A3AFC2)` | resting mark colour |
| `--dotquilt-accent-color` | `light-dark(#4F8F93, #8DC4C5)` | the idle glow |

- **Theme switching:** colours follow the page's `color-scheme`. An app with a dark theme sets `color-scheme: dark` on it (or on the loaders) to get the dark marks.
- **One resting opacity:** CSS can't switch a number between themes, so both use 37%. The dark mark #A3AFC2 at 37% matches #8E99AB at 44% on the dark surface. The glow peaks at 90% in both.
- **Lines:** a line placeholder (SkeletonLine and each SkeletonText line) is two rows of marks tall, 18 px by default. With SkeletonText's `fit="text"` each line sits in the middle of one line height of the text around it, and under 24 px its dots shrink with it.
- **Alternative marks:** `mark="dash"` or `mark="square"` draws the shapes above at their fixed size and pitch. The size and gap properties apply to dots only. Lines stay two rows tall: 17 px with squares, 19 px with dashes. TypingDots squares are 90% of the dot size, and dashes are 80% of it tall and 2.7 times as wide.

## Brand (decided by the owner, 2026-11-19)

- **Logo:** "Quilt", a rounded teal tile of four marks with one dimmed, beside the lowercase wordmark "dotquilt" (Inter 600, −0.025em). The tile follows the theme's accent; the favicon is the same tile.
- **Header arrival:** on a first visit the wordmark is a TextLoader in square marks that takes the name's shape and hands over to it. Later pages and reduced motion show it at rest.

## Open details (decide during 4b–4d, then record here)

- Spacing scale and the exact docs grid.
- Icon set.
- Default mark per component, if it should differ from the global dot (e.g. dash for SkeletonText and TableLoader).
