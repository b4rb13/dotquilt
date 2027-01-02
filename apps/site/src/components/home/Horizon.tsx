/**
 * The home page's first screen: a landscape of dots that flattens as the page
 * scrolls into a chart's placeholder. From there it is the library at work: a
 * real ChartLoader takes over, and hands over while the cards around it load.
 */
import { useEffect, useRef, useState } from 'react';
import { Install } from '@/components/live/copy';
import { WEEKS } from '@/components/live/data';
import { Activity, Chat, Line, Total } from '@/components/live/demos';
import { calm } from '@/components/live/loads';
import { Tile } from '@/components/live/tile';
import { drawField } from './field';

/** Where the landscape has become the placeholder, and where the data lands. */
const FLAT = 0.5;
const LANDS = 0.68;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function Horizon({ title, lead }: { title: string; lead: string }) {
  const stage = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const progress = useRef(0);
  const [load, setLoad] = useState({ ready: true, cycle: 0 });

  useEffect(() => {
    const [box, words, board, field, plot] = [
      stage.current,
      copy.current,
      panel.current,
      canvas.current,
      chart.current,
    ];
    if (!box || !words || !board || !field || !plot) return;
    const still = calm();
    const stop = drawField(field, plot, words, () => progress.current);
    // It draws once the page has its code, so it comes in softly.
    if (stop && !still)
      field.parentElement?.animate(
        { opacity: [0, 1] },
        { duration: 900, easing: 'cubic-bezier(.33,0,.2,1)' },
      );
    const follow = () => {
      const raw =
        -box.getBoundingClientRect().top / (box.offsetHeight - innerHeight);
      // With reduced motion there are two states, and no travel between them.
      const at = still ? Number(raw > 0.35) : clamp(raw);
      progress.current = at;
      // The headline has left before the caption takes its place.
      const left = 1 - clamp(at / 0.14);
      words.style.opacity = String(left);
      words.style.translate = `0 ${(left - 1) * 60}px`;
      words.inert = left < 0.3;
      const shown = clamp((at - 0.15) / 0.18);
      board.style.opacity = String(shown);
      board.style.translate = `0 ${(1 - shown) * 40}px`;
      board.inert = shown < 0.5;
      // Without WebGL there is no landscape: the loader is there throughout.
      const real = stop ? clamp((at - FLAT) / 0.1) : 1;
      plot.style.opacity = String(real);
      field.style.opacity = String(1 - real);
      const ready = at > LANDS;
      setLoad((now) =>
        ready === now.ready
          ? now
          : { ready, cycle: ready ? now.cycle : now.cycle + 1 },
      );
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    addEventListener('resize', follow);
    return () => {
      removeEventListener('scroll', follow);
      removeEventListener('resize', follow);
      stop?.();
    };
  }, []);

  return (
    <section
      ref={stage}
      className="horizon relative h-[270vh] motion-reduce:h-[200vh]"
      data-horizon
    >
      <div className="horizon-view sticky top-(--sl-nav-height) h-[calc(100svh-var(--sl-nav-height))] overflow-hidden">
        <div
          ref={panel}
          className="horizon-panel absolute inset-0 grid place-items-center px-4 py-6 short:py-3 md:px-8"
          style={{ opacity: 0 }}
          inert
          data-panel
        >
          <div className="grid w-full max-w-300 gap-4 short:gap-2 lg:grid-cols-[minmax(0,1fr)_340px]">
            <p
              className="display grid text-2xl short:text-xl md:text-3xl lg:col-span-2"
              data-caption
            >
              {[
                ['While it loads, dots hold its shape.', !load.ready],
                ['When it lands, they turn into it.', load.ready],
              ].map(([text, on]) => (
                <span
                  key={String(text)}
                  className={`col-start-1 row-start-1 transition-opacity ease-settle ${on ? 'delay-200 duration-500' : 'opacity-0 duration-200'}`}
                >
                  {text}
                </span>
              ))}
            </p>
            <Tile title="Revenue" note="Last 12 weeks, example data">
              {/* The scene is pinned, so on a phone held sideways the total
                  stands beside the chart: what doesn't fit is never seen. */}
              <div className="short:flex short:items-center short:gap-6">
                <p className="mb-5 text-4xl font-medium tracking-tight short:mb-0 short:text-3xl md:text-5xl">
                  <Total {...load} value="$431,000" label="Revenue" />
                </p>
                <div ref={chart} className="min-w-0 short:flex-1">
                  <Line {...load} values={WEEKS} height="min(36svh, 340px)" />
                </div>
              </div>
            </Tile>
            <div className="grid gap-4 max-lg:hidden">
              <Tile title="Activity">
                <Activity {...load} />
              </Tile>
              <Tile title="Assistant">
                <Chat {...load} />
              </Tile>
            </div>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <canvas ref={canvas} className="size-full" />
        </div>
        <div
          ref={copy}
          className="absolute inset-x-0 top-[8svh] z-10 short:top-4 px-4 md:px-8"
        >
          <h1
            id="_top"
            data-page-title
            className="display max-w-[12ch] text-[clamp(min(2.875rem,14.5vw),8.4vw,7.5rem)] short:max-w-none short:text-[clamp(2rem,7vw,3.25rem)]"
          >
            {title}
          </h1>
          <div className="mt-7 flex flex-wrap short:mt-4 short:gap-4 items-end justify-between gap-6">
            {/* The landscape fades behind the small text, so no dot crosses it. */}
            <div
              className="relative max-w-[40ch] before:absolute before:-inset-x-8 before:-inset-y-5 before:-z-10 before:bg-background before:blur-lg"
              data-lead
            >
              <p className="text-lg/7 text-muted-foreground">{lead}</p>
              <p className="mt-3 text-sm/6 short:mt-1">
                Free and MIT licensed. For React, Vue, Svelte, Angular and plain
                HTML.
              </p>
            </div>
            <div className="flex max-w-full flex-wrap gap-3">
              <a
                className="home-button primary large"
                href="/docs/installation/"
              >
                Get started
              </a>
              <Install className="bg-background" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
