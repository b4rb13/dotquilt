---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

Custom marks: draw a mark of your own, such as your product's icon, from SVG path data. Define it once with `defineMark` from `dotquilt/marks`, then name it in any loader's `mark` option, the same way as `dot`, `square` or `dash`:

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
