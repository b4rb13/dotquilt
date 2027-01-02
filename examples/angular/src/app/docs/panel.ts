import { Component, computed, input, output } from '@angular/core';
import { DotquiltPlaceholder, LoadingRegion } from '@dotquilt/angular';

/** A dashboard panel that loads, refreshes, comes back empty or fails. */
@Component({
  selector: 'app-panel',
  imports: [DotquiltPlaceholder, LoadingRegion],
  template: `
    <h2 #heading tabindex="-1">{{ label() }}</h2>
    <!-- An error or an empty answer isn't a reveal: swap at once. -->
    <dotquilt-region
      [attr.aria-label]="label()"
      [state]="state()"
      [delay]="150"
      [minDisplay]="500"
      [timing]="failed() || !data()?.length ? { duration: 0 } : undefined"
    >
      <div dotquiltPlaceholder><ng-content select="[panelPlaceholder]" /></div>
      @if (data()?.length) {
        <ng-content />
      } @else if (data()) {
        <p>{{ empty() }}</p>
      }
    </dotquilt-region>
    @if (failed()) {
      <p role="alert">
        Couldn’t load this.
        <!-- The button is about to go: keep a keyboard user's place. -->
        <button type="button" (click)="heading.focus(); retry.emit()">Try again</button>
      </p>
    }
  `,
  styles: ':host { display: block; }',
})
export class Panel {
  readonly label = input.required<string>();
  /** The latest rows, once there are any. */
  readonly data = input<readonly unknown[]>();
  readonly loading = input.required<boolean>();
  readonly failed = input(false);
  readonly empty = input.required<string>();
  readonly retry = output();

  /** First load, a refresh over data already on screen, or settled. */
  protected readonly state = computed(() => {
    if (!this.loading()) return 'ready';
    return this.data() === undefined ? 'pending' : 'refreshing';
  });
}
