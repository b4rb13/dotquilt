import type { Dot } from '../animations.js';
import type { Box } from './boxes.js';
import { markShapeOf } from './custom-marks.js';
import { type LocalBox, localBox } from './local-box.js';
import {
  dotRadius,
  glowColor,
  type MarkShape,
  markBox,
  markColor,
} from './marks.js';

/**
 * What a placeholder hands the region's morph (morph.ts): its marks as last
 * drawn, grouped into parts, in the region's coordinates. Skeletons and
 * TypingDots draw theirs with CSS, so the morph reads them from the page
 * (`skeletonParts`, `typingPart`) and they carry none of this code. Chart and
 * table paint theirs on a canvas, so they hand them over through
 * `[morphMarks]`.
 *
 * `Symbol.for`, like every symbol that modules share: a CDN such as esm.sh
 * can put a copy of this module in each file it serves, and the copies have
 * to agree.
 */
export const morphMarks: unique symbol = Symbol.for('dotquilt.morph-marks');
export interface MarkSource {
  [morphMarks](origin: LocalBox): readonly Part[];
}

export interface Seed {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly o: number;
  /** A built-in mark, or a custom one, which travels as its own shape. */
  readonly mark: MarkShape;
  readonly fill: string;
  readonly accent: string;
  /** Where a chart's mark lands on the real chart, when that is known. */
  readonly to?: Landing | undefined;
}
export interface Landing {
  readonly x: number;
  readonly y: number;
  readonly opacity: number;
  /** It crosses the chart's line on its way, so it goes out and comes back. */
  readonly crosses?: boolean;
  /** How far its turn is from its own place: a bar's marks move together. */
  readonly turn?: number;
}
export type Kind = 'row' | 'box' | 'round';
export interface Part {
  readonly kind: Kind;
  /** A thin block: a row of marks that may stand for a tag or a bar. */
  readonly block?: boolean;
  readonly box: Box;
  readonly seeds: readonly Seed[];
  /** Pitch and radius of the marks it lays out at its destination. */
  readonly pitch: number;
  readonly radius: number;
}

/** The marks' colours: the placeholder's own, or the defaults. */
export function colours(host: Element, css: CSSStyleDeclaration) {
  const own = css.getPropertyValue('--dotquilt-color').trim();
  const accent = css.getPropertyValue('--dotquilt-accent-color').trim();
  return {
    fill: own || markColor,
    accent: accent || glowColor,
    mark: markShapeOf(host),
  };
}

/** TypingDots: its dots unroll into the message's lines, at field size. */
export function typingPart(host: HTMLElement, origin: LocalBox): Part[] {
  const root = host.shadowRoot,
    win = host.ownerDocument.defaultView;
  if (!root || !win) return [];
  const look = colours(host, win.getComputedStyle(host));
  const unit = markBox(look.mark, dotRadius).height;
  const seeds = [...root.querySelectorAll<HTMLElement>('.dot')].flatMap(
    (dot) => {
      const box = localBox(dot, origin);
      if (!box.width || !box.height) return [];
      return [
        {
          x: box.left - origin.left + box.width / 2,
          y: box.top - origin.top + box.height / 2,
          r: (dotRadius * box.height) / unit,
          o: +win.getComputedStyle(dot).opacity || 0.3,
          ...look,
        },
      ];
    },
  );
  if (!seeds.length) return [];
  const xs = seeds.map((s) => s.x),
    ys = seeds.map((s) => s.y),
    x = Math.min(...xs),
    y = Math.min(...ys);
  return [
    {
      kind: 'row',
      box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, r: 0 },
      seeds,
      pitch: 9,
      radius: dotRadius,
    },
  ];
}

/**
 * A TableLoader: its painted marks, grouped into runs, one per cell (two rows
 * of marks that sit together), so each cell becomes the text in its place.
 */
export function denseParts(
  host: HTMLElement,
  origin: LocalBox,
  marks: readonly Dot[],
  landings: readonly Landing[] = [],
): Part[] {
  const win = host.ownerDocument.defaultView;
  if (!win || !marks.length) return [];
  const css = win.getComputedStyle(host),
    look = colours(host, css);
  const box = localBox(host, origin);
  // Its marks are painted inside its padding.
  const left =
      box.left - origin.left + host.clientLeft + parseFloat(css.paddingLeft),
    top = box.top - origin.top + host.clientTop + parseFloat(css.paddingTop);
  const seeds = marks.flatMap((mark, i): Seed[] => {
    // The glow is a second mark right after the one it lights. A bar's top is
    // teal too, and its only mark.
    const before = marks[i - 1];
    if (
      mark.opacity <= 0.02 ||
      (mark.tone === 'accent' && before?.x === mark.x && before.y === mark.y)
    )
      return [];
    const to = landings[i];
    return [
      {
        x: left + mark.x,
        y: top + mark.y,
        r: mark.size,
        o: mark.opacity,
        ...look,
        to: to && { ...to, x: left + to.x, y: top + to.y },
      },
    ];
  });
  if (!seeds.length) return [];
  // The pitch: the usual distance to the next mark along a row.
  const sorted = [...seeds].sort((a, b) => a.y - b.y || a.x - b.x);
  const steps = sorted
    .slice(1)
    .map((seed, i) => seed.x - (sorted[i] as Seed).x)
    .filter((step) => step > 0.5)
    .sort((a, b) => a - b);
  const pitch = steps[Math.floor(steps.length / 2)] ?? 9;
  // Bands of rows, then runs within a band split where marks stop.
  const bands: Seed[][] = [];
  for (const seed of sorted) {
    const band = bands.at(-1);
    const last = band?.at(-1);
    if (band && last && seed.y - last.y <= pitch * 1.5) band.push(seed);
    else bands.push([seed]);
  }
  const parts: Part[] = [];
  for (const band of bands) {
    const across = [...band].sort((a, b) => a.x - b.x);
    let run: Seed[] = [];
    const flush = () => {
      if (!run.length) return;
      const xs = run.map((seed) => seed.x),
        ys = run.map((seed) => seed.y),
        x = Math.min(...xs),
        y = Math.min(...ys);
      parts.push({
        kind: 'row',
        box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, r: 0 },
        seeds: run,
        pitch,
        radius: run[0]?.r ?? dotRadius,
      });
      run = [];
    };
    for (const seed of across) {
      const last = run.at(-1);
      if (last && seed.x - last.x > pitch * 2.2) flush();
      run.push(seed);
    }
    flush();
  }
  return parts;
}
