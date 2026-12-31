import * as Dotquilt from '@dotquilt/react';
import type { ComponentProps } from 'react';

// Your choices, once. A prop on one loader still wins.
const look = { mark: 'dash', pointerResponse: 'lift' } as const;

export const SkeletonText = (
  props: ComponentProps<typeof Dotquilt.SkeletonText>,
) => <Dotquilt.SkeletonText {...look} {...props} />;

export const SkeletonBlock = (
  props: ComponentProps<typeof Dotquilt.SkeletonBlock>,
) => <Dotquilt.SkeletonBlock {...look} {...props} />;

// The region has no marks of its own, so it stays as it is.
export { LoadingRegion } from '@dotquilt/react';
