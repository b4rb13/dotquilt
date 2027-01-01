import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  linkedSignal,
  type Resource,
  type ResourceSnapshot,
  resourceFromSnapshots,
  signal,
} from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonText,
} from '@dotquilt/angular';

/** The same resource, which keeps its last value while the next one loads. */
function withPreviousValue<T>(resource: Resource<T>): Resource<T> {
  return resourceFromSnapshots(
    linkedSignal<ResourceSnapshot<T>, ResourceSnapshot<T>>({
      source: resource.snapshot,
      computation: (now, previous) =>
        now.status === 'loading' &&
        previous &&
        previous.value.status !== 'error'
          ? { status: 'loading', value: previous.value.value }
          : now,
    }),
  );
}

@Component({
  selector: 'app-team-filter',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonText],
  template: `
    <label>
      Find a member
      <input #box type="search" (input)="text.set(box.value)" />
    </label>
    <dotquilt-region aria-label="Team" [state]="state()">
      <dotquilt-skeleton-text dotquiltPlaceholder [lines]="3" />
      @if (team.error()) {
        <p role="alert">We couldn’t load the team.</p>
      } @else if (team.hasValue()) {
        <ul>
          @for (member of team.value(); track member.name) {
            <li>{{ member.name }}</li>
          } @empty {
            <li>No one by that name.</li>
          }
        </ul>
      }
    </dotquilt-region>
  `,
})
export class TeamFilter {
  protected readonly text = signal('');
  protected readonly team = withPreviousValue(
    httpResource<{ name: string }[]>(
      () => `/api/team?q=${encodeURIComponent(this.text())}`,
    ),
  );
  protected readonly state = computed(() => {
    if (!this.team.isLoading()) return 'ready';
    return this.team.hasValue() ? 'refreshing' : 'pending';
  });
}
