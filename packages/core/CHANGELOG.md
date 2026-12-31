# dotquilt

## 0.5.0

Released: 2026-12-31

### Minor Changes

- b3f4612: Loading figures are easier to read. In a TextLoader each character now changes about twice a second and cross-fades in 200 ms, so most of them are clear at any moment. Before, about half were two characters drawn over each other. An amount no longer starts with a zero while it loads, and a unit's letters keep still: `00 min` used to run through random letters after the number. For the earlier pace, pass `animations={{ idle: scramble({ changesPerSecond: 3.6 }) }}`.
- ec28a0c: New on ChartLoader: `target`, a CSS selector for the line, bars or points a chart library draws, such as `.recharts-line-curve`. The loader measures them itself, so there is no function to write, no ref, and it works in plain HTML. A selector that finds nothing in a drawn chart says so in the console.
- ec28a0c: `variant="bar"` and `variant="scatter"` now wait as bars and as points. Every variant used to show a line until you passed an animation.
- ec28a0c: New on ChartLoader: `bars`, how many bars (or groups of points) the placeholder draws. Give it your chart's own number and each bar becomes one of the real ones, instead of ten regrouping into six.
- ec28a0c: The drifting glow lights only the bars and points of those charts, and no longer the gaps between them.
- 07907b4: Mistakes show in the browser console. A wrong option, a region with no placeholder, a mark that isn't defined, a TextLoader with nothing to draw or two versions of Dotquilt on one page now warn once, with the value, the element and a link to the fix. Before, they only dispatched `dotquilt-error`, which still fires. A wrong `revealTargets`, such as a list of bare elements, warns too, where it threw or broke the handoff later.
- 1e06b7f: Five new hover effects. While a placeholder waits, its marks can answer the mouse with `pointer-response` (`pointerResponse` in React, Svelte and Angular):
  
  - `grow` swells the marks under the pointer.
  - `part` moves marks out of its way, and `gather` draws them in.
  - `ripple` sends rings out from where it moves.
  - `trail` keeps its path lit for a moment.
  
  `lift` stays as it was. Every effect works on skeletons, ChartLoader, TableLoader and TextLoader with any mark, and stays still for touch, reduced motion, pause and forced colours. The code loads only when a loader asks for an effect.
- 9cb90a2: SkeletonBlock follows an `aspect-ratio`, such as Tailwind's `aspect-video`, and fills `inset: 0` or a stretched cell. It used to stay one line tall unless you gave it a height, so an image's placeholder could show as a single row of marks. With nothing set it is still one line tall.
- f812408: Pages written by a plain server work under a strict Content Security Policy, and no longer move when the script loads:
  
  - Elements keep the style policy `renderStatic` rendered them with. With a nonce or an external stylesheet, they used to add blocked inline styles once they registered, so placeholders vanished or doubled in height.
  - A server-rendered region is a block from the first paint, so its margins hold before the script runs.
  - `renderStatic` takes `attributes` for any element (an `id`, a `class`, any option), and a region takes your own HTML as its `content` and `placeholder`. A chart takes `bars` and `target`.
