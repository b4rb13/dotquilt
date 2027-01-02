import { inside, radiusOf, relative, round } from './boxes.js';
import { type LocalBox, localBox } from './local-box.js';
import { dotRadius, shapes, spareRow } from './marks.js';
import { clamp } from './math.js';
import { measureSurface } from './measure-surface.js';
import { colours, type Kind, type Part, type Seed } from './morph-marks.js';
import { pointerField } from './pointer.js';

/** How visible a surface is now: SkeletonText's lines also breathe as a group. */
export function opacityOf(surface: Element): number {
  const own = +getComputedStyle(surface).opacity || 0,
    group = surface.parentElement;
  return group ? own * (+getComputedStyle(group).opacity || 0) : own;
}
/** One of a skeleton's surfaces: its grid and the marks its stylesheet shows there. */
export interface SurfaceMarks {
  readonly surface: HTMLElement;
  /** Its place among the skeleton's surfaces, which the glow's copies share. */
  readonly index: number;
  readonly shape: ReturnType<typeof measureSurface>;
  /** Each mark, with the share of it the surface's edge leaves visible. */
  readonly seeds: readonly (Seed & { readonly cover: number })[];
  /**
   * Keeps a moved mark within the outline the marks have at rest. It takes at
   * most part of the way there, so rows don't pile up at the edge.
   */
  edge(from: Seed, x: number, y: number): readonly [number, number];
}

/** The share of its way to the edge a mark may be moved. */
const slack = 0.45;

/** A skeleton's marks, where its stylesheet draws them. */
export function skeletonSurfaces(
  host: HTMLElement,
  origin: LocalBox,
): SurfaceMarks[] {
  const root = host.shadowRoot,
    win = host.ownerDocument.defaultView;
  if (!root || !win) return [];
  const css = win.getComputedStyle(host),
    look = colours(host, css),
    own = localBox(host, origin),
    clip = relative(own, origin, radiusOf(css, own.width, own.height));
  const name = host.localName;
  const found: SurfaceMarks[] = [];
  const surfaces = [...root.querySelectorAll<HTMLElement>('.surface')].filter(
    (surface) => !surface.closest('.pulse'),
  );
  for (const [index, surface] of surfaces.entries()) {
    const shape = measureSurface(win, surface, origin);
    if (
      ![shape.width, shape.height, shape.columnStep, shape.rowStep].every(
        (n) => Number.isFinite(n) && n > 0,
      )
    )
      continue;
    const opacity = opacityOf(surface);
    const r = look.mark === 'dot' ? shape.size / 2 : dotRadius;
    const seeds: (Seed & { cover: number })[] = [];
    // A circle shows only its whole marks (wholeCircle in marks.ts), which a
    // clip leaves standing.
    const whole =
      name === 'dotquilt-skeleton-circle' &&
      own.width < 13 * shape.down &&
      !!win.CSS?.supports?.('width', 'round(down, 1cqmin, 1px)');
    const { dash } = shapes;
    const [reach, corner] =
      look.mark === 'dash'
        ? [dash.width / 2 - dash.radius, dash.radius]
        : [
            0,
            look.mark === 'dot'
              ? r
              : look.mark === 'square'
                ? 2.4
                : shape.across * 0.34,
          ];
    // Lines end on their last whole mark where CSS round() trims them.
    const end =
      (name === 'dotquilt-skeleton-line' ||
        name === 'dotquilt-skeleton-text') &&
      win.CSS?.supports?.('width', 'round(down, 1px, 1px)')
        ? Math.floor(shape.width / shape.columnStep + 1e-6) * shape.columnStep
        : Number.POSITIVE_INFINITY;
    // And a line of any height on its last whole row (lineRows).
    const bottom =
      name === 'dotquilt-skeleton-line'
        ? shape.height +
          spareRow[
            look.mark === 'dot' ||
            look.mark === 'square' ||
            look.mark === 'dash'
              ? look.mark
              : 'dot'
          ]
        : Infinity;
    const firstColumn = shape.columnOffset + shape.columnStep / 2,
      firstRow = shape.rowOffset + shape.rowStep / 2;
    for (
      let y = firstRow - shape.rowStep;
      // One row past what a handoff may move (ledger.ts), so that it can tell.
      y <= shape.height + r && seeds.length <= 4096;
      y += shape.rowStep
    )
      for (
        let x = firstColumn - shape.columnStep;
        x <= shape.width + r;
        x += shape.columnStep
      ) {
        // Marks the edge cuts in half keep their visible share.
        const cover =
          clamp((x + r) / (2 * r)) *
          clamp((shape.width - x + r) / (2 * r)) *
          clamp((y + r) / (2 * r)) *
          clamp((shape.height - y + r) / (2 * r));
        const px = shape.x + x,
          py = shape.y + y;
        if (
          cover < 0.35 ||
          x + shape.columnStep / 2 > end + 0.01 ||
          y + shape.rowStep / 2 > bottom + 0.01 ||
          (whole
            ? Math.hypot(
                Math.abs(px - clip.x - clip.w / 2) + reach,
                py - clip.y - clip.h / 2,
              ) >
              clip.w / 2 - corner + 0.1
            : !inside(clip, px, py, -r * 0.4))
        )
          continue;
        seeds.push({ x: px, y: py, r, o: opacity * cover, cover, ...look });
      }
    if (!seeds.length) continue;
    const xs = seeds.map((seed) => seed.x),
      ys = seeds.map((seed) => seed.y),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    const cx = clip.x + clip.w / 2,
      cy = clip.y + clip.h / 2,
      far = round(clip)
        ? Math.max(...seeds.map((seed) => Math.hypot(seed.x - cx, seed.y - cy)))
        : Number.POSITIVE_INFINITY;
    found.push({
      surface,
      index,
      shape,
      seeds,
      edge(from, x, y) {
        if (far < Number.POSITIVE_INFINITY) {
          const was = Math.hypot(from.x - cx, from.y - cy),
            d = Math.hypot(x - cx, y - cy),
            most = was + (far - was) * slack;
          return d > most
            ? [cx + ((x - cx) * most) / d, cy + ((y - cy) * most) / d]
            : [x, y];
        }
        const within = (to: number, at: number, low: number, high: number) =>
          clamp(to, at - (at - low) * slack, at + (high - at) * slack);
        return [within(x, from.x, x0, x1), within(y, from.y, y0, y1)];
      },
    });
  }
  return found;
}

