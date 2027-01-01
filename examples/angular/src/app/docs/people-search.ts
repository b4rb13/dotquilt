import {
  afterNextRender,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonCircle,
  SkeletonText,
} from '@dotquilt/angular';

interface Person {
  id: string;
  name: string;
  role: string;
}

async function fetchPeople(text: string, signal: AbortSignal) {
  const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as Person[];
}

@Component({
  selector: 'app-people-search',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonCircle, SkeletonText],
  template: `
    <label>
      Search people
      <input #box type="search" (input)="search(box.value)" />
    </label>
    <p class="found" role="status">
      @if (answer(); as found) {
        {{ found.people.length }} found
      }
    </p>
    <!-- With results on screen a new search keeps them there. -->
    <dotquilt-region
      aria-label="People"
      [state]="
        status() !== 'loading' ? 'ready' : answer() ? 'refreshing' : 'pending'
      "
      [timing]="status() === 'failed' ? { duration: 0 } : undefined"
    >
      <ul dotquiltPlaceholder class="people">
        @for (row of [1, 2, 3, 4]; track row) {
          <li class="person">
            <dotquilt-skeleton-circle style="width: 40px" />
            <dotquilt-skeleton-text [lines]="2" />
          </li>
        }
      </ul>
      @if (status() === 'failed') {
        <p role="alert">
          We couldn’t search right now.
          <button type="button" (click)="search(box.value)">Try again</button>
        </p>
      } @else if (answer()?.people?.length === 0) {
        <p>No one matches “{{ answer()?.text }}”.</p>
      } @else {
        <ul class="people">
          @for (person of answer()?.people; track person.id) {
            <li class="person">
              <span class="avatar" aria-hidden="true">{{ person.name[0] }}</span>
              <p>{{ person.name }}<br />{{ person.role }}</p>
            </li>
          }
        </ul>
      }
    </dotquilt-region>
  `,
})
export class PeopleSearch {
  protected readonly answer = signal<
    { text: string; people: Person[] } | undefined
  >(undefined);
  protected readonly status = signal<'loading' | 'done' | 'failed'>('loading');
  #latest: AbortController | undefined;

  constructor() {
    // In the browser only: the server renders the placeholder.
    afterNextRender(() => this.search(''));
    inject(DestroyRef).onDestroy(() => this.#latest?.abort());
  }

  protected search(text: string) {
    // Only the latest search may update the list.
    this.#latest?.abort();
    const request = new AbortController();
    this.#latest = request;
    this.status.set('loading');
    fetchPeople(text, request.signal).then(
      (people) => {
        if (request.signal.aborted) return;
        this.answer.set({ text, people });
        this.status.set('done');
      },
      () => {
        if (request.signal.aborted) return;
        // The last results don't answer this search.
        this.answer.set(undefined);
        this.status.set('failed');
      },
    );
  }
}
