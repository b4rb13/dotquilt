# dotquilt

## 0.3.0

Released: 2026-12-04

### Minor Changes

- 79d2445: Custom marks: draw a mark of your own, such as your product's icon, from SVG path data. Define it once with `defineMark` from `dotquilt/marks`, then name it in any loader's `mark` option, the same way as `dot`, `square` or `dash`:
  
  ```ts
  import { defineMark } from 'dotquilt/marks';
  
  defineMark('ring', {
    path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22ZM12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z',
    viewBox: '0 0 24 24',
    fillRule: 'evenodd',
  });
  ```
  
  ```html
  <dotquilt-skeleton-block mark="ring"></dotquilt-skeleton-block>
  ```
  
  - The skeletons, TypingDots, ChartLoader and TableLoader draw it, and so do the morph and dissolve handoffs. TextLoader draws your text out of marks, so it keeps dots, squares and dashes: given a custom name, it draws dots.
  - A mark takes one colour, `--dotquilt-color`, like the built-in marks, and keeps their reduced-motion and forced-colours behaviour.
  - Marks are drawn whole: a surface shows as many as fit.
  - The server markup of every framework package draws it too, so it is in the first HTML. It needs no style attributes, so it works under a strict Content Security Policy.
  - A name that isn't defined yet draws dots and reports `invalid-option`. When the mark is defined later, the loaders using that name redraw with it.
  
  `@dotquilt/svelte` now needs Svelte 5.20 or newer, for `$props.id()`.

### Patch Changes

- d45dd79: Each package links to [GitHub Sponsors](https://github.com/sponsors/b4rb13) in its `funding` field, so `npm fund` lists it. No code changes.

## 0.2.2

Released: 2026-11-30

### Patch Changes

- 2ceb996: The repository moved to [github.com/b4rb13/dotquilt](https://github.com/b4rb13/dotquilt); the old address redirects. The package descriptions and READMEs now open with what Dotquilt is: skeleton loaders that hold the shape of your content while it loads, then hand over to it. No code changes.

## 0.2.1

Released: 2026-11-26

### Patch Changes

- Fixes for Safari and Firefox, found by running every browser test in all three engines, which CI now does on every change:
  
  - In Safari, a `LoadingRegion` shrinks to its content after the handoff, and a `TableLoader` to its rows when they get fewer. Both kept their earlier height: a region with a 200 px placeholder stayed 200 px tall around a 22 px line.
  - In Safari, a `TextLoader`'s glyph marks no longer run into each other at large sizes. Safari rounds each character's box out to whole pixels, so neighbouring glyphs overlapped by up to a pixel; neighbours on a line now split the overlap.
  - A `ChartLoader` or `TableLoader` that is redrawn while scrolled out of view, and comes back before the next frame, draws again. It used to stay blank until something else changed, in every browser.

## 0.2.0

Released: 2026-11-21

### Minor Changes

- f4205bf: Editors now know Dotquilt's elements. The package ships a Custom Elements Manifest (`customElements` in package.json) and JetBrains web-types (`web-types`). Together they describe every element's attributes, properties, methods, events, slots, parts and CSS custom properties. VS Code, WebStorm, Storybook and other tools read them for autocomplete and docs.
- 75c64b3: New package: `@dotquilt/vue`, Vue 3 components for every loader, with server rendering. Placeholders are in the first HTML in Nuxt or your own Vue SSR, hydration stays clean, props and events are typed, and each component has its own entry.
  
  `dotquilt` gains `dotquilt/wrapper`, the framework-neutral markup and styles that framework packages render before an element is defined.

## 0.1.2

Released: 2026-11-20

### Patch Changes

- 51f4f5c: The handoff no longer draws marks for text you can't see. It measured text with `getClientRects()`, which ignores clipping, so a visually hidden table header (a 1 px box with `overflow: hidden`, `clip` or `clip-path: inset(50%)`) became a stray row of marks. Text and boxes are now clipped by their ancestors' `overflow`, `clip` and `clip-path` up to the region, and what shows less than 2 px isn't a target.
- 4bf062a: A region is as tall as its content once it has handed over, and while it refreshes. The placeholder used to keep its space after `ready`, so a placeholder taller than the content left blank space for good, including on error states (`state="ready"` with `timing.duration: 0`). The placeholder still keeps its place through the handoff, which reads it, and the region's presentation now goes from `pending` straight to `handoff`.
- e0ba90e: A pending TextLoader inside a line of text no longer makes the line taller. While its value was still empty and only the mask showed, the loader had no text baseline and sat on the line by its bottom edge, so a 42 px line at 28 px type grew to 53 px. Its layers now share one baseline, the mask's, so the line keeps its height.

## 0.1.1

Released: 2026-11-20

### Patch Changes

- ca484b4: Chart handoffs keep their marks at full strength while they land on the line. A region with a chart placeholder used to fade its whole placeholder layer across the handoff, so the marks reached the line at half strength or less; now the layer holds until the chart's own marks have left, and lets go only in the last tenth of the handoff.

## 0.1.0

Released: 2026-11-20

### Minor Changes

- c7dd5a8: First alpha: dot-based loading placeholders that hold the shape of your content, then hand over to it.
  
  - **Nine components**: SkeletonBlock, SkeletonLine, SkeletonCircle and SkeletonText, TextLoader, ChartLoader, TableLoader, TypingDots and LoadingRegion. They are native Web Components with no runtime dependencies, plus React 19 components with server rendering.
  - **The handoff**: when the data arrives, the marks take your content's real shape (each line's length, the image, the avatar, the chart's line, a number's digits). Then the content wipes in as they leave, in about a second.
  - **Calm by default**: the idle glow stops after four seconds. Reduced motion, a pause and forced colours are respected.
  - **Dot, square and dash marks**, in light and dark, themed with `--dotquilt-*` custom properties.
  - **For real apps**: `delay` and `min-display` against flicker, a refresh cue that keeps content usable, opt-in pointer lift, strict CSP (a nonce, hashes or external stylesheets) and an entry per component.
