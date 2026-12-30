/**
 * The home page's first screen: a landscape of dots that flattens as the page
 * scrolls, becomes a chart's placeholder, then hands over to the chart while
 * the cards around it load.
 */
import { useEffect, useRef, useState } from 'react';
import { Install } from '@/components/live/copy';
import { line, WEEKS } from '@/components/live/data';
import { Activity, Chat, Total } from '@/components/live/demos';
import { calm } from '@/components/live/loads';
import { Tile } from '@/components/live/tile';
import { drawField } from './field';

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function Horizon({ title, lead }: { title: string; lead: string }) {
  const stage = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const drawn = useRef<SVGSVGElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const progress = useRef(0);
  const [load, setLoad] = useState({ ready: true, cycle: 0 });

  useEffect(() => {
    const [box, words, board, picture] = [
      stage.current,
      copy.current,
      panel.current,
      drawn.current,
    ];
    if (!box || !words || !board || !picture) return;
    const still = calm();
    const follow = () => {
      const raw =
        -box.getBoundingClientRect().top / (box.offsetHeight - innerHeight);
      // With reduced motion there are two states, and no travel between them.
      const at = still ? Number(raw > 0.35) : clamp(raw);
      progress.current = at;
      const left = 1 - clamp(at / 0.18);
      words.style.opacity = String(left);
      words.style.translate = `0 ${(left - 1) * 60}px`;
      words.inert = left < 0.3;
      const shown = clamp((at - 0.27) / 0.2);
      board.style.opacity = String(shown);
      board.style.translate = `0 ${(1 - shown) * 40}px`;
      board.inert = shown < 0.5;
      picture.style.clipPath = `inset(-10% ${100 - clamp((at - 0.76) / 0.18) * 100}% -10% 0)`;
      const ready = at > 0.74;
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
    };
  }, []);
  useEffect(() => {
    if (canvas.current && chart.current)
      return drawField(canvas.current, chart.current, () => progress.current);
  }, []);

  return (
    <section
      ref={stage}
      className="horizon relative h-[320vh] motion-reduce:h-[200vh]"
      data-horizon
    >
      <div className="horizon-view sticky top-(--sl-nav-height) h-[calc(100svh-var(--sl-nav-height))] overflow-hidden">
        <div
          ref={panel}
          className="horizon-panel absolute inset-0 grid place-items-center px-4 py-6 md:px-8"
          style={{ opacity: 0 }}
          inert
          data-panel
        >
          <div className="grid w-full max-w-300 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Tile title="Revenue" note="Last 12 weeks, example data">
              <p className="mb-5 text-4xl font-medium tracking-tight md:text-5xl">
                <Total {...load} value="$48,210" label="Revenue" />
              </p>
              <div ref={chart} className="h-[min(38svh,340px)]">
                <svg
                  ref={drawn}
                  className="series size-full overflow-visible"
                  viewBox="0 0 300 100"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Revenue by week, rising"
                >
                  <path d={line(WEEKS, 300, 100)} />
                </svg>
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
          className="absolute inset-x-0 top-[8svh] z-10 px-4 md:px-8"
        >
          <h1
            id="_top"
            data-page-title
            className="display max-w-[12ch] text-[clamp(46px,8.4vw,120px)]"
          >
            {title}
          </h1>
          <div className="mt-7 flex flex-wrap items-end justify-between gap-6">
            <p className="max-w-[40ch] text-lg/7 text-muted-foreground">
              {lead}
            </p>
            <div className="flex flex-wrap gap-3">
              <a className="home-button primary large" href="/docs/">
                Get started
              </a>
              <Install className="bg-background max-sm:hidden" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
