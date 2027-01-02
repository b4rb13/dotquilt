'use client';
import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, Line, LineChart, XAxis } from 'recharts';
import { type ChartConfig, ChartContainer } from '@/components/ui/chart';
import { buttonClass, ThemeToggle } from '../theme-toggle';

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

export interface RevenueProps {
  data?: readonly Month[] | undefined;
  mark?: 'dot' | 'dash' | 'square';
  timing?: { duration: number } | undefined;
  cycle?: string;
}

export function RevenueBars({ data, mark, timing, cycle }: RevenueProps) {
  return (
    <LoadingRegion
      aria-label="Revenue bars"
      timing={timing}
      cycle={cycle}
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          variant="bar"
          bars={months.length}
          mark={mark}
          target=".recharts-bar-rectangle path"
          style={{ height: 240 }}
        />
      }
    >
      {data && (
        <div style={{ height: 240 }}>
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
        </div>
      )}
    </LoadingRegion>
  );
}

export function RevenueLine({ data, mark, timing, cycle }: RevenueProps) {
  return (
    <LoadingRegion
      aria-label="Revenue line"
      timing={timing}
      cycle={cycle}
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          mark={mark}
          target=".recharts-line-curve"
          style={{ height: 240 }}
        />
      }
    >
      {data && (
        <div style={{ height: 240 }}>
          <ChartContainer
            config={config}
            style={{ width: '100%', height: '100%' }}
          >
            <LineChart data={data}>
              {/* Room for the first and last month under their points. */}
              <XAxis dataKey="month" padding={{ left: 14, right: 14 }} />
              <Line
                dataKey="revenue"
                type="monotone"
                stroke="var(--color-revenue)"
                isAnimationActive={false}
              />
            </LineChart>
          </ChartContainer>
        </div>
      )}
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
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Charts</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            shadcn/ui charts, drawn by Recharts. The dots land on the real bars
            and line.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={buttonClass}
            onClick={() => setLoad((n) => n + 1)}
          >
            Reload
          </button>
          <ThemeToggle />
        </div>
      </header>
      <RevenueBars key={`bars-${load}`} data={data} />
      <RevenueLine key={`line-${load}`} data={data} />
    </main>
  );
}
