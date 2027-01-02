import type { AnimationSurface, Dot } from '../animations.js';
import type { ChartInput } from '../chart.js';
import { type Appearance, chartAppearance } from './chart-appearance.js';
import { chartBinding, chartFactory } from './chart-factory.js';
import { chartPainter } from './chart-field.js';
import { mix, smooth } from './chart-math.js';
import { columnShader } from './chart-shapes.js';
import { managedPainter } from './dense/managed-painter.js';
import { createDenseRunner as createRunner } from './dense/runner.js';
import { createHandoff } from './handoff.js';
import { handoff } from './marks.js';
import { clamp } from './math.js';
import type { HandoffFrame } from './paint.js';
import { createRevealEffect, revealValues } from './reveal-effect.js';
import { nativeSurface } from './surface.js';
import { createTargetTracker } from './target-tracker.js';

const geometry = (input: ChartInput) =>
  input.kind === 'bar' ? input.bars : input.points;
export interface MorphWipeOptions {
  readonly morphEnd: number;
  readonly wipeStart: number;
  readonly edge: number;
}
export interface Destination {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly opacity: number;
  /** Dashes that land on the line take its direction there. */
  readonly angle?: number;
  /** It crosses the line on its way, so it goes out and comes back. */
  readonly crosses?: boolean;
  /** How far its turn is from its own place: a bar's marks move together. */
  readonly turn?: number;
}
/** One column of a line's field: its brightest dot and its extent. */
interface Column {
  readonly crest: Dot;
  readonly top: number;
  readonly bottom: number;
  readonly rows: number;
}
/** The field's columns or rows, and how far one is from the next. */
function lattice(values: readonly number[]) {
  const sorted = [...new Set(values.map(Math.round))].sort((a, b) => a - b),
    first = sorted[0] ?? 0,
    last = sorted.at(-1) ?? 0;
  return {
    sorted,
    first,
    last,
    pitch: (last - first) / Math.max(1, sorted.length - 1),
  };
}
/** Which of `bars` bars stands over `x`. */
const slotOf = (x: number, width: number, bars: number) =>
  Math.min(bars - 1, Math.floor((x / Math.max(1, width)) * bars));
/** How many marks fit in `length`, out of `most`, as far apart as they wait. */
const fits = (length: number, pitch: number, most: number) =>
  clamp(Math.round(length / Math.max(1, pitch)), 1, Math.max(1, most));

