import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { useRef } from 'react';
import { Line, LineChart, XAxis, YAxis } from 'recharts';
import type { Month } from './months';
import { lineTarget } from './svg-target';

export function RevenueLine({ data }: { data?: Month[] | undefined }) {
  const chart = useRef<HTMLDivElement>(null);
  return (
    <LoadingRegion
      aria-label="Revenue by month"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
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
          <LineChart
            responsive
            data={data}
            style={{ width: '100%', height: '100%' }}
          >
            <XAxis dataKey="month" />
            <YAxis />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke="#0f766e"
              isAnimationActive={false}
            />
          </LineChart>
        ) : null}
      </div>
    </LoadingRegion>
  );
}
