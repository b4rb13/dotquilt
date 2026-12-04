// Shared by the browser fixture and the Node-side specs; keep it DOM-free.
export const kinds = [
  'skeleton-block',
  'skeleton-line',
  'skeleton-circle',
  'skeleton-text',
  'typing-dots',
  'text-loader',
  'chart-loader',
  'table-loader',
  'region',
] as const;
export type Kind = (typeof kinds)[number];

/**
 * A custom mark for the specs (design/custom-marks.md): a wheel rim with five
 * spokes, cut out of one filled shape. The fixture page and the server-rendered
 * pages define it as `rim`.
 */
export const rim = {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0 -22ZM12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0 -17ZM12 9.1a2.9 2.9 0 1 1 0 5.8a2.9 2.9 0 1 1 0 -5.8ZM10.45 3.1L13.55 3.1L12.85 9.8L11.15 9.8ZM19.99 7.78L20.94 10.72L14.35 12.13L13.83 10.51ZM18.49 18.29L15.98 20.11L12.61 14.28L13.98 13.28ZM8.02 20.11L5.51 18.29L10.02 13.28L11.39 14.28ZM3.06 10.72L4.01 7.78L10.17 10.51L9.65 12.13Z',
  viewBox: '0 0 24 24',
} as const;

export type Owner = HTMLElement & {
  state: string;
  update(patch: Record<string, unknown>): void;
};
export interface Fixture {
  kind: Kind;
  /** The element that owns readiness: a region, or the TextLoader itself. */
  owner: Owner;
  /** The decorative element whose drawing must stay inside its own box. */
  decoration: HTMLElement;
  /** The application-owned content revealed when ready. */
  content: HTMLElement;
  events: { type: string; detail: unknown }[];
}
declare global {
  interface Window {
    e2e: Fixture;
  }
}
