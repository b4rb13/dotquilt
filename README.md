<div align="center">

<a href="https://dotquilt.dev">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <img src=".github/assets/logo-light.svg" alt="Dotquilt" width="56" height="56">
  </picture>
</a>

# Dotquilt

**Loading states that hand over.**<br>
Skeleton loaders that hold the shape of your content, then become it.

[Website](https://dotquilt.dev) · [Docs](https://dotquilt.dev/docs/) · [Components](https://dotquilt.dev/docs/components/skeleton/) · [Examples](https://dotquilt.dev/examples/) · [Playground](https://dotquilt.dev/playground/) · [Demo](https://demo.dotquilt.dev) · [Sponsor](https://github.com/sponsors/b4rb13)

[![npm: dotquilt](https://img.shields.io/npm/v/dotquilt?label=dotquilt&color=2f6f74)](https://www.npmjs.com/package/dotquilt)
[![npm: @dotquilt/react](https://img.shields.io/npm/v/@dotquilt/react?label=@dotquilt/react&color=2f6f74)](https://www.npmjs.com/package/@dotquilt/react)
[![npm: @dotquilt/vue](https://img.shields.io/npm/v/@dotquilt/vue?label=@dotquilt/vue&color=2f6f74)](https://www.npmjs.com/package/@dotquilt/vue)
[![npm: @dotquilt/svelte](https://img.shields.io/npm/v/@dotquilt/svelte?label=@dotquilt/svelte&color=2f6f74)](https://www.npmjs.com/package/@dotquilt/svelte)
[![npm: @dotquilt/angular](https://img.shields.io/npm/v/@dotquilt/angular?label=@dotquilt/angular&color=2f6f74)](https://www.npmjs.com/package/@dotquilt/angular)
[![Quality](https://github.com/b4rb13/dotquilt/actions/workflows/quality.yml/badge.svg)](https://github.com/b4rb13/dotquilt/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f74)](LICENSE)
![Web Components](https://img.shields.io/badge/web_components-native-1b2230)
![React 19](https://img.shields.io/badge/React-19-1b2230)
![Vue 3](https://img.shields.io/badge/Vue-3-1b2230)
![Svelte 5](https://img.shields.io/badge/Svelte-5-1b2230)
![Angular 22](https://img.shields.io/badge/Angular-22-1b2230)

</div>

<br>

<a href="https://dotquilt.dev">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-dark.gif">
    <img src=".github/assets/hero-light.gif" alt="A shadcn/ui dashboard loading: its figures, revenue chart, team cards, invoice table and assistant reply take shape in small marks, then each hands over to the real content as its data arrives." width="100%">
  </picture>
</a>

<br>

Dotquilt is a set of loading placeholders made of small marks. When your data arrives, the marks don't vanish: they travel to its real shape. Each skeleton line grows or shrinks to the length of your text, a number's marks take the shape of its digits, and a chart's marks glide onto your line. Then the content wipes in as they leave, in about a second.

- **Native Web Components** with no runtime dependencies, for any framework or none.
- **Packages for React 19, Vue 3, Svelte 5 and Angular 22,** with server rendering and clean hydration, each tested in a Next.js, Nuxt, SvelteKit or Angular SSR app.
- **Accessible by default.** Pending content is inert and hidden from screen readers, focus is kept, reduced motion swaps content in at once, and forced-colours mode shows a clear outline.
- **Calm.** The idle glow stops after four seconds. `delay` and `min-display` keep fast loads from flickering.
- **Strict CSP.** No inline style attributes: allow the stylesheets with a nonce or hashes, or serve them as files.
- **Only what you use.** Each component has its own entry point and registers itself on demand.

> [!NOTE]
> Dotquilt is in alpha (0.x): the API may still change before 1.0. [Stability and support](https://dotquilt.dev/docs/stability/) says what is tested, how versions change and what you keep if the project stops. Feedback and issues are very welcome.

## Install

```bash
npm install dotquilt
```

For React, Vue, Svelte or Angular, add its package:

```bash
npm install @dotquilt/react dotquilt     # or @dotquilt/vue, @dotquilt/svelte, @dotquilt/angular
```

## Quick start

Wrap the content that loads in a region, give it a placeholder in its shape, and set it ready when the data arrives.

```html
<dotquilt-region state="pending" aria-label="Revenue">
  <dotquilt-skeleton-text slot="placeholder" lines="3"></dotquilt-skeleton-text>
  <div id="revenue"></div>
</dotquilt-region>

<script type="module">
  import { registerLoadingRegion } from 'dotquilt/region';
  import { registerSkeletonText } from 'dotquilt/skeleton';

  registerLoadingRegion();
  registerSkeletonText();

  const region = document.querySelector('dotquilt-region');
  const data = await fetch('/api/revenue').then((response) => response.json());
  document.querySelector('#revenue').textContent = data.summary;
  region.update({ state: 'ready' });
</script>
```

The same in React:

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

Vue, Svelte and Angular work the same way; each [framework guide](https://dotquilt.dev/docs/guides/vue/) shows a complete, tested example.

Your app owns the request. The region only needs to know whether the data is `pending`, `refreshing` (the content stays visible and usable) or `ready`.

### With a coding assistant

Paste this into Claude Code, Codex, Cursor or another assistant, at the root of your project:

```text
Read https://dotquilt.dev/setup-prompt.md and follow it to add Dotquilt to this project.
```

It finds the places that wait for content, asks what to convert, and adds Dotquilt one place at a time. [What it does](https://dotquilt.dev/docs/ai-setup/)

## Components

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/family-dark.gif">
  <img src=".github/assets/family-light.gif" alt="Six loaders handing over one after another: a chart line, a revenue figure, a profile, a table, a reply and an activity feed." width="100%">
</picture>

| Component | Element | Use it for |
| --- | --- | --- |
| [LoadingRegion](https://dotquilt.dev/docs/components/loading-region/) | `<dotquilt-region>` | Wraps content: a placeholder while pending, a refresh cue while refreshing, a handoff when ready |
| [Skeleton](https://dotquilt.dev/docs/components/skeleton/) | `<dotquilt-skeleton-block>`, `-line`, `-circle`, `-text` | Images, lines, avatars and paragraphs |
| [TextLoader](https://dotquilt.dev/docs/components/text-loader/) | `<dotquilt-text-loader>` | Numbers and short labels that take shape in marks |
| [ChartLoader](https://dotquilt.dev/docs/components/chart-loader/) | `<dotquilt-chart-loader>` | Line, bar and scatter charts: marks glide onto your real data |
| [TableLoader](https://dotquilt.dev/docs/components/table-loader/) | `<dotquilt-table-loader>` | Tables: each cell's marks gather into its text |
| [TypingDots](https://dotquilt.dev/docs/components/typing-dots/) | `<dotquilt-typing-dots>` | A reply that is being written |

Every loader comes in dot, dash and square marks, in light and dark, themed with `--dotquilt-*` custom properties. Every loader but TextLoader can also draw [a mark of your own](https://dotquilt.dev/docs/guides/custom-marks/), such as your product's icon. Try the built-in marks in the [playground](https://dotquilt.dev/playground/).

## Guides

- **Start:** [Installation](https://dotquilt.dev/docs/installation/), [AI assistant setup](https://dotquilt.dev/docs/ai-setup/), [Theming](https://dotquilt.dev/docs/theming/), [Upgrading](https://dotquilt.dev/docs/upgrading/), [Stability and support](https://dotquilt.dev/docs/stability/)
- **Frameworks:** [React and Next.js](https://dotquilt.dev/docs/guides/react/), [Vue and Nuxt](https://dotquilt.dev/docs/guides/vue/), [Svelte and SvelteKit](https://dotquilt.dev/docs/guides/svelte/), [Angular](https://dotquilt.dev/docs/guides/angular/), [Astro](https://dotquilt.dev/docs/guides/astro/), [Plain HTML](https://dotquilt.dev/docs/guides/html/), [Preact, Solid, Lit and others](https://dotquilt.dev/docs/guides/other-frameworks/)
- **Recipes:** [Dashboards](https://dotquilt.dev/docs/guides/dashboard-loading/), [Search and lists](https://dotquilt.dev/docs/guides/search/), [Long lists](https://dotquilt.dev/docs/guides/long-lists/), [Images](https://dotquilt.dev/docs/guides/images/), [Calendars and boards](https://dotquilt.dev/docs/guides/calendars/), [Dialogs and drawers](https://dotquilt.dev/docs/guides/dialogs-and-drawers/), [Testing](https://dotquilt.dev/docs/guides/testing/)
- **With other libraries:** [Recharts](https://dotquilt.dev/docs/guides/recharts/), [Chart.js and ECharts](https://dotquilt.dev/docs/guides/chartjs/), [TanStack Table](https://dotquilt.dev/docs/guides/tanstack-table/), [React Router and TanStack Router](https://dotquilt.dev/docs/guides/react-router/), [Tailwind CSS](https://dotquilt.dev/docs/guides/tailwind/), [Material UI](https://dotquilt.dev/docs/guides/mui/), [UI SDK](https://dotquilt.dev/docs/guides/ui-sdk/)
- **Make it yours:** [Custom animations](https://dotquilt.dev/docs/guides/custom-animations/), [Custom marks](https://dotquilt.dev/docs/guides/custom-marks/), [Hover effects](https://dotquilt.dev/docs/guides/hover-effects/)
- **How it behaves:** [Troubleshooting](https://dotquilt.dev/docs/guides/troubleshooting/), [Server rendering](https://dotquilt.dev/docs/guides/server-rendering/), [Content Security Policy](https://dotquilt.dev/docs/guides/csp/), [Motion and accessibility](https://dotquilt.dev/docs/guides/motion/), [Skeleton loader or spinner?](https://dotquilt.dev/docs/guides/skeleton-or-spinner/)

## Examples

- [Examples gallery](https://dotquilt.dev/examples/): a dashboard and recipes for real product screens, each with its code.
- [`examples/next`](examples/next), [`examples/nuxt`](examples/nuxt), [`examples/sveltekit`](examples/sveltekit) and [`examples/angular`](examples/angular): the same small app in each framework, with server rendering, hydration and a client-side navigation, each tested in CI.
- [`examples/libraries`](examples/libraries): Recharts, Chart.js, ECharts and TanStack Table behind Dotquilt's loaders. The [Recharts](https://dotquilt.dev/docs/guides/recharts/), [Chart.js](https://dotquilt.dev/docs/guides/chartjs/) and [TanStack Table](https://dotquilt.dev/docs/guides/tanstack-table/) guides show its code.

## Repository

| Path | What it is |
| --- | --- |
| [`packages/core`](packages/core) | `dotquilt`: the native Web Components runtime, framework-free |
| [`packages/react`](packages/react) | `@dotquilt/react`: React 19 components, with server rendering |
| [`packages/vue`](packages/vue) | `@dotquilt/vue`: Vue 3 components, with server rendering |
| [`packages/svelte`](packages/svelte) | `@dotquilt/svelte`: Svelte 5 components, with server rendering |
| [`packages/angular`](packages/angular) | `@dotquilt/angular`: Angular 22 components, with server rendering |
| [`apps/site`](apps/site) | [dotquilt.dev](https://dotquilt.dev): docs, examples and the playground (Astro + Starlight) |
| [`examples`](examples) | Next.js, Nuxt, SvelteKit and Angular SSR examples |
| [`design`](design) | The design spec and tokens |

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests and how changes are made.

## License

[MIT](LICENSE)
