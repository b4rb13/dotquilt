import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  signal,
  viewChild,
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

/** One page of the list. Without people or an error it is still loading. */
interface Page {
  number: number;
  people?: Person[];
  more?: boolean;
  failed?: boolean;
}

async function fetchPage(number: number, signal: AbortSignal) {
  const response = await fetch(`/api/people?page=${number}`, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as { people: Person[]; more: boolean };
}

@Component({
  selector: 'app-people-list',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonCircle, SkeletonText],
  template: `
    <p role="status">{{ count() ? count() + ' people' : '' }}</p>
    <!-- A region for each page, so the rows above a new one never move. -->
    <div class="pages">
      @for (page of pages(); track page.number) {
        <dotquilt-region
          [attr.aria-label]="'People, page ' + page.number"
          [state]="page.people || page.failed ? 'ready' : 'pending'"
          [timing]="page.failed ? { duration: 0 } : undefined"
        >
          <ul dotquiltPlaceholder class="people">
            @for (row of [1, 2, 3, 4, 5]; track row) {
              <li class="person">
                <dotquilt-skeleton-circle style="width: 40px" />
                <dotquilt-skeleton-text [lines]="2" />
              </li>
            }
          </ul>
          @if (page.failed) {
            <p role="alert">We couldn’t load more people.</p>
          } @else {
            <ul class="people">
              @for (person of page.people; track person.id) {
                <li class="person">
                  <span class="avatar" aria-hidden="true">{{ person.name[0] }}</span>
                  <p>{{ person.name }}<br />{{ person.role }}</p>
                </li>
              }
            </ul>
          }
        </dotquilt-region>
      }
    </div>
    <!-- Always the same button, so it keeps the focus while a page loads. -->
    @if (loading() || last().failed || last().more) {
      <button
        #button
        type="button"
        [attr.aria-disabled]="loading()"
        (click)="showMore()"
      >
        {{ last().failed ? 'Try again' : 'Show more' }}
      </button>
    }
  `,
})
export class PeopleList {
  protected readonly pages = signal<Page[]>([{ number: 1 }]);
  protected readonly last = computed(() => this.pages().at(-1) as Page);
  protected readonly loading = computed(
    () => !this.last().people && !this.last().failed,
  );
  protected readonly count = computed(() =>
    this.pages().reduce((sum, page) => sum + (page.people?.length ?? 0), 0),
  );
  readonly #request = new AbortController();
  protected readonly button =
    viewChild<ElementRef<HTMLButtonElement>>('button');

  constructor() {
    // In the browser only: the server renders the placeholder.
    afterNextRender(() => this.load(1));
    inject(DestroyRef).onDestroy(() => this.#request.abort());

    // Loads the next page before the button is reached. Leave this out for a
    // list that only grows when people ask.
    afterRenderEffect((onCleanup) => {
      const button = this.button()?.nativeElement;
      if (!this.last().more || !button) return;
      const near = new IntersectionObserver(
        ([entry]) => entry?.isIntersecting && this.showMore(),
        { rootMargin: '300px' },
      );
      near.observe(button);
      onCleanup(() => near.disconnect());
    });
  }

  /** Loads a page in the last place: a new one, or the one that failed. */
  protected load(number: number) {
    const put = (page: Page) =>
      this.pages.update((pages) => [...pages.slice(0, number - 1), page]);
    const settle = (answer: Omit<Page, 'number'>) => {
      if (!this.#request.signal.aborted) put({ number, ...answer });
    };
    put({ number });
    fetchPage(number, this.#request.signal).then(settle, () =>
      settle({ failed: true }),
    );
  }

  protected showMore() {
    const { number, more, failed } = this.last();
    if (failed) this.load(number);
    else if (more) this.load(number + 1);
  }
}
