import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { Line, LineChart, XAxis, YAxis } from 'recharts';
import type { Month } from './months';

export function RevenueLine({ data }: { data?: Month[] | undefined }) {
  return (
    <LoadingRegion
      aria-label="Revenue by month"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader target=".recharts-line-curve" style={{ height: 240 }} />
      }
    >
      {data && (
        <div style={{ height: 240 }}>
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
        </div>
      )}
    </LoadingRegion>
  );
}
