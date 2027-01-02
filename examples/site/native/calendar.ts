import { type LoadingRegion, registerLoadingRegion } from 'dotquilt/region';
import { registerSkeletonBlock } from 'dotquilt/skeleton';

registerLoadingRegion();
registerSkeletonBlock();

interface CalendarEvent {
  day: number;
  title: string;
}

async function load(): Promise<void> {
  const region = document.querySelector('#calendar') as LoadingRegion;
  const response = await fetch('/api/events?month=2027-06');
  const events: CalendarEvent[] = await response.json();

  // The same month, with events in place of the blocks.
  const month = region.querySelector('.month')?.cloneNode(true) as HTMLElement;
  month.removeAttribute('slot');
  for (const block of month.querySelectorAll('dotquilt-skeleton-block'))
    block.remove();
  const days = month.querySelectorAll('.day');
  for (const { day, title } of events) {
    const event = document.createElement('p');
    event.className = 'event';
    event.textContent = title;
    days[day - 1]?.append(event);
  }
  region.append(month);
  region.update({ state: 'ready' });
}

void load();
