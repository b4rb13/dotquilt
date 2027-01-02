// Use it as <app-chartjs-line [data]="revenue()" />; leave data undefined
// while it loads.
import {
  afterRenderEffect,
  Component,
  type ElementRef,
  input,
  viewChild,
} from '@angular/core';
import {
  ChartLoader,
  DotquiltPlaceholder,
  LoadingRegion,
} from '@dotquilt/angular';
import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
} from 'chart.js';
import { lineTarget } from './chartjs-target';

Chart.register(
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
);

@Component({
  selector: 'app-chartjs-line',
  imports: [ChartLoader, DotquiltPlaceholder, LoadingRegion],
  template: `
    <dotquilt-region
      aria-label="Revenue by month"
      [state]="data() ? 'ready' : 'pending'"
    >
      <div dotquiltPlaceholder>
        <dotquilt-chart-loader [targetProvider]="target" style="height: 240px" />
      </div>
      @if (data()) {
        <div style="position: relative; height: 240px">
          <canvas #canvas role="img" aria-label="Revenue by month"></canvas>
        </div>
      }
    </dotquilt-region>
  `,
})
export class ChartJsLine {
  readonly data = input<{ month: string; revenue: number }[]>();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart<'line'> | undefined;
  protected readonly target = () => lineTarget(this.chart);

  constructor() {
    // Runs in the browser only, once the canvas is on the page.
    afterRenderEffect((onCleanup) => {
      const canvas = this.canvas()?.nativeElement;
      const data = this.data();
      if (!canvas || !data) return;
      this.chart = new Chart(canvas, {
        type: 'line',
        data: {
          labels: data.map((row) => row.month),
          datasets: [
            { data: data.map((row) => row.revenue), borderColor: '#0f766e' },
          ],
        },
        options: { animation: false, maintainAspectRatio: false },
      });
      onCleanup(() => {
        this.chart?.destroy();
        this.chart = undefined;
      });
    });
  }
}
