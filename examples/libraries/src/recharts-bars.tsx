import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { bars } from 'dotquilt/animations/chart';
import { useRef } from 'react';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import type { Month } from './months';
import { barTarget } from './svg-target';

// Bars while it waits. The default is a line, for every variant.
const animations = { idle: bars() };

export function RevenueBars({ data }: { data?: Month[] | undefined }) {
  const chart = useRef<HTMLDivElement>(null);
  return (
    <LoadingRegion
      aria-label="Revenue bars"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          variant="bar"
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
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis dataKey="month" />
              <YAxis />
              <Bar dataKey="revenue" fill="#0f766e" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        ) : null}
      </div>
    </LoadingRegion>
  );
}
