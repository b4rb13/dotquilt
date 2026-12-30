'use client';
import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { bars } from 'dotquilt/animations/chart';
import { useEffect, useRef, useState } from 'react';
import { Bar, BarChart, Line, LineChart, XAxis } from 'recharts';
import { type ChartConfig, ChartContainer } from '@/components/ui/chart';
import { barTarget, lineTarget } from '@/lib/svg-target';
import { buttonClass } from '../theme-toggle';

interface Month {
  month: string;
  revenue: number;
}

export const months: readonly Month[] = [
  { month: 'Jan', revenue: 18 },
  { month: 'Feb', revenue: 26 },
  { month: 'Mar', revenue: 22 },
  { month: 'Apr', revenue: 35 },
  { month: 'May', revenue: 31 },
  { month: 'Jun', revenue: 48 },
];

const config = {
  revenue: { label: 'Revenue', color: 'var(--chart-2)' },
} satisfies ChartConfig;

// Bars while it waits. The default is a line, for every variant.
const animations = { idle: bars() };

export interface RevenueProps {
  data?: readonly Month[] | undefined;
  mark?: 'dot' | 'dash' | 'square';
  timing?: { duration: number } | undefined;
  cycle?: string;
}

export function RevenueBars({ data, mark, timing, cycle }: RevenueProps) {
  const chart = useRef<HTMLDivElement>(null);
  return (
    <LoadingRegion
      aria-label="Revenue bars"
      timing={timing}
      cycle={cycle}
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          variant="bar"
          mark={mark}
          animations={animations}
          targetProvider={barTarget(
            () => chart.current,
            '.recharts-bar-rectangle path',
          )}
          style={{ height: 240 }}
        />
      }
    >
      <div ref={chart} style={{ height: 240 }}>
        {data ? (
          <ChartContainer
            config={config}
            style={{ width: '100%', height: '100%' }}
          >
            <BarChart data={data}>
              <XAxis dataKey="month" />
              <Bar
                dataKey="revenue"
                fill="var(--color-revenue)"
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
        ) : null}
      </div>
    </LoadingRegion>
  );
}

export function RevenueLine({ data, mark, timing, cycle }: RevenueProps) {
  const chart = useRef<HTMLDivElement>(null);
  return (
    <LoadingRegion
      aria-label="Revenue line"
      timing={timing}
      cycle={cycle}
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          mark={mark}
          targetProvider={lineTarget(
            () => chart.current,
            '.recharts-line-curve',
          )}
          style={{ height: 240 }}
        />
      }
    >
      <div ref={chart} style={{ height: 240 }}>
        {data ? (
          <ChartContainer
            config={config}
            style={{ width: '100%', height: '100%' }}
          >
            <LineChart data={data}>
              <XAxis dataKey="month" />
              <Line
                dataKey="revenue"
                type="monotone"
                stroke="var(--color-revenue)"
                isAnimationActive={false}
              />
            </LineChart>
          </ChartContainer>
        ) : null}
      </div>
    </LoadingRegion>
  );
}

export function Charts() {
  // As if from an API: the answer comes a moment after each load starts.
  const [load, setLoad] = useState(0);
  const [data, setData] = useState<readonly Month[]>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `load` starts a new request
  useEffect(() => {
    setData(undefined);
    const answer = setTimeout(() => setData(months), 1500);
    return () => clearTimeout(answer);
  }, [load]);
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="font-semibold text-2xl">Revenue</h1>
        <button
          type="button"
          className={buttonClass}
          onClick={() => setLoad((n) => n + 1)}
        >
          Reload
        </button>
      </header>
      <RevenueBars key={`bars-${load}`} data={data} />
      <RevenueLine key={`line-${load}`} data={data} />
    </main>
  );
}
