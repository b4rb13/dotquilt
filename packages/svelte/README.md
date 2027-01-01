# Dotquilt for Svelte

Skeleton loaders for Svelte 5, from [Dotquilt](https://dotquilt.dev): placeholders that hold the shape of your content while it loads, then hand over to it. They are thin wrappers over the native Web Components in `dotquilt`. Server rendering is included, in SvelteKit or your own Svelte SSR: placeholders are in the first HTML at your content's size, and hydration leaves your content alone.

<a href="https://dotquilt.dev"><img src="https://raw.githubusercontent.com/b4rb13/dotquilt/main/.github/assets/hero-light.gif" alt="A shadcn/ui dashboard loading: its figures, revenue chart, team cards, invoice table and assistant reply take shape in small marks, then each hands over to the real content as its data arrives." width="100%"></a>

> **Status:** alpha (0.x). The API may still change before 1.0.

## Install

```bash
npm install @dotquilt/svelte dotquilt
```

`svelte` 5 is a peer dependency. No configuration is needed: the components register their elements themselves.

## Quick start

```svelte
<script lang="ts">
  import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';

  let { data }: { data: Revenue | null } = $props();
</script>

<LoadingRegion aria-label="Revenue" state={data ? 'ready' : 'pending'}>
  {#snippet placeholder()}
    <SkeletonText lines={3} />
  {/snippet}
  {#if data}
    <RevenueCard {data} />
  {/if}
</LoadingRegion>
```

Your app owns the request; the region only needs to know whether the data is `pending`, `refreshing` (content stays visible and usable) or `ready`. If another request can start before the last one is answered, set the state back to `pending` and give each request its own `cycle`: compare it to ignore a late answer. Use `delay` and `minDisplay` to keep fast loads from flickering.

## Components

| Component | Use it for |
| --- | --- |
| `AwaitRegion` | A `LoadingRegion` for a promise: `placeholder`, `children(answer)` and `failed(error)` snippets, with a handoff |
| `LoadingRegion` | Wraps content: the `placeholder` snippet while pending, a refresh cue (or your `refreshIndicator` snippet) while refreshing, a handoff when ready |
| `SkeletonBlock`, `SkeletonLine`, `SkeletonCircle`, `SkeletonText` | Images, lines, avatars and paragraphs |
| `TextLoader` | Numbers and short labels that take shape in marks, then hand over; its children are the value, and `mask` gives the placeholder its shape in the server HTML |
| `ChartLoader` | Line, bar and scatter charts; give it a `target` selector so marks glide onto your data |
| `TableLoader` | Tables: each cell's marks gather into its real text |
| `TypingDots` | A reply that is being written |

Props have the same names as the element options, typed from `dotquilt`. Events are callback props, `onHandoffStart`, `onHandoffEnd`, `onHandoffCancel` and `onLoaderError`, each with the native `CustomEvent`. `bind:element` gives you the native element.

Each component is also available from its own entry (for example `@dotquilt/svelte/region`), so a page loads only what it uses.

Every loader but `TextLoader` can draw a mark of your own, such as your product's icon: define it with `defineMark` from `dotquilt/marks` in a module that both your server and client code import, then pass its name as `mark`. See [Custom marks](https://dotquilt.dev/docs/guides/custom-marks/).

## Server rendering and hydration

- Render the same `state` on the server and in the first client render, so hydration matches.
- The elements register after mount, so they never change markup Svelte is hydrating.
- Without JavaScript, or if it fails, a pending region keeps its still placeholder, and content that came with the page stays visible and usable. Streamed content needs JavaScript to appear.

## Strict CSP

Choose a `stylePolicy` before the first render and pass it to every component:

- **`{ mode: 'inline' }`** (default) writes deterministic `<style>` elements. Allow them with CSP hashes.
- **`{ mode: 'inline', nonce }`** applies your request's nonce. SvelteKit's own nonce can't be read in a component, so there use an external stylesheet.
- **`{ mode: 'external', href }`** points at a stylesheet you serve. Copy it from `@dotquilt/svelte/styles/*.css`.

## With a coding assistant

Paste this into Claude Code, Codex, Cursor or another assistant, at the root of your project:

```text
Read https://dotquilt.dev/setup-prompt.md and follow it to add Dotquilt to this project.
```

It finds the places that wait for content, asks what to convert, and adds Dotquilt one place at a time. To move to a newer version, use `https://dotquilt.dev/upgrade-prompt.md` the same way, or read [Upgrading](https://dotquilt.dev/docs/upgrading/).

## Docs

Guides, every option and live examples are at [dotquilt.dev](https://dotquilt.dev).

## License

MIT
