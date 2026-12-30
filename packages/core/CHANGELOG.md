# dotquilt

## 0.4.0

Released: 2026-12-30

### Minor Changes

- feb0d77: Lists and grids hand over smoothly when the real data has more, fewer or no items
  
  - The page glides to its new height. What follows a region used to jump there in one frame.
  - Each placeholder card turns into the real card in the same position, with its marks. They used to cross from card to card.
  - Placeholder cards without a real one fade where they are. Real cards beyond the placeholders open in their own place, with marks, as the region makes room.
  - An empty state takes over from a whole grid of cards. A large grid used to report `dots-limit` and fall back to a plain dissolve.
  - Long lists hand over what is on screen, so hundreds of items work.
- 4d38433: TableLoader's server markup draws dots where the live table draws them. It drew one solid bar in the middle of each column, so every bar jumped sideways and up when JavaScript took over. The dots follow `--dotquilt-dot-size` and `--dotquilt-dot-gap`, each column's kind, and the reading direction. Tables with more than 300 bars keep solid ones, now in the same places.
- e307707: Tables and charts hand over smoothly when the real content has another height
  
  - A table's rows pair with the real ones in order. Spare rows fade where they are and extra rows appear in place. Marks used to streak from the last row, over whatever followed the table.
  - An empty state waits for the table's marks to fade.
  - Charts, `dissolve()`, `fade()` and custom handoffs glide the page to its new height. It used to jump there in one frame.
  - Images that load without a size, after the data arrived, make room for themselves. Cards used to grow over whatever followed the region until the handoff ended.
  - Several charts in one region hand over together, also when one of them is out of view. The handoff used to stop at once.
- a725f10: Skeleton circles draw only whole marks. Small ones, such as 24 to 32 px avatars, showed mostly marks cut by the edge. Circles up to 12 marks across (about 116 px) now keep the marks that fit, centred and at the usual spacing, on the server too. Larger circles keep their soft edge.

### Patch Changes

- 9e39d9b: A region that hands over to nothing, such as a list with no items, ends its handoff with the reason `complete`. It ended early, as `restricted`, once its height reached zero.
- 0750126: With a high-contrast theme (forced colours), tables, charts and TextLoader no longer leave their placeholder visible behind the content.
- deb3cd3: Large charts and pages with many loaders
  
  - ChartLoader draws its whole line at any size. A large or very dense chart used to run out of marks partway across, or lose its line altogether and report `animation-failed`. It now spreads its marks out to fit.
  - About 40 charts and tables on one page draw on Canvas, up from about 10, and so do large ones on sharp screens. The rest are drawn as SVG elements, which takes much more work on every frame.
- fe96299: A load that starts while the last one is still handing over moves for four seconds of its own. It used to get only what was left of the last load's, so pressing Reload at that moment could show placeholders that stood still.
- e083efb: Loaders in dialogs, accordions and tabs
  
  - A loader in an accordion that grows from no height starts moving. It used to stay still, with a chart or a table showing its plain fallback.
  - A TextLoader in a dialog that zooms in keeps its marks at the size of the text. They used to stay at the size they had when the zoom began.
  - A chart or table in a dialog that zooms in goes back to drawing on Canvas once the zoom is over. It used to go on drawing SVG elements, which takes much more work on every frame.
- c893de5: A region that shows nothing while it loads now opens smoothly to its content, instead of moving the page in one step.
- 05ae60d: Export the `Rect` type from `dotquilt/chart` and `dotquilt/table`, for helpers that build bars and cells.
- 832db75: TableLoader on right-to-left pages and in forced colours
  
  - The placeholder mirrors with the table it stands in for: the first column is on the right, and each cell's marks start at its right edge. It used to keep the left-to-right layout, so wide and narrow columns changed sides when the data arrived.
  - Setting `columns` after the loader is created also updates the outline shown in forced colours. It used to keep the old columns.
- 6ff612d: Handoffs inside a scaled page or dialog
  
  - Skeletons, TypingDots and TableLoader hand over at the right place and size inside a CSS transform: an app that scales its canvas, or a dialog that is still zooming in when its data arrives. Their marks used to be scaled twice, so at half size they moved in a quarter of the space.
  - In Safari, a handoff that starts while a dialog is zooming in plays to its end. It used to stop at once and show the content without the animation.
- 4db4e95: TableLoader's server markup draws squares, dashes and custom marks. Before, it showed round dots until JavaScript loaded.
- 6e0e33e: TextLoader spells out amounts in more currencies
  
  - The character effect draws €, £, ¥ and ₹, and what `Intl.NumberFormat` puts around them: no-break spaces, the minus sign and the Swiss apostrophe. It also draws the en dash and °. An amount such as `48.120 €` used to show a plain field of marks instead. TableLoader cells accept the same characters.
- 02d9789: TextLoader in a dialog that zooms in
  
  - In Safari, a TextLoader that measured itself while its dialog was still zooming in could draw its marks up to a pixel off, or none at all. It now measures again when the zoom moved on in between.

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
