import type { LocalBox } from './local-box.js';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Corner radius in px. */
  readonly r: number;
  /** A line of text's line height in px, unless it is `normal`. */
  readonly lead?: number;
  /** The texts a line is made of, when they differ in size or stand apart. */
  readonly pieces?: readonly Box[];
  /** The words a line starts with. */
  readonly words?: string;
}
export const relative = (rect: LocalBox, origin: LocalBox, r = 0): Box => ({
  x: rect.left - origin.left,
  y: rect.top - origin.top,
  w: rect.width,
  h: rect.height,
  r,
});

/** Corner radius in px, from the first computed corner. */
export function radiusOf(
  css: CSSStyleDeclaration,
  w: number,
  h: number,
): number {
  const value = css.borderTopLeftRadius.split(/\s+/)[0] ?? '0';
  const n = parseFloat(value) || 0;
  return Math.min(
    Math.min(w, h) / 2,
    value.endsWith('%') ? (n / 100) * Math.min(w, h) : n,
  );
}
/** Whether a mark centred at (x, y) sits inside a rounded box. */
export function inside(box: Box, x: number, y: number, margin = 0): boolean {
  const dx = Math.max(0, Math.abs(x - box.x - box.w / 2) - (box.w / 2 - box.r));
  const dy = Math.max(0, Math.abs(y - box.y - box.h / 2) - (box.h / 2 - box.r));
  return (
    x >= box.x - margin &&
    x <= box.x + box.w + margin &&
    y >= box.y - margin &&
    y <= box.y + box.h + margin &&
    dx * dx + dy * dy <= (box.r + margin) ** 2
  );
}
/** A circle or a near-square with round corners, not a pill: an avatar or a dot. */
export const round = (box: Box): boolean =>
  box.r >= Math.min(box.w, box.h) / 2 - 1 &&
  Math.max(box.w, box.h) <= 1.3 * Math.min(box.w, box.h);
