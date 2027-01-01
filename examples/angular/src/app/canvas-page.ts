import { Component, signal } from '@angular/core';
import { ChartJsLine } from './docs/chartjs-line';

// The Chart.js guide's Angular example, with its answer on a button; tests/angular.
@Component({
  selector: 'app-canvas-page',
  imports: [ChartJsLine],
  template: `
    <h1>Chart.js</h1>
    <button type="button" (click)="answer()">Answer</button>
    <app-chartjs-line [data]="data()" />
  `,
})
export class CanvasPage {
  protected readonly data = signal<
    { month: string; revenue: number }[] | undefined
  >(undefined);
  protected answer() {
    setTimeout(() => {
      this.data.set(
        [18, 26, 22, 35, 31, 48].map((revenue, i) => ({
          month: `M${i + 1}`,
          revenue,
        })),
      );
    }, 50);
  }
}
