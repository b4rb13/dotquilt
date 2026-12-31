---
"dotquilt": minor
---

Pages written by a plain server work under a strict Content Security Policy, and no longer move when the script loads:

- Elements keep the style policy `renderStatic` rendered them with. With a nonce or an external stylesheet, they used to add blocked inline styles once they registered, so placeholders vanished or doubled in height.
- A server-rendered region is a block from the first paint, so its margins hold before the script runs.
- `renderStatic` takes `attributes` for any element (an `id`, a `class`, any option), and a region takes your own HTML as its `content` and `placeholder`. A chart takes `bars` and `target`.
