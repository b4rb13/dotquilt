# Dotquilt

Skeleton loaders that hold the shape of your content while it loads, then hand over to it. Marks wait where your content will be. When the data arrives they travel to its real shape (each line's length, the image, the avatar), then the content wipes in as they leave, in about a second.

<a href="https://dotquilt.dev"><img src="https://raw.githubusercontent.com/b4rb13/dotquilt/main/.github/assets/hero-light.gif" alt="A shadcn/ui dashboard loading: its figures, revenue chart, team cards, invoice table and assistant reply take shape in small marks, then each hands over to the real content as its data arrives." width="100%"></a>

Native Web Components with no runtime dependencies, for any framework or none. For typed components with server rendering, see `@dotquilt/react`, `@dotquilt/vue`, `@dotquilt/svelte` and `@dotquilt/angular`.

> **Status:** alpha (0.x). The API may still change before 1.0.

## Install

```bash
npm install dotquilt
```

## Quick start

```html
<dotquilt-region state="pending" aria-label="Revenue">
  <dotquilt-skeleton-text slot="placeholder" lines="3"></dotquilt-skeleton-text>
  <p>Your content</p>
</dotquilt-region>

<script type="module">
  import { registerAll } from 'dotquilt/register-all';

  registerAll();
  const region = document.querySelector('dotquilt-region');
  const data = await fetch('/api/revenue').then((response) => response.json());
  // …render your content, then:
  region.update({ state: 'ready' });
</script>
```

No bundler? Import `https://esm.sh/dotquilt@0/register-all?bundle` instead of `dotquilt/register-all`.

Register only what a page uses to keep it small. Each component has its own entry, for example `dotquilt/skeleton` with `registerSkeletonBlock()`.

## Components

| Element | Entry | Use it for |
| --- | --- | --- |
| `<dotquilt-region>` | `/region` | Wraps content: shows a placeholder while pending, keeps content usable while refreshing, and hands over when ready |
| `<dotquilt-skeleton-block>`, `-line`, `-circle`, `-text` | `/skeleton` | Images, lines, avatars and paragraphs |
| `<dotquilt-text-loader>` | `/text` | Numbers and short labels that take shape in marks, then hand over |
| `<dotquilt-chart-loader>` | `/chart` | Line, bar and scatter charts: marks glide onto your real data |
| `<dotquilt-table-loader>` | `/table` | Tables: each cell's marks gather into its real text |
| `<dotquilt-typing-dots>` | `/typing` | A reply that is being written |

Animations live in `/animations/<family>` (for example `scan`, `cycle` and `morphWipe` for charts). Server rendering is in `/server` (`renderStatic`), and stylesheets are at `/styles/*.css` for strict CSP setups.

Besides dots, dashes and squares, the loaders can draw a mark of your own, such as your product's icon: define it once from SVG path data with `defineMark` from `/marks`, then name it in `mark`. TextLoader keeps the built-in marks. See [Custom marks](https://dotquilt.dev/docs/guides/custom-marks/).

While a placeholder waits, its marks can answer the mouse: set `pointer-response` to `lift`, `grow`, `part`, `gather`, `ripple` or `trail`. See [Hover effects](https://dotquilt.dev/docs/guides/hover-effects/).

## What it takes care of

- **Accessibility.** Pending content is inert and hidden from assistive technology. Focus is kept. Reduced motion stills every loader, and forced-colours mode shows a clear outline.
- **Server rendering.** Placeholders are in the first HTML, at your content's size, so nothing jumps when JavaScript arrives.
- **Strict CSP.** No inline style attributes. Allow the stylesheets with a nonce or hashes, or serve them as files.
- **Calm by design.** The idle motion stops after four seconds. `delay` and `min-display` keep fast loads from flickering.
- **Cleanup.** Listeners and observers are released when a loader leaves the page.

## With a coding assistant

Paste this into Claude Code, Codex, Cursor or another assistant, at the root of your project:

```text
Read https://dotquilt.dev/setup-prompt.md and follow it to add Dotquilt to this project.
```

It finds the places that wait for content, asks what to convert, and adds Dotquilt one place at a time. To move to a newer version, use `https://dotquilt.dev/upgrade-prompt.md` the same way, or read [Upgrading](https://dotquilt.dev/docs/upgrading/).

## Docs

Guides, every option and live examples are at [dotquilt.dev](https://dotquilt.dev). You can also try every loader in the [playground](https://dotquilt.dev/playground/).

## License

MIT
