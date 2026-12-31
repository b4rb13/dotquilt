import { afterNextRender, Component, signal } from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonText,
} from '@dotquilt/angular';

@Component({
  selector: 'app-summary',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonText],
  template: `
    <dotquilt-region
      [state]="text() ? 'ready' : 'pending'"
      aria-label="Quarterly summary"
    >
      <div dotquiltPlaceholder><dotquilt-skeleton-text [lines]="3" /></div>
      <p>{{ text() }}</p>
    </dotquilt-region>
  `,
})
export class Summary {
  readonly text = signal('');

  constructor() {
    // In the browser only, so the server sends the placeholder.
    afterNextRender(() => {
      fetch('/api/summary')
        .then((response) => (response.ok ? response.json() : Promise.reject()))
        .then((summary) => this.text.set(summary.text))
        .catch(() => this.text.set('The summary couldn’t be loaded.'));
    });
  }
}
