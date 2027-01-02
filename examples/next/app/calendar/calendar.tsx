'use client';

import { LoadingRegion, SkeletonBlock } from '@dotquilt/react';
import type { CSSProperties, ReactNode } from 'react';

interface CalendarEvent {
  day: number;
  title: string;
}

// The days that wait. An event on another day simply appears there.
const guess = [3, 9, 12, 18, 24];
// June 2027: 30 days, and the first is a Tuesday.
const days = Array.from({ length: 30 }, (_, index) => index + 1);
const first = { '--first': 2 } as CSSProperties;

function Month({ children }: { children: (day: number) => ReactNode }) {
  return (
    <ol className="month" style={first}>
      {days.map((day) => (
        <li key={day} className="day">
          <time dateTime={`2027-06-${String(day).padStart(2, '0')}`}>
            {day}
          </time>
          {children(day)}
        </li>
      ))}
    </ol>
  );
}

/** Without `events`, the month waits for them. */
export function Calendar({ events }: { events?: CalendarEvent[] }) {
  return (
    <LoadingRegion
      aria-label="June 2027"
      state={events ? 'ready' : 'pending'}
      placeholder={
        <Month>
          {(day) => guess.includes(day) && <SkeletonBlock className="event" />}
        </Month>
      }
    >
      <Month>
        {(day) =>
          events
            ?.filter((event) => event.day === day)
            .map(({ title }) => (
              <p key={title} className="event">
                {title}
              </p>
            ))
        }
      </Month>
    </LoadingRegion>
  );
}
