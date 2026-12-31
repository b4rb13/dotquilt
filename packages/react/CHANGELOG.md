# @dotquilt/react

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
- 04f7b2b: New on LoadingRegion and TextLoader: `refresh-effect="changes"` (`refreshEffect`) shows which values changed when a refresh lands. Each one shows as a short run of marks, and the new value comes in as they leave; everything else, down to a figure's first digits, stays still. It is off by default and loads only when an element asks for it.
- 04f7b2b: The row of marks above a refreshing region fades out when the refresh lands instead of vanishing.
- dd6db83: SkeletonText takes `fit="text"`: a placeholder of three lines is exactly as tall as three lines of the text around it, with no CSS of your own. A heading gets up to five rows of marks, as many as cover its letters, and keeps them while its text lands. It works in every package and in server HTML.
- dd6db83: Small avatars look round. A SkeletonCircle under 45 px was a square or a plus of dots; its dots now shrink with it. At 56 and 72 px it no longer comes to a point, and Safari no longer draws a hairline along its edge.
- dd6db83: A `--dotquilt-dot-size` set in `rem` or `em` keeps its size when a skeleton hands over. The dots used to shrink to almost nothing.
- dd6db83: A chart's placeholder ends on its last whole column and row of marks, in the browser and in server HTML. Its edges used to cut marks in half.
- 50ef33e: With `delay`, placeholders move on every load. From the second load on they stood still, and a chart showed an empty field of marks until its data arrived.

### Patch Changes

- SkeletonText keeps its lines on every load. In Chrome, after a few loads of the same region, only the passing glow showed and the resting marks were gone.
- c4c09bd: Sizes set with Tailwind 4 classes (`w-3/5`, `size-12`) hold from the server's first frame. They used to apply only once the loader's code had loaded, so placeholders changed size on the way. If you allow Dotquilt's styles by CSP hash, compute the hashes again.
- c4c09bd: When content is shorter than its placeholder, such as an error message, the marks without a place fade before the edge of the card reaches them.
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
- Updated dependencies [b3f4612]
- Updated dependencies [ec28a0c]
- Updated dependencies [07907b4]
- Updated dependencies [c4c09bd]
- Updated dependencies [1e06b7f]
- Updated dependencies [1e06b7f]
- Updated dependencies [9cb90a2]
- Updated dependencies [f812408]
- Updated dependencies [04f7b2b]
- Updated dependencies [2b6612d]
- Updated dependencies [dd6db83]
- Updated dependencies [50ef33e]
- Updated dependencies [16e4230]
- Updated dependencies [81a20ae]
- Updated dependencies [07907b4]
- Updated dependencies [7321ac3]
- Updated dependencies [43e7af4]
- Updated dependencies [96cc335]
  - dotquilt@0.5.0

## 0.4.0

Released: 2026-12-30

### Minor Changes

- 4d38433: TableLoader's server markup draws dots where the live table draws them. It drew one solid bar in the middle of each column, so every bar jumped sideways and up when JavaScript took over. The dots follow `--dotquilt-dot-size` and `--dotquilt-dot-gap`, each column's kind, and the reading direction. Tables with more than 300 bars keep solid ones, now in the same places.

### Patch Changes

- 832db75: TableLoader on right-to-left pages and in forced colours
  
  - The placeholder mirrors with the table it stands in for: the first column is on the right, and each cell's marks start at its right edge. It used to keep the left-to-right layout, so wide and narrow columns changed sides when the data arrived.
  - Setting `columns` after the loader is created also updates the outline shown in forced colours. It used to keep the old columns.
