// Vite serves the package's own stylesheets and gives you their addresses.
// `no-inline` keeps small ones as files too, which a strict policy needs.
import region from '@dotquilt/svelte/styles/region.css?url&no-inline';
import skeletonText from '@dotquilt/svelte/styles/skeleton-text.css?url&no-inline';

export const styles = {
  region: { mode: 'external', href: region },
  skeletonText: { mode: 'external', href: skeletonText },
} as const;
