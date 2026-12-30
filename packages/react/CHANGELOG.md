# @dotquilt/react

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