- 04f7b2b: New on LoadingRegion and TextLoader: `refresh-effect="changes"` (`refreshEffect`) shows which values changed when a refresh lands. Each one shows as a short run of marks, and the new value comes in as they leave; everything else, down to a figure's first digits, stays still. It is off by default and loads only when an element asks for it.
- 04f7b2b: The row of marks above a refreshing region fades out when the refresh lands instead of vanishing.
- 2b6612d: TextLoader animates amounts on right-to-left pages. Hebrew, Arabic and Persian numbers wait as characters in the order they are read in, with Arabic and Persian digits, their separators and percent sign, and ₪. They used to show a plain field of marks.
- dd6db83: SkeletonText takes `fit="text"`: a placeholder of three lines is exactly as tall as three lines of the text around it, with no CSS of your own. A heading gets up to five rows of marks, as many as cover its letters, and keeps them while its text lands. It works in every package and in server HTML.
- dd6db83: Small avatars look round. A SkeletonCircle under 45 px was a square or a plus of dots; its dots now shrink with it. At 56 and 72 px it no longer comes to a point, and Safari no longer draws a hairline along its edge.
- dd6db83: A `--dotquilt-dot-size` set in `rem` or `em` keeps its size when a skeleton hands over. The dots used to shrink to almost nothing.
- dd6db83: A chart's placeholder ends on its last whole column and row of marks, in the browser and in server HTML. Its edges used to cut marks in half.
- 50ef33e: With `delay`, placeholders move on every load. From the second load on they stood still, and a chart showed an empty field of marks until its data arrived.
- 81a20ae: A chat reply that streams in shows its words as they arrive. The dots used to cover the text for most of a second while it grew underneath, and the bubble then opened at once. Now the bubble follows the text, and the handoff finishes about a quarter of a second after the second part arrives.
- 81a20ae: Cards beyond the placeholders show an avatar with initials as a circle of marks, not as a few marks where the letters are.
- 81a20ae: A loader below the fold keeps its idle motion for when someone scrolls to it. Its four seconds used to run out while nobody could see it.
- 07907b4: ChartLoader and TableLoader follow a theme that switches with `data-theme`, or with any other attribute of `<html>`. They kept the old colours until `refreshStyles` was called.
- 07907b4: Tables and charts hand over their marks when each entry comes from a CDN as a file of its own, such as `esm.sh/dotquilt/table`. The marks used to vanish there.
- 07907b4: The row of marks above a refreshing region sits 3 px above it instead of 6, so it no longer crosses a heading or button at an ordinary distance. Set `--dotquilt-refresh-gap: 6px` for the old place.
- 43e7af4: VS Code completes Dotquilt's HTML tags, attributes and their choices, with descriptions on hover: name `./node_modules/dotquilt/dist/vscode.html-custom-data.json` in the `html.customData` setting. JetBrains editors already did.

### Patch Changes

- SkeletonText keeps its lines on every load. In Chrome, after a few loads of the same region, only the passing glow showed and the resting marks were gone.
- c4c09bd: Sizes set with Tailwind 4 classes (`w-3/5`, `size-12`) hold from the server's first frame. They used to apply only once the loader's code had loaded, so placeholders changed size on the way. If you allow Dotquilt's styles by CSP hash, compute the hashes again.
- c4c09bd: When content is shorter than its placeholder, such as an error message, the marks without a place fade before the edge of the card reaches them.
- 1e06b7f: SkeletonText's lines are as visible during their idle motion as after it. They were drawn at about a third of their strength for the first four seconds.
- 1e06b7f: `pointer-response="lift"` goes on answering after the idle motion rests, and works on skeletons with a custom idle or when a preset asks for it.
- 1e06b7f: In Safari, the marks of a handoff start exactly where the placeholder's marks were at every width. They could be up to half a mark off.
- 16e4230: Angular: data that arrives on the server, such as an `httpResource()`, is `ready` in the server HTML. The placeholder used to cover it there until JavaScript ran.
- 16e4230: Component tests in jsdom work with no setup. They used to stop at "ResizeObserver is not a constructor".
- 16e4230: A click on a Retry button no longer leaves a black focus ring round the finished chart. After the keyboard the ring still shows.
- 16e4230: An avatar's marks stay round while it hands over. They used to pull into a diamond.
- 16e4230: Text at the far end of a row, such as a time in a notification, takes shape where it stands. Its dots used to cross the whole card from the title.
- 16e4230: Under a line chart that hands over, the dots fill the whole area down to the axis. They used to run out where the line is high.
- 7321ac3: Focus stays with the region when a Retry button in it disappears as the load begins. It used to fall back to the page.
- 7321ac3: When a list with avatars or images gives way to a message, such as "No one here yet", its rows fade in place. Their marks used to cross each other and spill onto what follows. Rows that a closing list would cut now fade before its edge reaches them.
- 7321ac3: `cycle` also takes a number, such as a page or a counter, and reads back as it was set. In TypeScript, `region.cycle` and an event's `detail.cycle` are now `string | number | undefined`.
- 96cc335: Handoffs keep their shape when placeholder and content differ in size.
  
  - When cards grow, each card's marks move with it, and a line shows once its card has room for it. Before, marks crossed borders and gaps on the way.
  - Text cut with an ellipsis gets one even set of marks, not two on top of each other.
  - In a grid of pictures with too many marks to move, the placeholder's pictures darken with everything else.
  - Padding on a `TableLoader` stays inside its width, so it can line up with a header above it. Two lines of a heading no longer read as one block of marks.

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
