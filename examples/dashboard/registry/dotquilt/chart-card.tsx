'use client';
import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import type { Point, TargetProvider } from 'dotquilt/chart';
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
  /** Names the current request, so a stale answer can't settle a newer one. */
  cycle?: string;
}

/** Each value's place in a `width` × `height` chart, with headroom on top. */
function pointsFor(
  values: readonly number[],
  width: number,
  height: number,
): Point[] {
  const top = Math.max(...values, 0) * 1.15 || 1;
  return values.map((value, i) => ({
    x: (i / Math.max(1, values.length - 1)) * width,
    y: height - (value / top) * height,
  }));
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
  // Where the marks land: the real line, at the size the chart is drawn.
  const target: TargetProvider = (size) =>
    values
      ? {
          kind: 'line',
          points: pointsFor(values, size.width, size.height),
          baseline: size.height,
        }
      : null;
  const path = values
    ? pointsFor(values, 320, height)
        .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
        .join(' ')
    : '';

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
          placeholder={
            <ChartLoader
              variant="line"
              targetProvider={target}
              style={{ height }}
            />
          }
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
                d={path}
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
