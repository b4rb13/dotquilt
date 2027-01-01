/** Five cards, each named after its component, that load for as long as one button is held. */
import { type KeyboardEvent, useRef, useState } from 'react';
import {
  Activity,
  Bars,
  Chat,
  Invoices,
  Line,
  Total,
} from '@/components/live/demos';
import { useLoads, useSeen } from '@/components/live/loads';
import { Tile } from '@/components/live/tile';

export function Hold() {
  const wall = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState(false);
  const loads = useLoads([900, 1200, 1500, 1800, 1050, 1350], {
    hold: held,
    // Letting go answers at once, one card after another.
    again: [120, 240, 360, 480, 600, 720],
    go: useSeen(wall, '0px 0px -20% 0px'),
  });
  const key = (event: KeyboardEvent, down: boolean) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    setHeld(down);
  };
  const release = () => setHeld(false);
  return (
    <section
      className="px-4 py-24 md:px-8 md:py-36"
      aria-labelledby="hold-title"
      data-wall
    >
      <div className="mb-12 flex flex-wrap items-end justify-between gap-8">
        <div>
          <h2
            id="hold-title"
            className="display text-[clamp(min(2.25rem,11.5vw),5.4vw,4.75rem)]"
          >
            Hold it. Let it go.
          </h2>
          <p className="mt-5 max-w-[46ch] text-lg/7 text-muted-foreground">
            Everything below stays loading for as long as you press. Release,
            and the data lands.
          </p>
        </div>
        <button
          type="button"
          aria-pressed={held}
          data-hold
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setHeld(true);
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onBlur={release}
          onKeyDown={(event) => key(event, true)}
          onKeyUp={(event) => key(event, false)}
          onContextMenu={(event) => event.preventDefault()}
          className="relative h-16 w-full touch-none overflow-hidden rounded-xl border border-input bg-card text-base font-medium select-none sm:w-72"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 origin-left bg-primary transition-transform duration-500 ease-settle motion-reduce:transition-none rtl:origin-right"
            style={{ transform: `scaleX(${held ? 1 : 0})` }}
          />
          <span
            className={`relative transition-colors duration-200 ${held ? 'text-primary-foreground' : ''}`}
          >
            {held ? 'Release to load' : 'Press and hold'}
          </span>
        </button>
      </div>
      <div ref={wall} className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Tile
          title="Revenue by week"
          docs={['ChartLoader', '/docs/components/chart-loader/']}
          className="md:col-span-2 lg:col-span-4"
        >
          <Line {...loads.at(3)} height={240} />
        </Tile>
        <Tile
          title="This week"
          docs={['TextLoader', '/docs/components/text-loader/']}
          className="md:col-span-2"
        >
          <div className="grid h-full content-between gap-6">
            <p className="text-5xl font-medium tracking-tight">
              <Total {...loads.at(0)} label="Revenue this week" />
            </p>
            <Bars {...loads.at(1)} />
          </div>
        </Tile>
        <Tile
          title="Activity"
          docs={['Skeleton', '/docs/components/skeleton/']}
          className="lg:col-span-2"
        >
          <Activity {...loads.at(4)} />
        </Tile>
        <Tile
          title="Assistant"
          docs={['TypingDots', '/docs/components/typing-dots/']}
          className="lg:col-span-2"
        >
          <Chat {...loads.at(5)} />
        </Tile>
        <Tile
          title="Invoices"
          docs={['TableLoader', '/docs/components/table-loader/']}
          className="md:col-span-2"
        >
          <Invoices {...loads.at(2)} />
        </Tile>
      </div>
    </section>
  );
}
