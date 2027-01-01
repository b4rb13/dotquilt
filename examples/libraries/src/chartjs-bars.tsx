import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJs,
  LinearScale,
} from 'chart.js';
import { bars } from 'dotquilt/animations/chart';
import { useRef } from 'react';
import { Bar } from 'react-chartjs-2';
import { barTarget } from './chartjs-target';
import type { Month } from './months';

ChartJs.register(BarElement, CategoryScale, LinearScale);

// The skeleton shows bars while it waits.
const animations = { idle: bars() };

export function ChartJsBars({ data }: { data?: Month[] | undefined }) {
  const chart = useRef<ChartJs<'bar'>>(null);
  return (
    <LoadingRegion
      aria-label="Chart.js bars"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          variant="bar"
          animations={animations}
          targetProvider={() => barTarget(chart.current)}
          style={{ height: 240 }}
        />
      }
    >
      {data && (
        <div style={{ position: 'relative', height: 240 }}>
          <Bar
            ref={chart}
            aria-label="Revenue by month"
            data={{
              labels: data.map((row) => row.month),
              datasets: [
                {
                  data: data.map((row) => row.revenue),
                  backgroundColor: '#0f766e',
                },
              ],
            }}
            options={{ animation: false, maintainAspectRatio: false }}
          />
        </div>
      )}
    </LoadingRegion>
  );
}