/** Where each of the field's dots lands on the chart's line, bars or points. */
export function landings(
  surface: Pick<
    AnimationSurface<'chart'>,
    'input' | 'source' | 'width' | 'height'
  >,
  dashes = (Reflect.get(surface, chartAppearance) as Appearance | undefined)
    ?.mark === 'dash',
): readonly Destination[] {
  const input = surface.input,
    items = geometry(input),
    across = lattice(surface.source.map((d) => d.x)),
    down = lattice(surface.source.map((d) => d.y)),
    columns = input.kind === 'line' ? new Map<number, Column>() : undefined,
    // Each bar takes the columns that stand over its share of the width.
    slots =
      input.kind === 'bar'
        ? input.bars.map((_, i) =>
            across.sorted.filter(
              (x) => slotOf(x, surface.width, input.bars.length) === i,
            ),
          )
        : [];
  if (columns)
    for (const d of surface.source) {
      const key = Math.round(d.x),
        old = columns.get(key);
      columns.set(key, {
        crest: old && old.crest.opacity >= d.opacity ? old.crest : d,
        top: Math.min(old?.top ?? d.y, d.y),
        bottom: Math.max(old?.bottom ?? d.y, d.y),
        rows: (old?.rows ?? 0) + 1,
      });
    }

  return Object.freeze(
    surface.source.map((d, i) => {
      let x = d.x,
        y = d.y,
        size = d.size,
        opacity = d.opacity,
        angle = 0,
        crosses = false,
        turn = 0;
      // The chart cuts what crosses its edge, so a mark stays just inside.
      const reach = dashes ? size * 2.2 : size,
        within = (at: number) => clamp(at, reach, surface.width - reach);
      if (input.kind === 'line' && items.length) {
        // Sample the supplied path in its original order, including descending
        // or vertical segments. No sorting or invented data values.
        const position =
            // The first column lands on the line's start, the last on its end.
            clamp(
              across.last > across.first
                ? (d.x - across.first) / (across.last - across.first)
                : d.x / Math.max(1, surface.width),
            ) *
            (items.length - 1),
          cursor = Math.min(
            Math.floor(position),
            Math.max(0, items.length - 2),
          ),
          a = items[cursor],
          b = items[Math.min(cursor + 1, items.length - 1)];
        if (a && b) {
          x = within(mix(a.x, b.x, position - cursor));
          // Where the line is at that place, kept inside the edge or not.
          const along = clamp((x - a.x) / (b.x - a.x) || position - cursor),
            target = mix(a.y, b.y, along),
            column = columns?.get(Math.round(d.x));
          y = d.y + target - (column?.crest.y ?? d.y);
          // Where the line lies higher than the idle's, rows from above it
          // go on below the last one, so the field reaches the baseline.
          crosses = !!column && column.rows > 1 && y < target - 5.5;
          if (column && crosses)
            y +=
              ((column.bottom - column.top) * column.rows) / (column.rows - 1);
          if (Math.abs(y - target) < 5.5) {
            y = target;
            opacity = 0.95;
            if (dashes) angle = Math.atan2(b.y - a.y, b.x - a.x);
          } else if (y > target && y < input.baseline) {
            opacity =
              0.05 +
              clamp(1 - (y - target) / Math.max(1, input.baseline - target)) *
                0.22;
          } else opacity *= 0.03;
        }
      } else if (input.kind === 'bar' && input.bars.length) {
        const slot = slotOf(d.x, surface.width, input.bars.length),
          bar = input.bars[slot];
        if (bar) {
          turn = ((slot + 0.5) / input.bars.length) * surface.width - d.x;
          // Marks keep the distance they wait at: a short or narrow bar takes
          // fewer, from its foot and its middle, and the others fade.
          const own = slots[slot] ?? [],
            wide = fits(bar.width, across.pitch, own.length),
            high = fits(bar.height, down.pitch, down.sorted.length),
            column =
              own.indexOf(Math.round(d.x)) -
              Math.floor((own.length - wide) / 2),
            row = down.sorted.length - 1 - down.sorted.indexOf(Math.round(d.y));
          if (column < 0 || column >= wide || row >= high || bar.height < 1)
            opacity = 0;
          else {
            x = bar.x + ((column + 0.5) / wide) * bar.width;
            y = bar.y + (1 - (row + 0.5) / high) * bar.height;
            opacity = 0.18 + (0.6 * (row + 1)) / high;
          }
        }
      } else if (input.kind === 'scatter' && items.length) {
        const point = items[i % items.length];
        if (point) {
          x = point.x;
          y = point.y;
          opacity = i < items.length ? 0.85 : 0;
        }
      }
      // One that would go past the top or the bottom fades there.
      if (y < -1 || y > surface.height + 1) opacity = 0;
      x = within(x);
      y = clamp(y, size, surface.height - size);
      return Object.freeze({
        x,
        y,
        size,
        opacity,
        ...(angle ? { angle } : {}),
        ...(crosses ? { crosses } : {}),
        ...(turn ? { turn } : {}),
      });
    }),
  );
}
/**
 * The chart comes in behind a soft edge that leans like every other handoff's
 * (morph.ts), not a cut through its bars and labels.
 */
const softReveal: typeof createRevealEffect = (element, own, clip) =>
  createRevealEffect(element, own, clip, (opacity, translateY, front) => ({
    ...revealValues(opacity, translateY, front, false),
    ...(clip
      ? {
          maskImage: `linear-gradient(104deg,#000 calc(${front}*(100% + 40px) - 40px),#0000 calc(${front}*(100% + 40px)))`,
        }
      : {}),
  }));
