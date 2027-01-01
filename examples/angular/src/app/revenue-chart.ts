import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  ChartLoader,
  DotquiltPlaceholder,
  LoadingRegion,
} from '@dotquilt/angular';

/** An SVG line through the values, in a box of 320 × 160. */
function linePath(values: readonly number[]) {
  const top = Math.max(...values) * 1.15;
  return values
    .map((value, i) => {
      const x = (i / Math.max(1, values.length - 1)) * 320;
      const y = 160 - (value / top) * 160;
      return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

@Component({
  selector: 'app-revenue-chart',
  imports: [ChartLoader, DotquiltPlaceholder, LoadingRegion],
  template: `
    <dotquilt-region
      aria-label="Revenue by month"
      [state]="series() ? 'ready' : 'pending'"
    >
      <div dotquiltPlaceholder>
        <dotquilt-chart-loader
          variant="line"
          target=".line"
          style="height: 160px"
        />
      </div>
      @if (series()) {
        <svg
          viewBox="0 0 320 160"
          preserveAspectRatio="none"
          style="display: block; width: 100%; height: 160px"
          role="img"
          aria-label="Revenue by month"
        >
          <path
            class="line"
            [attr.d]="path()"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
        </svg>
      }
    </dotquilt-region>
  `,
})
export class RevenueChart {
  protected readonly series = signal<number[] | null>(null);
  protected readonly path = computed(() => {
    const series = this.series();
    return series ? linePath(series) : '';
  });

  constructor() {
    const request = new AbortController();
    afterNextRender(() => {
      fetch('/api/revenue', { signal: request.signal })
        .then((response) => response.json() as Promise<{ series: number[] }>)
        .then((body) => this.series.set(body.series))
        .catch(() => {});
    });
    inject(DestroyRef).onDestroy(() => request.abort());
  }
}