/** A skeleton's marks as the morph's parts. */
export function skeletonParts(host: HTMLElement, origin: LocalBox): Part[] {
  const win = host.ownerDocument.defaultView;
  if (!win) return [];
  const own = localBox(host, origin),
    name = host.localName,
    clip = relative(
      own,
      origin,
      radiusOf(win.getComputedStyle(host), own.width, own.height),
    );
  const parts: Part[] = [];
  // Marks answering the pointer set off from where it moved them.
  const field = pointerField(host);
  const drawn = (seed: Seed): Seed => {
    if (!field) return seed;
    const { dot } = field.respond({
      x: seed.x - clip.x,
      y: seed.y - clip.y,
      size: seed.r,
      opacity: seed.o,
      tone: 'base',
    });
    return { ...seed, x: dot.x + clip.x, y: dot.y + clip.y, r: dot.size };
  };
  for (const { shape, seeds } of skeletonSurfaces(host, origin)) {
    const box = { x: shape.x, y: shape.y, w: shape.width, h: shape.height };
    const kind: Kind =
      name === 'dotquilt-skeleton-circle' || round(clip)
        ? 'round'
        : name === 'dotquilt-skeleton-block' &&
            shape.height > 2.5 * shape.rowStep
          ? 'box'
          : 'row';
    parts.push({
      kind,
      block: name === 'dotquilt-skeleton-block',
      // Safari paints a block a little inside its own box, on whole marks.
      box:
        name === 'dotquilt-skeleton-block' && kind !== 'round'
          ? { ...clip, r: 0 }
          : { ...box, r: kind === 'round' ? Math.min(box.w, box.h) / 2 : 0 },
      seeds: seeds.map(drawn),
      // A block spreads whole marks to its edges, and its next size anew.
      pitch: kind === 'box' ? shape.across : shape.columnStep,
      radius: seeds[0]?.r ?? dotRadius,
    });
  }
  return parts;
}