const morphDefinition = /* @__PURE__ */ Object.freeze({
  id: 'dotquilt/chart/morph-wipe',
  family: 'chart' as const,
  phase: 'handoff' as const,
  handoff: createHandoff,
  painter: managedPainter,
  snapshot: nativeSurface,
  reveal: softReveal,
  targets: createTargetTracker,
  // design/SPEC.md: the field glides onto the line (~570 ms), then the line
  // draws in (~570 ms).
  duration: (surface: AnimationSurface<'chart'>) =>
    geometry(surface.input).length ? handoff.duration : 150,
  prepare: (surface: AnimationSurface<'chart'>) => landings(surface),
  draw({
    surface,
    options,
    prepared,
    progress: p,
    dot,
    reveal,
  }: HandoffFrame<
    'chart',
    MorphWipeOptions,
    readonly Destination[]
  >): undefined {
    if (!geometry(surface.input).length) {
      const q = smooth(p);
      for (const d of surface.source)
        dot({ ...d, opacity: d.opacity * (1 - q) });
      reveal({ opacity: q });
      return;
    }
    const front = smooth((p - options.wipeStart) / (1 - options.wipeStart));
    reveal({ opacity: 1, clipStart: front });
    for (let i = 0; i < surface.source.length; i++) {
      const d = surface.source[i],
        end = prepared[i];
      if (!d || !end) continue;
      const nx = (d.x + (end.turn ?? 0)) / Math.max(1, surface.width),
        q = smooth((p - nx * 0.35) / Math.max(0.1, options.morphEnd - 0.35)),
        x = mix(d.x, end.x, q),
        leave =
          p >= 1
            ? 0
            : front <= 0
              ? 1
              : clamp(
                  (x - front * surface.width + options.edge) / options.edge,
                );
      // Dashes turn from the idle's slope to the line's.
      const angle = mix(d.angle ?? 0, end.angle ?? 0, q);
      dot({
        x,
        y: mix(d.y, end.y, q),
        size: mix(d.size, end.size, q),
        opacity:
          mix(d.opacity, end.opacity, q) *
          leave *
          (end.crosses ? Math.abs(1 - 2 * q) : 1),
        tone: q > 0.3 ? 'accent' : d.tone,
        ...(angle ? { angle } : {}),
      });
    }
  },
});
export const morphFactory = /* @__PURE__ */ chartFactory<
  'handoff',
  MorphWipeOptions
>(morphDefinition, {
  morphEnd: [0.55, 0.55, 0.95],
  wipeStart: [0.48, 0.15, 0.6],
  edge: [40, 4, 80],
});
// What each variant draws while it waits: a ridge, bars or points. Optional
// recipes (dotquilt/animations/chart) use the same painter and scheduler.
const ridgeDefinition = /* @__PURE__ */ Object.freeze({
  id: 'dotquilt/chart/ridge',
  family: 'chart' as const,
  phase: 'idle' as const,
  runner: createRunner,
  snapshot: nativeSurface,
  draw: /* @__PURE__ */ chartPainter(),
});
export const ridgeFactory = /* @__PURE__ */ chartFactory<
  'idle',
  { amplitude: number; highlightWidth: number }
>(ridgeDefinition, {
  amplitude: [0.24, 0, 0.4],
  highlightWidth: [90, 20, 180],
});
export const defaultRidge = /* @__PURE__ */ chartBinding(ridgeDefinition, {
  amplitude: 0.24,
  highlightWidth: 90,
});
const columnsIdle = (kind: 'bar' | 'scatter', id: string, sway: number) =>
  chartBinding(
    Object.freeze({
      id,
      family: 'chart' as const,
      phase: 'idle' as const,
      runner: createRunner,
      snapshot: nativeSurface,
      draw: chartPainter(columnShader(kind)),
    }),
    { sway },
  );
export const defaultBars = /* @__PURE__ */ columnsIdle(
  'bar',
  'dotquilt/chart/bars',
  0.07,
);
export const defaultScatter = /* @__PURE__ */ columnsIdle(
  'scatter',
  'dotquilt/chart/scatter',
  0.045,
);
export const defaultMorphWipe = /* @__PURE__ */ chartBinding(morphDefinition, {
  morphEnd: 0.55,
  wipeStart: 0.48,
  edge: 40,
});
