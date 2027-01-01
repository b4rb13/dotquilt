---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

A TextLoader's value may sit inside inline elements, such as `<strong>`, `<code>`, a link or what your own `<Money>` component renders. Its characters take shape as plain text does, each at its own size, so cents can be smaller. Before, such a value only faded in. React's `TextLoader` accepts any children for this, where its type only allowed a string or a number. Icons and custom elements still crossfade.
