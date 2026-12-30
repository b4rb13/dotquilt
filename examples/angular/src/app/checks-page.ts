import { Component, signal } from '@angular/core';
import {
  ChartLoader,
  SkeletonBlock,
  SkeletonText,
  TypingDots,
} from '@dotquilt/angular';

/** Edge cases tests/angular drives in a browser; not part of the example. */
@Component({
  selector: 'app-checks-page',
  imports: [ChartLoader, SkeletonBlock, SkeletonText, TypingDots],
  template: `
    <h1>Checks</h1>
    <dotquilt-typing-dots
      [count]="0"
      (loaderError)="errors.set([...errors(), $event.detail.code])"
    />
    <p>Errors: {{ errors().join(', ') || 'none' }}</p>
    <dotquilt-skeleton-block style="height: 80px" />
    <dotquilt-chart-loader target=".line" style="height: 80px" />
    <dotquilt-skeleton-text fit="text" />
  `,
})
export class ChecksPage {
  protected readonly errors = signal<string[]>([]);
}
