import {
  afterNextRender,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonText,
} from '@dotquilt/angular';

interface Order {
  id: string;
  customer: string;
  total: string;
}
interface Details {
  address: string;
  items: string[];
}

// Orders opened before. Reading from here shows them at once.
const loaded = new Map<string, Details>();

@Component({
  selector: 'app-order-drawer',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonText],
  template: `
    <dialog
      #dialog
      class="drawer"
      aria-labelledby="order-title"
      (close)="closed.emit()"
    >
      <form method="dialog"><button type="submit">Close</button></form>
      <!-- The list already knows these, so they don't wait. -->
      <h1 id="order-title">{{ order().customer }}</h1>
      <p>{{ order().total }}</p>
      <!-- An error is there at once, without the handoff. -->
      <dotquilt-region
        aria-label="Order details"
        [state]="details() || failed() ? 'ready' : 'pending'"
        [delay]="150"
        [timing]="{ duration: failed() ? 0 : 500 }"
      >
        <dotquilt-skeleton-text dotquiltPlaceholder [lines]="4" />
        @if (failed()) {
          <p role="alert">
            We couldn’t load this order.
            <button type="button" (click)="load()">Try again</button>
          </p>
        }
        @if (details(); as details) {
          <p>{{ details.address }}</p>
          <ul>
            @for (item of details.items; track item) {
              <li>{{ item }}</li>
            }
          </ul>
        }
      </dotquilt-region>
    </dialog>
  `,
})
export class OrderDrawer {
  readonly order = input.required<Order>();
  readonly closed = output();
  protected readonly details = linkedSignal(() => loaded.get(this.order().id));
  protected readonly failed = signal(false);
  protected readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly #request = new AbortController();

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal();
      if (!this.details()) this.load();
    });
    // Closing the drawer cancels its request.
    inject(DestroyRef).onDestroy(() => this.#request.abort());
  }

  protected async load() {
    this.failed.set(false);
    const { id } = this.order();
    const { signal } = this.#request;
    try {
      const response = await fetch(`/api/orders/${id}`, { signal });
      if (!response.ok) throw new Error(`Request failed: ${response.status}`);
      const answer: Details = await response.json();
      loaded.set(id, answer);
      this.details.set(answer);
    } catch {
      if (!signal.aborted) this.failed.set(true);
    }
  }
}

@Component({
  selector: 'app-orders',
  imports: [OrderDrawer],
  template: `
    <ul>
      @for (order of orders; track order.id) {
        <li>
          <button type="button" (click)="open.set(order)">
            {{ order.customer }}
          </button>
        </li>
      }
    </ul>
    <!-- Tracking the id gives every order a drawer, and a first load, of its own. -->
    @for (order of open() ? [open()!] : []; track order.id) {
      <app-order-drawer [order]="order" (closed)="open.set(undefined)" />
    }
  `,
})
export class Orders {
  protected readonly orders: Order[] = [
    { id: '1042', customer: 'Nordwind', total: '$1,280.00' },
    { id: '1043', customer: 'Globex', total: '$640.00' },
  ];
  protected readonly open = signal<Order | undefined>(undefined);
}