- 4db4e95: TableLoader's server markup draws squares, dashes and custom marks. Before, it showed round dots until JavaScript loaded.
- Updated dependencies [9e39d9b]
- Updated dependencies [0750126]
- Updated dependencies [feb0d77]
- Updated dependencies [deb3cd3]
- Updated dependencies [fe96299]
- Updated dependencies [e083efb]
- Updated dependencies [c893de5]
- Updated dependencies [05ae60d]
- Updated dependencies [832db75]
- Updated dependencies [6ff612d]
- Updated dependencies [4d38433]
- Updated dependencies [e307707]
- Updated dependencies [4db4e95]
- Updated dependencies [6e0e33e]
- Updated dependencies [02d9789]
- Updated dependencies [a725f10]
  - dotquilt@0.4.0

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
- Updated dependencies [79d2445]
- Updated dependencies [d45dd79]
  - dotquilt@0.3.0

## 0.2.2

Released: 2026-11-30

### Patch Changes

- 2ceb996: The repository moved to [github.com/b4rb13/dotquilt](https://github.com/b4rb13/dotquilt); the old address redirects. The package descriptions and READMEs now open with what Dotquilt is: skeleton loaders that hold the shape of your content while it loads, then hand over to it. No code changes.
- Updated dependencies [2ceb996]
  - dotquilt@0.2.2

## 0.2.1

Released: 2026-11-26

### Patch Changes

- efc0c00: Server-rendered loaders keep their layout until the elements register:
  
  - Your own classes now win over the static styles, as they do once the element is defined. The static rules matched the element at a higher specificity than a class, so a `SkeletonCircle` or `TextLoader` sized by a class (`.avatar { width: 48px }`) drew at its default size in the server HTML, then jumped when the element registered.
  - A pending `LoadingRegion` reserves its placeholder's space. The placeholder lay over the content, so a region whose content was still empty, or an empty list, was only as tall as that content (often 0 px) until the element registered. The placeholder is now in flow, with any content below it, as the server rendering guide describes.
- Updated dependencies
  - dotquilt@0.2.1

## 0.2.0

Released: 2026-11-21

### Patch Changes

- Updated dependencies [f4205bf]
- Updated dependencies [de635bb]
  - dotquilt@0.2.0

## 0.1.2

Released: 2026-11-20

### Patch Changes

- 6f01d44: `DotquiltStyle` accepts `--dotquilt-refresh-gap`, the distance between a refreshing region's top edge and its row of marks, as the theming and LoadingRegion docs describe.
- Updated dependencies [51f4f5c]
- Updated dependencies [4bf062a]
- Updated dependencies [e0ba90e]
  - dotquilt@0.1.2

## 0.1.1

Released: 2026-11-20

### Patch Changes

- ca484b4: Chart handoffs keep their marks at full strength while they land on the line. A region with a chart placeholder used to fade its whole placeholder layer across the handoff, so the marks reached the line at half strength or less; now the layer holds until the chart's own marks have left, and lets go only in the last tenth of the handoff.
- Updated dependencies [ca484b4]
  - dotquilt@0.1.1

## 0.1.0

Released: 2026-11-20

### Minor Changes

- c7dd5a8: First alpha: dot-based loading placeholders that hold the shape of your content, then hand over to it.
  
  - **Nine components**: SkeletonBlock, SkeletonLine, SkeletonCircle and SkeletonText, TextLoader, ChartLoader, TableLoader, TypingDots and LoadingRegion. They are native Web Components with no runtime dependencies, plus React 19 components with server rendering.
  - **The handoff**: when the data arrives, the marks take your content's real shape (each line's length, the image, the avatar, the chart's line, a number's digits). Then the content wipes in as they leave, in about a second.
  - **Calm by default**: the idle glow stops after four seconds. Reduced motion, a pause and forced colours are respected.
  - **Dot, square and dash marks**, in light and dark, themed with `--dotquilt-*` custom properties.
  - **For real apps**: `delay` and `min-display` against flicker, a refresh cue that keeps content usable, opt-in pointer lift, strict CSP (a nonce, hashes or external stylesheets) and an entry per component.

### Patch Changes

- Updated dependencies [c7dd5a8]
  - dotquilt@0.1.0
