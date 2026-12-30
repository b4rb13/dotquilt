# @dotquilt/angular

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

- Updated dependencies
  - dotquilt@0.2.1

## 0.2.0

Released: 2026-11-21

### Minor Changes

- f80d50f: New package: `@dotquilt/angular`, standalone Angular components for every loader, with server rendering. Each component's host is the native element. Placeholders are in the first HTML with Angular SSR and hydration keeps them, inputs and outputs are typed with strict templates and no `CUSTOM_ELEMENTS_SCHEMA`, and the styles use Angular's CSP nonce.

### Patch Changes

- Updated dependencies [f4205bf]
- Updated dependencies [de635bb]
  - dotquilt@0.2.0
