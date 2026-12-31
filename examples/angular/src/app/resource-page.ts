import { httpResource } from '@angular/common/http';
import { Component, computed } from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonLine,
  TextLoader,
} from '@dotquilt/angular';

// `httpResource()` loads on the server too, and Angular waits for it: the
// answer is in the server HTML, so the regions there are ready.
@Component({
  selector: 'app-resource-page',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonLine, TextLoader],
  template: `
    <h1>Resource</h1>
    <p class="kpi">
      <dotquilt-text-loader
        aria-label="Members in total"
        mask="00"
        [state]="state()"
        >{{ team.hasValue() ? team.value().length : '' }}</dotquilt-text-loader
      >
    </p>
    <button type="button" (click)="team.reload()">Refresh</button>
    <dotquilt-region aria-label="Team" [state]="state()">
      <div dotquiltPlaceholder>
        @for (row of [0, 1, 2]; track row) {
          <dotquilt-skeleton-line style="width: 45%" />
        }
      </div>
      @if (team.hasValue()) {
        @for (member of team.value(); track member.name) {
          <p>{{ member.name }}</p>
        }
      } @else if (team.error()) {
        <p role="alert">We couldn't load the team.</p>
      }
    </dotquilt-region>
  `,
})
export class ResourcePage {
  protected readonly team = httpResource<{ name: string }[]>(() => '/api/team');
  protected readonly state = computed(() => {
    const status = this.team.status();
    if (status === 'loading') return 'pending';
    // A retry after an error has nothing on screen to keep.
    if (status === 'reloading')
      return this.team.hasValue() ? 'refreshing' : 'pending';
    return 'ready';
  });
}
