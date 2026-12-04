/**
 * Marks an app defines with `defineMark` (dotquilt/marks, design/custom-marks.md).
 * The elements only look a name up here. A definition draws itself, so the
 * drawing code loads with dotquilt/marks and never with an app that doesn't
 * define a mark.
 */
import { type MarkShape, markOf } from './marks.js';

export interface CustomMark {
  readonly name: string;
  /** The square box one mark is fitted into, in px. */
  readonly size: number;
  /** The space between neighbouring marks, in px. */
  readonly gap: number;
  /** The distance between mark centres, across and down: `size + gap`. */
  readonly pitch: number;
  /** SVG path data, drawn in one colour. */
  readonly path: string;
  readonly fillRule: 'nonzero' | 'evenodd';
  /**
   * An SVG `transform` that draws the path centred on (x, y), `scale` times
   * its size and turned by `angle` radians.
   */
  transform(x: number, y: number, scale: number, angle?: number): string;
  /** The path's `transform` in one tile, centred in it. */
  readonly tileTransform: string;
  /** The path's `transform` in one mark's `size` square, centred in it. */
  readonly singleTransform: string;
  /**
   * Fills the mark on a canvas, centred on (x, y), `scale` times its size and
   * turned by `angle` radians. It changes the context's transform; the caller
   * restores it.
   */
  paint(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    angle: number,
  ): void;
  /**
   * An svg that shows whole marks from its top left corner, one per tile: a
   * `<pattern>` with this id and a rect it fills. It carries the pitch as its
   * font size, which the shared rules size it by.
   */
  tiles(document: Document, id: string): SVGSVGElement;
  /** `tiles` as markup, for server output. */
  tilesMarkup(id: string): string;
  /**
   * The tiles' content without their svg, for server output where an svg is
   * itself the surface (a SkeletonText line, which carries the pitch as its
   * font size).
   */
  patternMarkup(id: string): string;
  /**
   * One mark, `size` px square, as an svg (TypingDots). It carries the gap as
   * its font size, which the shared rules space the marks by.
   */
  single(document: Document): SVGSVGElement;
  /** `single` as markup. */
  singleMarkup(): string;
}

const defined = new Map<string, CustomMark>();
const listeners = new Set<(name: string) => void>();

/** The mark defined under `name`, if any. */
export function customMark(
  name: string | null | undefined,
): CustomMark | undefined {
  return name ? defined.get(name) : undefined;
}

/** The host's mark: a defined custom one, or a built-in one (a missing or unknown name draws dots). */
export function markShapeOf(host: Element): MarkShape {
  return customMark(host.getAttribute('mark')) ?? markOf(host);
}

/** Adds a definition and tells loaders already using its name. */
export function addCustomMark(mark: CustomMark): void {
  defined.set(mark.name, mark);
  for (const listener of [...listeners]) listener(mark.name);
}

/** Calls `listener` with each name defined from now on; returns the unsubscribe. */
export function watchCustomMarks(listener: (name: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
