# Custom marks

**Status:** proposal for the owner (2026-12-04). No runtime code changes until it is approved.

An app defines its own small, single-colour mark from SVG path data and uses it wherever it would write `dot`, `square` or `dash`. The owner's example is a wheel rim, so the loaders on wheelstore.autos match the store. Nothing changes for anyone who doesn't define a mark: the default dots stay exactly as they are (design/SPEC.md).

![A product card loading with the default dots (left) and with a rim mark (right), in light and dark. Below: TypingDots, and a 48 px avatar with dots, rims and a smaller rim.](custom-marks/skeleton.webp)

![A ChartLoader's idle ridge with the default dots and with the rim mark, in light and dark.](custom-marks/chart.webp)

The screenshots come from a prototype that draws the rim on today's build. The idle, glow and colours are the real ones; only the shapes are patched in.

## API

```js
import { defineMark } from 'dotquilt/marks';

export const rim = defineMark('rim', {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22Z…', // SVG path data
  viewBox: '0 0 24 24',
  size: 12, // optional, px
  gap: 6, // optional, px
  fillRule: 'nonzero', // optional: 'nonzero' or 'evenodd'
});
```

```html
<dotquilt-skeleton-block mark="rim"></dotquilt-skeleton-block>
```

- **Same option as today.** A defined name works everywhere `mark` does: the attribute, the property, `update({ mark })`, `renderStatic({ mark })` and the `mark` prop of the React, Vue, Svelte and Angular adapters. `defineMark` returns the name, so `mark={rim}` also makes the loader import the module that defines it.
- **Its own subpath.** `dotquilt/marks` holds the definition and drawing code. Apps that never define a mark don't load it; the elements carry only a name lookup.
- **name:** lowercase letters, digits and hyphens, starting with a letter, at most 32 characters. It can't be `dot`, `dash` or `square`.
- **path:** SVG path data only (command letters, numbers, spaces, commas, signs and dots), at most 4,096 characters. It is data, never markup, so it can't inject anything into server HTML. The rim is 368 characters.
- **viewBox:** four numbers; width and height above zero. The path is fitted into a `size` × `size` square, centred, keeping its proportions.
- **size:** 4–32 px, default 12. **gap:** 2–32 px, default 6. The pitch is `size + gap` across and down: 18 px by default.
- **Defining twice:** the same definition again does nothing. A different one throws `mark-redefined`, as `customElements.define` does. An invalid definition throws a `LoaderConfigurationError` with the code `invalid-mark`.
- As with squares and dashes, `--dotquilt-dot-size` and `--dotquilt-dot-gap` change dots only.

## Look

- **Single colour.** The path is a silhouette filled with the loader's mark colour at the resting opacity, and with the accent colour where the glow or the pointer lift passes. So the theme, light and dark, `--dotquilt-color`, the teal glow, reduced motion and forced colours behave as they do for dots. No multi-colour SVG, strokes, images or URLs. Most outline icon sets are drawn with strokes; such an icon has to be turned into a filled outline first ("Outline stroke" in Figma). The docs say so.
- **Size: 12 px on an 18 px pitch.** At the dot's 4.4 px a detailed icon is a speck. In the prototype the rim still reads at 10 px on 15 and gets sparse at 14 px on 21; 12 on 18 keeps a field calm and the wheel clear on 1× and 2× screens.
- **Lines are one row tall.** A line placeholder (SkeletonLine, each SkeletonText line, a TableLoader bar) is one row of a custom mark, not two. At the default that is 18 px, the height of a dot line today, so switching from dots to a custom mark doesn't move the layout. A definition with another size makes lines `size + gap` tall.
- **Whole marks only.** Blocks and circles show whole marks, centred: dots spread to the edges, but a custom mark keeps its exact pitch, so the leftover space is split between the two sides. Lines end on their last whole mark. Chart and table fields leave out marks an edge would cut.
- **Small shapes hold few marks.** A shape narrower than about three pitches (54 px by default) shows only a few: a 48 px avatar holds 2 × 2 rims. For small avatars, define a second, smaller mark, such as `rim-sm` at 8 px on 12 px (third avatar in the screenshot).
- **Upright.** Custom marks are drawn the way they were designed and never turned. Dashes still turn along a chart's slope, because they are strokes of the line; an icon tilted along a slope reads as a gimmick. The painters still apply a mark's angle, so a custom animation can turn them.
- **Motion:** the same as dots, in every idle and handoff. The icon itself never spins or changes.

## Where it applies

| Element | Custom mark |
| --- | --- |
| SkeletonBlock, SkeletonLine, SkeletonCircle, SkeletonText | Yes |
| ChartLoader | Yes: line, bar and scatter |
| TableLoader | Yes |
| TypingDots | Yes: each dot is the mark at its size, `gap` apart, with the same wave |
| TextLoader | No. Its glyphs sit on a 5 × 7 matrix a seventh of the line height apart, with marks about 2 px across in body text (`text-glyphs.ts`): far too tight for an icon. It keeps its built-in marks: a custom name draws dots there and isn't reported as an error. |
| LoadingRegion | Has no mark option, as today. Its handoff carries the placeholder's custom marks; its refresh row stays dots. |

## Unknown names

Unchanged: a name that isn't defined draws dots and reports `mark` as invalid (`dotquilt-error`, `invalid-option`), and `renderStatic` throws for it as it does for any invalid mark. So define marks before loaders render: at the top of the app's entry module, and before `renderStatic` on the server. A mark defined later still takes effect: loaders that use its name redraw with it.

## Drawing it under a strict CSP

- **CSS surfaces** (skeletons, the chart's static field, TypingDots): one inline `<svg>` per surface, whose `<pattern>` holds the path and which a rect fills with `fill="url(#id)"`. Not `mask-image: url(...)` or a data URL: those load under `img-src`, and a blocked mask hides the whole placeholder. Inline SVG and a same-document `url(#id)` need no CSP allowance. In the prototype the pattern resolves inside shadow roots in Chromium, Firefox and WebKit, the glow layer included.
- **Whole tiles without CSS per mark.** The svg carries its pitch as its `font-size` attribute. That is a presentation attribute, not a style attribute, so `style-src-attr 'none'` allows it. One shared rule then sizes the svg to whole tiles with `round(down, 100%, 1em)`. The external stylesheets need only these generic rules, never one per mark. Checked in all three engines. Browsers without `round()` fill the surface and may cut edge marks, as lines do today.
- **Colour** comes from the shared rules (`fill: var(--dotquilt-color, …)`), so `light-dark()`, an app's colours and the glow layer apply.
- **Painters:** Canvas fills a `Path2D` under a transform; the SVG painter places the path with a transform. The dissolve's pattern holds the path instead of a circle, and the region's morph draws the travelling marks with the same painters, so a handoff leaves as the same shapes.
- **Forced colours:** custom marks appear exactly where the built-in marks do. Blocks, lines and circles show only their dotted outline, as they do with dots; where dots stay, such as TypingDots, the custom marks stay, in the system colour.

## Server rendering

`dotquilt/marks` is safe to import on the server: nothing touches the DOM when it loads or when a mark is defined. An app defines its marks in a module that both its server and its client import. `renderStatic({ kind: 'skeleton-block', mark: 'rim' })` then puts the pattern in the markup, so the first HTML already shows rims. Upgrading doesn't move them: same pitch, same whole-tile placement. Each piece of static markup gets its own pattern id (the adapters use their framework's server-stable id, such as React's `useId`), so a hidden placeholder never breaks another one's marks. The adapters' server output works the same way.

## Cost

- Apps without custom marks pay for a name lookup in the elements and a few generic rules in each stylesheet. The drawing code is only in `dotquilt/marks`. `bun run size` measures both; any budget raise is explained in the PR.
- As built, gzip, against main: about 260–690 B per native entry and 410–1,000 B per React entry (`bun run size`). Every entry stays within its existing budget.
- The generic rules stay in each element's own stylesheet. A separate sheet, added only when a custom mark is drawn, would save another 75–275 B. But it would need a second way to install styles, new strings for CSP hashes, and new rules in the external and adapter stylesheets. That is the kind of change that breaks a strict-CSP setup, so it isn't worth those bytes.
- Each surface on the page carries the path once (368 bytes for the rim).

## Tests in the build PR

For each element with a custom mark: pending and ready states, the handoff, server output, a strict-CSP fixture (`style-src-attr 'none'`, `img-src 'none'`), forced colours and reduced motion. Also definition checks, an unknown name and a late definition. Chromium screenshot baselines only.

## Not decided here

Whether custom marks are free or part of the Pro bundle is the owner's open decision. They are built in the core either way.
