import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
} from 'chart.js';
import { type ChartLoader, registerChartLoader } from 'dotquilt/chart';
import { type LoadingRegion, registerLoadingRegion } from 'dotquilt/region';
import { lineTarget } from './chartjs-target';

Chart.register(
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
);
registerLoadingRegion();
registerChartLoader();

const region = document.getElementById('revenue') as LoadingRegion;
const loader = region.querySelector('dotquilt-chart-loader') as ChartLoader;
const canvas = region.querySelector('canvas') as HTMLCanvasElement;
const box = canvas.parentElement as HTMLElement;
const error = region.querySelector('.chart-error') as HTMLElement;

let chart: Chart<'line'> | undefined;
loader.targetProvider = () => lineTarget(chart);

export async function showRevenue(year: number): Promise<void> {
  const cycle = String(year);
  // Each load starts with the default handoff; an error below swaps at once.
  region.update({ state: 'pending', cycle, timing: undefined });
  try {
    const response = await fetch(`/api/revenue/${year}`);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const rows: { month: string; revenue: number }[] = await response.json();
    if (region.cycle !== cycle) return;
    box.hidden = false;
    error.hidden = true;
    chart?.destroy();
    chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: rows.map((row) => row.month),
        datasets: [
          { data: rows.map((row) => row.revenue), borderColor: '#0f766e' },
        ],
      },
      options: { animation: false, maintainAspectRatio: false },
    });
    region.update({ state: 'ready' });
  } catch {
    if (region.cycle !== cycle) return;
    box.hidden = true;
    error.hidden = false;
    region.update({ state: 'ready', timing: { duration: 0 } });
  }
}

void showRevenue(2026);
