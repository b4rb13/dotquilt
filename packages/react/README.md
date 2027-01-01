# Dotquilt for React

Skeleton loaders for React 19, from [Dotquilt](https://dotquilt.dev): placeholders that hold the shape of your content while it loads, then hand over to it. They are thin wrappers over the native Web Components in `dotquilt`. Server rendering is included: placeholders are in the first HTML at your content's size, and hydration keeps your content and focus.

<a href="https://dotquilt.dev"><img src="https://raw.githubusercontent.com/b4rb13/dotquilt/main/.github/assets/hero-light.gif" alt="A shadcn/ui dashboard loading: its figures, revenue chart, team cards, invoice table and assistant reply take shape in small marks, then each hands over to the real content as its data arrives." width="100%"></a>

> **Status:** alpha (0.x). The API may still change before 1.0.

## Install

```bash
npm install @dotquilt/react dotquilt
```

`react` and `react-dom` 19 are peer dependencies.

## Quick start

```tsx
'use client';
import { LoadingRegion, SkeletonText } from '@dotquilt/react';

export function Summary({ data }: { data: Revenue | null }) {
  return (
    <LoadingRegion
      aria-label="Revenue"
      state={data ? 'ready' : 'pending'}
      placeholder={<SkeletonText lines={3} />}
    >
      {data && <RevenueCard data={data} />}
    </LoadingRegion>
  );
}
```

Your app owns the request; the region only needs to know whether the data is `pending`, `refreshing` (content stays visible and usable) or `ready`. If another request can start before the last one is answered, set the state back to `pending` and give each request its own `cycle`: compare it to ignore a late answer. Use `delay` and `minDisplay` to keep fast loads from flickering.

## Components

| Component | Use it for |
| --- | --- |
| `LoadingRegion` | Wraps content: a placeholder while pending, a refresh cue while refreshing, a handoff when ready |
| `SuspenseRegion` | The same for content that suspends: `use()`, a router's `<Await>`, a streamed Server Component |
| `SkeletonBlock`, `SkeletonLine`, `SkeletonCircle`, `SkeletonText` | Images, lines, avatars and paragraphs |
| `TextLoader` | Numbers and short labels that take shape in marks, then hand over |
| `ChartLoader` | Line, bar and scatter charts; give it a `target` selector so marks glide onto your data |
| `TableLoader` | Tables: each cell's marks gather into its real text |
| `TypingDots` | A reply that is being written |

Each component is also available from its own entry (for example `@dotquilt/react/region`), so a page loads only what it uses. Animations come from `dotquilt/animations/<family>` and are passed as `animations={{ idle: scan() }}`.

Every loader but `TextLoader` can draw a mark of your own, such as your product's icon: define it with `defineMark` from `dotquilt/marks` in a module that both your server and client code import (in the Next.js App Router, a `'use client'` module), then pass its name as `mark`. See [Custom marks](https://dotquilt.dev/docs/guides/custom-marks/).

## Server rendering and hydration

- Render the same `state` on the server and in the first client render, so hydration matches.
- Without JavaScript, or if it fails, a pending region keeps its still placeholder, and content that came with the page stays visible and usable. Streamed content needs JavaScript to appear. To hide pending content instead, render it with `hidden` and `inert` yourself.
- **Next.js App Router:** import your client component from a server component as usual; don't turn off SSR. Keep custom animations, refs, callbacks and reveal targets in client code, because they can't cross the server boundary.

## Strict CSP

Choose a `stylePolicy` before the first render and pass it to every component:

- **`{ mode: 'inline' }`** (default) writes deterministic `<style>` elements. Allow them with CSP hashes of the exported strings in `@dotquilt/react/server` and `dotquilt/server`.
- **`{ mode: 'inline', nonce }`** applies your request's nonce. Keep the document's nonce for the whole visit, including client navigations.
- **`{ mode: 'external', href }`** points at a stylesheet you serve. Copy it from `@dotquilt/react/styles/*.css`.

Dotquilt never writes inline `style` attributes. With `style-src-attr 'none'`, theme it with classes and the `--dotquilt-*` custom properties in your own CSS.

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
