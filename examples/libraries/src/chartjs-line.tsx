import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import {
  CategoryScale,
  Chart as ChartJs,
  LinearScale,
  LineElement,
  PointElement,
} from 'chart.js';
import { useRef } from 'react';
import { Line } from 'react-chartjs-2';
import { lineTarget } from './chartjs-target';
import type { Month } from './months';

ChartJs.register(CategoryScale, LinearScale, LineElement, PointElement);

export function ChartJsLine({ data }: { data?: Month[] | undefined }) {
  const chart = useRef<ChartJs<'line'>>(null);
  return (
    <LoadingRegion
      aria-label="Chart.js line"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          targetProvider={() => lineTarget(chart.current)}
          style={{ height: 240 }}
        />
      }
    >
      {data && (
        <div style={{ position: 'relative', height: 240 }}>
          <Line
            ref={chart}
            aria-label="Revenue by month"
            data={{
              labels: data.map((row) => row.month),
              datasets: [
                {
                  data: data.map((row) => row.revenue),
                  borderColor: '#0f766e',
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
