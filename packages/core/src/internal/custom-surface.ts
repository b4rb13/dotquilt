/**
 * Puts a custom mark (dotquilt/marks) into the surfaces a loader paints with
 * CSS, or takes it out again. The shared rules in marks.ts size and colour it.
 */
import type { CustomMark } from './custom-marks.js';

let serial = 0;
/**
 * A pattern id no other piece of markup on the page uses. Ids are global in
 * light DOM: a duplicate would resolve to the first one, which may sit in a
 * hidden placeholder.
 */
export function patternId(prefix = 'dotquilt-mark'): string {
  serial += 1;
  return `${prefix}-${serial}`;
}

/**
 * Draws `mark` in each surface, or with `undefined` restores its dots. A
 * surface drawing a mark carries `data-mark` with its name; one that already
 * draws this mark is left alone (a definition never changes). A surface that
 * is itself an svg (a SkeletonText line) takes the tiles as its children and
 * the pitch as its font size; any other holds the mark's svg.
 */
export function paintSurfaces(
  surfaces: Iterable<Element>,
  mark: CustomMark | undefined,
): void {
  for (const surface of surfaces) {
    if (surface.getAttribute('data-mark') === (mark?.name ?? null)) continue;
    const svg = surface.localName === 'svg';
    if (!mark) {
      surface.removeAttribute('data-mark');
      if (svg) surface.removeAttribute('font-size');
      surface.replaceChildren();
      continue;
    }
    const tiles = mark.tiles(surface.ownerDocument, patternId());
    surface.setAttribute('data-mark', mark.name);
    if (svg) {
      surface.setAttribute('font-size', String(mark.pitch));
      surface.replaceChildren(...tiles.childNodes);
    } else surface.replaceChildren(tiles);
  }
}

/** Draws `mark` as each TypingDots dot, or with `undefined` restores the dots. */
export function paintDots(
  dots: Iterable<Element>,
  mark: CustomMark | undefined,
): void {
  for (const dot of dots) {
    if (dot.getAttribute('data-mark') === (mark?.name ?? null)) continue;
    if (mark) {
      dot.setAttribute('data-mark', mark.name);
      dot.replaceChildren(mark.single(dot.ownerDocument));
    } else {
      dot.removeAttribute('data-mark');
      dot.replaceChildren();
    }
  }
}
