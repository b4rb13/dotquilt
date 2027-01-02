import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonBlock,
  SkeletonText,
} from '@dotquilt/angular';

/** A photo that keeps its placeholder until the file is there. */
@Component({
  selector: 'app-photo',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonBlock],
  template: `
    <!-- With a delay, a photo the browser already has shows no placeholder. -->
    <dotquilt-region
      [attr.aria-label]="alt() ?? 'Photo'"
      [state]="settled() ? 'ready' : 'pending'"
      [timing]="failed() ? { duration: 0 } : undefined"
      [delay]="150"
    >
      <dotquilt-skeleton-block dotquiltPlaceholder class="photo" />
      @if (failed()) {
        <p class="photo missing">No photo</p>
      } @else if (src()) {
        <img
          #image
          class="photo"
          [src]="src()"
          [alt]="alt() ?? ''"
          width="600"
          height="400"
          loading="lazy"
          (load)="settle(false)"
          (error)="settle(true)"
        />
      }
    </dotquilt-region>
  `,
})
export class Photo {
  readonly src = input<string>();
  readonly alt = input<string>();
  // The address goes with the answer, so a new photo starts over.
  readonly #answer = signal<{ src: string | undefined; failed: boolean }>({
    src: undefined,
    failed: false,
  });
  protected readonly settled = computed(
    () => !!this.src() && this.#answer().src === this.src(),
  );
  protected readonly failed = computed(
    () => this.settled() && this.#answer().failed,
  );
  protected readonly image = viewChild<ElementRef<HTMLImageElement>>('image');

  constructor() {
    // In HTML from a server it can finish before Angular listens.
    afterNextRender(() => {
      const image = this.image()?.nativeElement;
      if (image?.complete) this.settle(!image.naturalWidth);
    });
  }

  protected settle(failed: boolean) {
    this.#answer.set({ src: this.src(), failed });
  }
}

interface Place {
  id: string;
  name: string;
  photo: string;
}

@Component({
  selector: 'app-places',
  imports: [DotquiltPlaceholder, LoadingRegion, Photo, SkeletonText],
  template: `
    <div class="places">
      <!-- The name hands over with the data, each photo when it is there.
           Tracked by place in the list, a placeholder turns into its place. -->
      @for (place of places(); track $index) {
        <div class="place">
          <app-photo [src]="place?.photo" [alt]="place?.name" />
          <dotquilt-region
            [attr.aria-label]="place?.name ?? 'Place'"
            [state]="place ? 'ready' : 'pending'"
          >
            <dotquilt-skeleton-text dotquiltPlaceholder [lines]="1" />
            <p>{{ place?.name }}</p>
          </dotquilt-region>
        </div>
      }
    </div>
  `,
})
export class Places {
  protected readonly places = signal<(Place | undefined)[]>([
    undefined,
    undefined,
    undefined,
  ]);
  readonly #request = new AbortController();

  constructor() {
    afterNextRender(async () => {
      const response = await fetch('/api/places', {
        signal: this.#request.signal,
      });
      this.places.set(await response.json());
    });
    inject(DestroyRef).onDestroy(() => this.#request.abort());
  }
}
