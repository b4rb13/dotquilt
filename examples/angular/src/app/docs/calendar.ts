import { Component, input } from '@angular/core';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonBlock,
} from '@dotquilt/angular';

interface CalendarEvent {
  day: number;
  title: string;
}

@Component({
  selector: 'app-calendar',
  imports: [DotquiltPlaceholder, LoadingRegion, SkeletonBlock],
  template: `
    <dotquilt-region
      aria-label="June 2027"
      [state]="events() ? 'ready' : 'pending'"
    >
      <ol dotquiltPlaceholder class="month" style="--first: 2">
        @for (day of days; track day) {
          <li class="day">
            <time [attr.datetime]="date(day)">{{ day }}</time>
            @if (guess.includes(day)) {
              <dotquilt-skeleton-block class="event" />
            }
          </li>
        }
      </ol>
      <ol class="month" style="--first: 2">
        @for (day of days; track day) {
          <li class="day">
            <time [attr.datetime]="date(day)">{{ day }}</time>
            @for (event of on(day); track event.title) {
              <p class="event">{{ event.title }}</p>
            }
          </li>
        }
      </ol>
    </dotquilt-region>
  `,
})
export class Calendar {
  /** Without events, the month waits for them. */
  readonly events = input<CalendarEvent[]>();
  // The days that wait. An event on another day simply appears there.
  protected readonly guess = [3, 9, 12, 18, 24];
  // June 2027: 30 days, and the first is a Tuesday.
  protected readonly days = Array.from({ length: 30 }, (_, index) => index + 1);

  protected on(day: number) {
    return this.events()?.filter((event) => event.day === day) ?? [];
  }

  protected date(day: number) {
    return `2027-06-${String(day).padStart(2, '0')}`;
  }
}
