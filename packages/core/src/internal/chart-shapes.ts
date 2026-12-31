import type { ChartShader, ChartStyle } from './chart-field.js';
import { noise } from './chart-math.js';
import { clamp } from './math.js';

// The two silhouettes a chart loader draws by its `variant` alone, shared with
// the optional `bars()`, `scatter()` and `cycle()` (chart-idle.ts).

/** The top of each bar, or the middle of each group of points. */
export function columnCrest(
  x: number,
  w: number,
  h: number,
  t: number,
  amplitude: number,
  columns: number,
): number {
  const column = Math.floor((x / w) * columns);
  return (
    h *
    (0.28 +
      0.25 * noise(column * 71, 0) +
      amplitude * 0.25 * Math.sin(t * 0.8 + column))
  );
}

/** Every mark is the same size (design/SPEC.md); shape comes from opacity. */
export function styleValues(
  out: ChartStyle,
  opacity: number,
  accent: number | boolean,
): ChartStyle {
  out[0] = opacity;
  out[1] = 1;
  out[2] = 0;
  out[3] = Number(accent);
  return out;
}

export function barsStyle(
  out: ChartStyle,
  x: number,
  w: number,
  c: number,
  n: number,
  distance: number,
  columns: number,
): ChartStyle {
  const cw = w / columns,
    column = clamp(((0.38 - Math.abs((x % cw) / cw - 0.5)) * cw) / 5),
    fill = clamp(distance / 7 + 0.5) * column;
  return styleValues(
    out,
    0.045 + fill * (0.23 + n * 0.16) + c * column * 0.3,
    c * column > 0.6,
  );
}

export function scatterStyle(
  out: ChartStyle,
  x: number,
  w: number,
  h: number,
  distance: number,
  columns: number,
  radius = 13,
  spread = 0.24,
): ChartStyle {
  const cw = w / columns,
    dx = (x % cw) - cw / 2,
    spot = Math.exp(-(dx * dx + distance * distance) / radius ** 2),
    satellite = Math.exp(-(dx * dx + (distance - h * spread) ** 2) / 85);
  return styleValues(out, 0.04 + spot * 0.75 + satellite * 0.3, spot > 0.65);
}

/** What `variant="bar"` and `variant="scatter"` draw while they wait. */
export const columnShader =
  (kind: 'bar' | 'scatter'): ChartShader =>
  (options, _time, _still, w, h, t, columns) => [
    (x) => columnCrest(x, w, h, t, (options.sway as number) * 4, columns),
    (x, base, c, n, distance) =>
      kind === 'bar'
        ? barsStyle(base, x, w, c, n, distance, columns)
        : scatterStyle(base, x, w, h, distance, columns),
    0,
  ];
