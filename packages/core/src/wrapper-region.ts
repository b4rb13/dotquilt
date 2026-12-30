/**
 * The wrapper's LoadingRegion rules (see wrapper.ts, which re-exports them),
 * in a module of their own: a bundle that imports dotquilt/wrapper only for a
 * loader leaves them out.
 */
import { beforeDefinition } from './internal/wrapper-scope.js';

/** Marks the wrapper-owned element filling a region slot. */
export const wrapperSlot = 'data-dotquilt-wrapper-slot';
/** On a region host that has no placeholder to show. */
export const wrapperEmpty = 'data-dotquilt-wrapper-empty';

const region = beforeDefinition('dotquilt-region');
/**
 * A region's slots. While pending, the placeholder is in flow, with any
 * content below it, so the first HTML reserves its space (and without
 * JavaScript the content stays visible under it). The refresh cue lies over
 * the content.
 */
export const wrapperRegionStyles: readonly string[] = [
  `@layer base{${region}{display:flow-root;position:relative}}${region}[hidden]{display:none}${region}>[${wrapperSlot}]{position:absolute;inset:0;pointer-events:none}${region}[state=pending]>[slot=placeholder]{position:relative}${region}:not([state=pending])>[slot=placeholder],${region}:not([state=refreshing])>[slot=refresh-indicator]{display:none}${region}[state=pending][${wrapperEmpty}]::before{content:"";position:absolute;inset:0;min-height:1em;border:1px dotted currentColor}`,
];
