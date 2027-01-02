'use client';
import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export interface ChartCardProps {
  title: string;
  description?: string;
  /** The values to draw, oldest first. Leave them out while they load. */
  values?: readonly number[];
  /** The chart's height in pixels. */
  height?: number;
  /** Names the current request: a new name starts a new load. */
  cycle?: string | number;
}

/** The values as a line in a 320 × `height` drawing, with headroom on top. */
function pathFor(values: readonly number[], height: number) {
  const top = Math.max(...values, 0) * 1.15 || 1;
  const step = 320 / Math.max(1, values.length - 1);
  return values
    .map(
      (value, i) =>
        `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${(height - (value / top) * height).toFixed(1)}`,
    )
    .join(' ');
}

/**
 * A line chart card. While the values load, marks hold the chart's shape;
 * when they arrive, the marks glide onto the real line before it takes over.
 * https://dotquilt.dev/docs/components/chart-loader/
 */
export function ChartCard({
  title,
  description,
  values,
  height = 160,
  cycle,
}: ChartCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <LoadingRegion
          aria-label={title}
          state={values ? 'ready' : 'pending'}
          cycle={cycle}
          placeholder={<ChartLoader variant="line" style={{ height }} />}
        >
          {values ? (
            <svg
              viewBox={`0 0 320 ${height}`}
              preserveAspectRatio="none"
              style={{ display: 'block', width: '100%', height }}
              role="img"
              aria-label={title}
            >
              <path
                d={pathFor(values, height)}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
        </LoadingRegion>
      </CardContent>
    </Card>
  );
}
