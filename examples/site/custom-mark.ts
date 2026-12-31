import { defineMark, type MarkDefinition } from 'dotquilt/marks';

/**
 * A wheel rim with five spokes, as one filled shape: the hub and the gaps
 * between the spokes are holes in it.
 */
export const wheel: MarkDefinition = {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0 -22ZM12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0 -17ZM12 9.1a2.9 2.9 0 1 1 0 5.8a2.9 2.9 0 1 1 0 -5.8ZM10.45 3.1L13.55 3.1L12.85 9.8L11.15 9.8ZM19.99 7.78L20.94 10.72L14.35 12.13L13.83 10.51ZM18.49 18.29L15.98 20.11L12.61 14.28L13.98 13.28ZM8.02 20.11L5.51 18.29L10.02 13.28L11.39 14.28ZM3.06 10.72L4.01 7.78L10.17 10.51L9.65 12.13Z',
  viewBox: '0 0 24 24',
};

// Define marks once, in a module that runs on the server and in the browser,
// before the loaders that use them.
export const rim = defineMark('rim', wheel);
/** The same rim, smaller and closer, for avatars and dense tables. */
export const rimSmall = defineMark('rim-sm', { ...wheel, size: 8, gap: 4 });
