/**
 * Dotquilt's shadcn registry, served at dotquilt.dev/r/ (see
 * https://ui.shadcn.com/docs/registry). `@dotquilt` is in shadcn's registry
 * directory, so `npx shadcn@latest add @dotquilt/<name>` installs an item.
 *
 * The block sources live in examples/dashboard/registry/dotquilt, next to
 * shadcn's own Card and Table, where they are type-checked, built and tested
 * (tests/dashboard). src/pages/r/ turns them into the registry's JSON.
 *
 * This module imports nothing from Astro, so scripts/registry.test.ts can
 * check it.
 */

import dashboardPackage from '../../../../examples/dashboard/package.json';
import reactPackage from '../../../../packages/react/package.json';

export const site = 'https://dotquilt.dev';

/** Where each item's source sits, relative to the repository root. */
export const sourceDir = 'examples/dashboard/registry/dotquilt';

/** The packages every item installs, from the version released with the site. */
const dependencies = [
  `@dotquilt/react@^${reactPackage.version}`,
  `dotquilt@^${reactPackage.version}`,
];

/** UI SDK, which the UI SDK block needs too, from the version it's tested on. */
const uiSdk = (['@ui-sdk/core', '@ui-sdk/react'] as const).map(
  (name) => `${name}@^${dashboardPackage.dependencies[name]}`,
);

/**
 * Dotquilt's colours from the shadcn theme, so the loaders follow its light,
 * dark and custom themes: the marks in the muted text colour, the glow in
 * the focus ring's colour.
 */
export const themeCss = {
  '@layer base': {
    ':root': {
      '--dotquilt-color': 'var(--muted-foreground)',
      '--dotquilt-accent-color': 'var(--ring)',
    },
  },
};

export interface RegistryItemSource {
  name: string;
  /** `registry:ui` lands in components/ui, in place of shadcn's own. */
  type: 'registry:block' | 'registry:component' | 'registry:ui';
  title: string;
  description: string;
  /** Packages it needs besides Dotquilt's own. */
  dependencies?: readonly string[];
  /** shadcn/ui items it builds on, such as `card`. */
  registryDependencies?: string[];
  /** Its source file in `sourceDir`, if it has one. */
  file?: string;
  /** The docs page it comes from. */
  docs: string;
}

export const registryItems: readonly RegistryItemSource[] = [
  {
    name: 'setup',
    type: 'registry:component',
    title: 'Dotquilt setup',
    description:
      "Installs Dotquilt's React components and takes its colours from your shadcn theme.",
    docs: '/docs/guides/react/',
  },
  {
    name: 'skeleton',
    type: 'registry:ui',
    title: 'Skeleton',
    description:
      "shadcn/ui's Skeleton, drawn in marks. It takes the same classes, so the skeletons you have stay as they are.",
    registryDependencies: ['utils'],
    file: 'skeleton.tsx',
    docs: '/docs/guides/react/#shadcnui',
  },
  {
    name: 'stat-card',
    type: 'registry:block',
    title: 'Stat card',
    description:
      'A KPI card whose figure takes shape in marks while it loads, then hands over to the real number.',
    registryDependencies: ['card'],
    file: 'stat-card.tsx',
    docs: '/docs/components/text-loader/',
  },
  {
    name: 'chart-card',
    type: 'registry:block',
    title: 'Chart card',
    description:
      'A line chart card whose marks glide onto the real line when the data arrives.',
    registryDependencies: ['card'],
    file: 'chart-card.tsx',
    docs: '/docs/components/chart-loader/',
  },
  {
    name: 'member-card',
    type: 'registry:block',
    title: 'Member card',
    description:
      "A profile card: an avatar and lines of marks that take the real text's shape and hand over.",
    registryDependencies: ['card'],
    file: 'member-card.tsx',
    docs: '/docs/components/skeleton/',
  },
  {
    name: 'data-table',
    type: 'registry:block',
    title: 'Data table',
    description:
      'A table whose rows are drawn in marks, column by column, until the real rows hand over.',
    registryDependencies: ['table'],
    file: 'data-table.tsx',
    docs: '/docs/components/table-loader/',
  },
  {
    name: 'chat-reply',
    type: 'registry:block',
    title: 'Chat reply',
    description:
      "An assistant's chat bubble: typing dots while it thinks, which unroll into the message.",
    file: 'chat-reply.tsx',
    docs: '/docs/components/typing-dots/',
  },
  {
    name: 'loading-region',
    type: 'registry:block',
    title: 'Loading region for UI SDK',
    description:
      'A loading region that UI SDK’s agent bridge can read: an agent sees that it is loading, waits for it, or reloads it.',
    dependencies: uiSdk,
    file: 'loading-region.tsx',
    docs: '/docs/guides/ui-sdk/',
  },
];

function common(item: RegistryItemSource) {
  return {
    name: item.name,
    type: item.type,
    title: item.title,
    description: item.description,
    dependencies: [...dependencies, ...(item.dependencies ?? [])],
    ...(item.registryDependencies
      ? { registryDependencies: item.registryDependencies }
      : {}),
    css: themeCss,
    docs: `Docs: ${site}${item.docs}`,
  };
}

const filePath = (file: string) => `${sourceDir}/${file}`;

const fileType = (item: RegistryItemSource) =>
  item.type === 'registry:ui' ? 'registry:ui' : 'registry:component';

/** `/r/registry.json`: every item, with its files' paths but not their contents. */
export function registryIndex() {
  return {
    $schema: 'https://ui.shadcn.com/schema/registry.json',
    name: 'dotquilt',
    homepage: site,
    items: registryItems.map((item) => ({
      ...common(item),
      files: item.file
        ? [{ path: filePath(item.file), type: fileType(item) }]
        : [],
    })),
  };
}

/** `/r/<name>.json`: one item, with its file's contents. */
export function registryItem(
  item: RegistryItemSource,
  read: (path: string) => string,
) {
  return {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    ...common(item),
    files: item.file
      ? [
          {
            path: filePath(item.file),
            type: fileType(item),
            content: read(filePath(item.file)),
          },
        ]
      : [],
  };
}
