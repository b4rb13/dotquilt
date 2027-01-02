// @ts-check
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { codeThemes } from './src/code-theme.mjs';
import { tableLabels } from './src/table-labels.mjs';

export default defineConfig({
  // The production address: canonical links and the sitemap use it.
  site: 'https://dotquilt.dev',
  vite: {
    plugins: [tailwindcss()],
    // The docs show the SvelteKit example's code as text. Compiling it would
    // need a tsconfig that exists only once SvelteKit has run. The second
    // list is for React's plugin; `.js` is the default of the first.
    oxc: {
      exclude: [/\.js$/, /\/examples\/sveltekit\//],
      jsxRefreshExclude: [/\/examples\/sveltekit\//],
    },
    // The UI SDK guide's demo runs the registry's own block, which must share
    // this site's copies of these packages.
    resolve: {
      dedupe: ['@dotquilt/react', '@ui-sdk/core', '@ui-sdk/react', 'react'],
    },
    // Starlight's Tabs load satteri's native binary at render time. Bundled,
    // it can't find the binary under Bun's isolated installs, so keep it
    // external; the site depends on the same version Starlight resolves.
    // The same goes for resvg, which renders the social cards (src/lib/og.ts).
    ssr: { external: ['satteri', '@resvg/resvg-js'] },
  },
  integrations: [
    // The home page's first screens and the playground (shadcn/ui on UI SDK).
    react(),
    tableLabels(),
    starlight({
      title: 'Dotquilt',
      description:
        'Skeleton loaders made of dots, for React, Vue, Svelte, Angular and plain HTML: they hold the shape of your content, then hand over to it.',
      // Head tags Starlight doesn't add: each page's social card, a link to
      // its Markdown copy, and JSON-LD.
      routeMiddleware: './src/routeData.ts',
      // The icon as ICO and PNG beside Starlight's SVG, for apps that can't
      // show an SVG (src/lib/icons.ts). sizes="32x32" keeps browsers on the SVG.
      head: [
        // Text follows the phone's own text size where a browser can (Chrome).
        {
          tag: 'meta',
          attrs: { name: 'text-scale', content: 'scale' },
        },
        {
          tag: 'link',
          attrs: { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        },
        {
          tag: 'link',
          attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        },
        // The site's read-only endpoints for agents (RFC 9727; /openapi.json).
        {
          tag: 'link',
          attrs: { rel: 'api-catalog', href: '/.well-known/api-catalog' },
        },
      ],
      customCss: [
        // The fonts are served from the site itself (design/SPEC.md), so a
        // page makes no request to another origin and doesn't wait for one.
        '@fontsource-variable/inter/wght.css',
        '@fontsource-variable/geist-mono/wght.css',
        './src/styles/font-fallback.css',
        './src/styles/before-scripts.css',
        './src/styles/theme.css',
        './src/styles/demos.css',
        './src/styles/home.css',
      ],
      // A page's own `keywords` count as much as its title.
      pagefind: { ranking: { metaWeights: { title: 5, keywords: 5 } } },
      components: {
        // The homepage's first screen, and the large headline of other heroes.
        Hero: './src/components/home/Hero.astro',
        // Lets the home page run edge to edge.
        ContentPanel: './src/components/site/ContentPanel.astro',
        // Preloads the text fonts.
        Head: './src/components/site/Head.astro',
        // The brand and main links; and the site footer.
        Header: './src/components/site/Header.astro',
        Footer: './src/components/site/Footer.astro',
        // On docs pages, a "Copy page" button beside the title (Markdown).
        PageTitle: './src/components/site/PageTitle.astro',
        // Places to go in the search box while it has no results.
        Search: './src/components/site/Search.astro',
        // Dark until a visitor chooses.
        ThemeProvider: './src/components/site/ThemeProvider.astro',
      },
      expressiveCode: {
        themes: codeThemes,
        styleOverrides: {
          // Added and removed lines: a tint, not a block of colour.
          textMarkers: { backgroundOpacity: '28%' },
          codeBackground: 'var(--dq-code-bg)',
          codeFontFamily: 'var(--dq-font-mono)',
          uiFontFamily: 'var(--dq-font)',
          borderColor: 'var(--dq-line)',
          borderRadius: 'var(--dq-radius-md)',
          frames: {
            editorTabBarBackground: 'var(--dq-code-bg)',
            editorActiveTabBackground: 'var(--dq-code-bg)',
            terminalTitlebarBackground: 'var(--dq-code-bg)',
            terminalBackground: 'var(--dq-code-bg)',
            frameBoxShadowCssValue: 'none',
          },
        },
      },
      sidebar: [
        {
          label: 'Getting started',
          items: [
            { label: 'Introduction', slug: 'docs' },
            { label: 'Installation', slug: 'docs/installation' },
            { label: 'AI assistant setup', slug: 'docs/ai-setup' },
            { label: 'Theming', slug: 'docs/theming' },
            { label: 'Upgrading', slug: 'docs/upgrading' },
            { label: 'Stability and support', slug: 'docs/stability' },
          ],
        },
        {
          label: 'Components',
          items: [
            { label: 'Skeleton', slug: 'docs/components/skeleton' },
            { label: 'TextLoader', slug: 'docs/components/text-loader' },
            { label: 'ChartLoader', slug: 'docs/components/chart-loader' },
            { label: 'TableLoader', slug: 'docs/components/table-loader' },
            { label: 'TypingDots', slug: 'docs/components/typing-dots' },
            { label: 'LoadingRegion', slug: 'docs/components/loading-region' },
          ],
        },
        {
          label: 'Frameworks',
          items: [
            { label: 'React and Next.js', slug: 'docs/guides/react' },
            {
              label: 'React and TanStack Router',
              slug: 'docs/guides/react-router',
            },
            { label: 'Vue and Nuxt', slug: 'docs/guides/vue' },
            { label: 'Svelte and SvelteKit', slug: 'docs/guides/svelte' },
            { label: 'Angular', slug: 'docs/guides/angular' },
            { label: 'Astro', slug: 'docs/guides/astro' },
            { label: 'HTML, htmx, Turbo', slug: 'docs/guides/html' },
            {
              label: 'Preact, Solid, Lit, others',
              slug: 'docs/guides/other-frameworks',
            },
          ],
        },
        {
          label: 'Recipes',
          items: [
            {
              label: 'Dashboard loading states',
              slug: 'docs/guides/dashboard-loading',
            },
            { label: 'Search and lists', slug: 'docs/guides/search' },
            { label: 'Long lists', slug: 'docs/guides/long-lists' },
            { label: 'Images', slug: 'docs/guides/images' },
            { label: 'Calendars and boards', slug: 'docs/guides/calendars' },
            {
              label: 'Dialogs and drawers',
              slug: 'docs/guides/dialogs-and-drawers',
            },
            { label: 'Testing', slug: 'docs/guides/testing' },
            { label: 'Recharts', slug: 'docs/guides/recharts' },
            { label: 'Chart.js and ECharts', slug: 'docs/guides/chartjs' },
            { label: 'TanStack Table', slug: 'docs/guides/tanstack-table' },
            { label: 'Tailwind CSS', slug: 'docs/guides/tailwind' },
            { label: 'Material UI', slug: 'docs/guides/mui' },
            { label: 'UI SDK', slug: 'docs/guides/ui-sdk' },
          ],
        },
        {
          label: 'Customizing',
          items: [
            {
              label: 'Custom animations',
              slug: 'docs/guides/custom-animations',
            },
            { label: 'Custom marks', slug: 'docs/guides/custom-marks' },
            { label: 'Hover effects', slug: 'docs/guides/hover-effects' },
          ],
        },
        {
          label: 'Guides',
          items: [
            { label: 'Troubleshooting', slug: 'docs/guides/troubleshooting' },
            { label: 'Server rendering', slug: 'docs/guides/server-rendering' },
            { label: 'Content Security Policy', slug: 'docs/guides/csp' },
            { label: 'Motion and accessibility', slug: 'docs/guides/motion' },
            {
              // Short enough for one line when selected.
              label: 'Skeleton or spinner?',
              slug: 'docs/guides/skeleton-or-spinner',
            },
          ],
        },
        {
          label: 'Compare',
          items: [
            {
              label: 'react-loading-skeleton',
              slug: 'docs/compare/react-loading-skeleton',
            },
            {
              label: 'ngx-skeleton-loader',
              slug: 'docs/compare/ngx-skeleton-loader',
            },
            { label: 'boneyard', slug: 'docs/compare/boneyard' },
          ],
        },
        {
          label: 'Reference',
          // Generated from the element descriptions (src/lib/api-reference.ts).
          items: [
            { label: 'API reference', slug: 'docs/api' },
            // Generated from the packages' changelogs (src/lib/changelog.ts).
            { label: 'Changelog', slug: 'docs/changelog' },
          ],
        },
      ],
    }),
  ],
});
