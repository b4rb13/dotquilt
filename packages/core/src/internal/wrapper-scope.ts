/**
 * The element while it's undefined or waiting for its stylesheet, at zero
 * specificity: the page's own classes win over these rules, as they do over
 * the element's shadow styles once it's defined. Shared by the wrapper's
 * modules (wrapper.ts, wrapper-region.ts).
 */
export const beforeDefinition = (tag: string): string =>
  `:where(${tag}:is(:not(:defined),:state(unstyled)))`;
