import * as Dotquilt from '@dotquilt/vue';
import { type Component, type FunctionalComponent, h } from 'vue';

// Your choices, once. A prop on one loader still wins.
const look = { mark: 'dash', pointerResponse: 'lift' };

function withLook<T extends Component>(loader: T): T {
  const Loader: FunctionalComponent = (_, { attrs, slots }) =>
    h(loader, { ...look, ...attrs }, slots);
  Loader.inheritAttrs = false;
  return Loader as unknown as T;
}

export const SkeletonText = withLook(Dotquilt.SkeletonText);
export const SkeletonBlock = withLook(Dotquilt.SkeletonBlock);

// The region has no marks of its own, so it stays as it is.
export { LoadingRegion } from '@dotquilt/vue';
