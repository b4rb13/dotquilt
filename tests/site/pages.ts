// Every page of the site, for checks that run on all of them.
export const components = [
  'skeleton',
  'text-loader',
  'chart-loader',
  'table-loader',
  'typing-dots',
  'loading-region',
];
export const comparisons = [
  'react-loading-skeleton',
  'ngx-skeleton-loader',
  'boneyard',
];
const guides = [
  'react',
  'vue',
  'svelte',
  'angular',
  'html',
  'server-rendering',
  'csp',
  'custom-animations',
  'custom-marks',
  'motion',
  'skeleton-or-spinner',
];
export const pages = [
  '/',
  '/docs/',
  '/docs/installation/',
  '/docs/ai-setup/',
  '/docs/theming/',
  '/docs/stability/',
  '/docs/api/',
  '/docs/changelog/',
  '/license/',
  '/about/',
  '/contact/',
  '/privacy/',
  '/pricing/',
  '/examples/',
  '/playground/',
  '/articles/',
  '/articles/placeholders-that-hand-over/',
  ...components.map((name) => `/docs/components/${name}/`),
  ...guides.map((name) => `/docs/guides/${name}/`),
  ...comparisons.map((name) => `/docs/compare/${name}/`),
];
