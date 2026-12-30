import { hostBox } from './local-box.js';

const ease = 'cubic-bezier(.37,0,.63,1)';

/**
 * Moves a region from the height it had to its content's, so nothing below it
 * jumps. For handoffs that don't lay out the region themselves (morph.ts does):
 * charts, tables with targets, dissolves, fades and custom ones.
 */
export function glide(
  region: HTMLElement,
  placeholder: HTMLElement,
  shownHeight: number | undefined,
  duration: number,
): Animation[] {
  const before = shownHeight ?? hostBox(region).height;
  // The placeholder gives up its place for one reading, so the region is as
  // tall as it will be once only the content is left.
  const own = placeholder.getBoundingClientRect().height;
  const aside = placeholder.animate(
    { height: `${own}px`, marginBottom: `${-own}px`, alignSelf: 'start' },
    { duration: 0, fill: 'both' },
  );
  const after = hostBox(region).height;
  aside.cancel();
  if (!before || Math.abs(after - before) <= 1) return [];
  // A short handoff glides for as long as it can.
  const span = Math.max(0.48, Math.min(0.86, 320 / duration)),
    wait = after < before ? 0.14 : 0;
  const from = `${before}px`,
    to = `${after}px`;
  const timing = { duration, fill: 'both' as const };
  return [
    region.animate(
      {
        boxSizing: ['border-box', 'border-box'],
        height: [from, from, to, to],
        offset: [0, wait, wait + span, 1],
        easing: ease,
      },
      timing,
    ),
    // Neither layer covers what follows while the region is shorter than it.
    region.animate(
      {
        clipPath: [
          'inset(-40px -40px 0)',
          'inset(-40px -40px 0)',
          'inset(-40px)',
        ],
        offset: [0, 0.7, 1],
      },
      timing,
    ),
  ];
}
