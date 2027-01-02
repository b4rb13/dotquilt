import type { BarElement, BarProps, Chart } from 'chart.js';
import type { TargetProvider } from 'dotquilt/chart';

type Target = ReturnType<TargetProvider>;

/** Where Chart.js drew its first line. */
export function lineTarget(chart: Chart<'line'> | null | undefined): Target {
  const points = chart?.getDatasetMeta(0).data;
  if (!points?.length) return null;
  return {
    kind: 'line',
    points: points.map(({ x, y }) => ({ x, y })),
    baseline: chart?.chartArea.bottom ?? 0,
  };
}

/** Where Chart.js drew its upright bars. */
export function barTarget(chart: Chart<'bar'> | null | undefined): Target {
  const bars = chart?.getDatasetMeta(0).data as
    | (BarElement & BarProps)[]
    | undefined;
  if (!bars?.length) return null;
  return {
    kind: 'bar',
    bars: bars.map(({ x, y, width, base }) => ({
      x: x - width / 2,
      y: Math.min(y, base),
      width,
      height: Math.abs(base - y),
    })),
    baseline: chart?.chartArea.bottom ?? 0,
  };
}
