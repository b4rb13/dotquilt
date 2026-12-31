import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import type { Month } from './months';

export function RevenueBars({ data }: { data?: Month[] | undefined }) {
  return (
    <LoadingRegion
      aria-label="Revenue bars"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          variant="bar"
          bars={6}
          target=".recharts-bar-rectangle path"
          style={{ height: 240 }}
        />
      }
    >
      {data && (
        <div style={{ height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis dataKey="month" />
              <YAxis />
              <Bar dataKey="revenue" fill="#0f766e" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </LoadingRegion>
  );
}
