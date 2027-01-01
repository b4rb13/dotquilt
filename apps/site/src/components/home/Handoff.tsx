/**
 * What makes these skeletons different: one message whose placeholder turns
 * into it, at a speed slow enough to follow, or refreshes without hiding.
 */
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/react';
import { useEffect, useRef, useState } from 'react';
import { useSeen } from '@/components/live/loads';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** The handoff's length. The runtime skips one over four seconds. */
const SPEEDS = { 'Full speed': 1100, Half: 2200, Third: 3300 };
type Speed = keyof typeof SPEEDS;
const STEPS = [
  [
    'pending',
    'Waiting',
    'The dots hold the space, so nothing on the page jumps.',
  ],
  [
    'ready',
    'Arriving',
    'Each dot travels to the real text. Lines grow or shrink to their true length, the circle becomes the avatar, and your content wipes in as the dots leave.',
  ],
  [
    'refreshing',
    'Refreshing',
    'New data for content that is already there: it stays readable and usable, under one row of dots. Then only what changed shows as dots for a moment.',
  ],
] as const;
type State = (typeof STEPS)[number][0];
/** What each refresh brings: the message was edited, then read. */
const EDITIONS = [
  { time: '9:41', phase: 'second' },
  { time: '9:52, edited', phase: 'third' },
  { time: '10:05, edited', phase: 'final' },
];
const row = 'grid grid-cols-[48px_minmax(0,1fr)] gap-4';

export function Handoff() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, '0px 0px -25% 0px');
  const [speed, setSpeed] = useState<Speed>('Full speed');
  const [load, setLoad] = useState<{ cycle: number; state: State }>({
    cycle: 0,
    state: 'pending',
  });
  const { cycle, state } = load;
  const [edition, setEdition] = useState(0);
  useEffect(() => {
    if (!seen || state === 'ready') return;
    const timer = setTimeout(
      () => {
        // The new message and the state change together.
        if (state === 'refreshing') setEdition((n) => n + 1);
        setLoad({ cycle, state: 'ready' });
      },
      state === 'pending' ? 1600 : 3000,
    );
    return () => clearTimeout(timer);
  }, [seen, cycle, state]);
  const message = EDITIONS[edition % EDITIONS.length] ?? EDITIONS[0];
  const go = (next: State) =>
    setLoad((now) => ({ cycle: now.cycle + 1, state: next }));

  return (
    <section
      className="grid *:min-w-0 items-center gap-x-16 gap-y-12 border-t px-4 py-24 md:px-8 md:py-36 lg:grid-cols-2"
      aria-labelledby="handoff-title"
      data-handoff
    >
      <div>
        <h2
          id="handoff-title"
          className="display max-w-[13ch] text-[clamp(min(2.25rem,11.5vw),5.4vw,4.75rem)]"
        >
          The dots become your content.
        </h2>
        <p className="mt-5 max-w-[46ch] text-lg/7 text-muted-foreground">
          Most skeletons shimmer, then vanish. These take the shape of what
          arrived, then hand over to it. That is the work of{' '}
          <a
            href="/docs/components/loading-region/"
            className="text-foreground underline decoration-(--input) underline-offset-4 transition-colors duration-320 ease-settle hover:decoration-current"
          >
            LoadingRegion
          </a>
          , which goes around your content.
        </p>
        <ol className="mt-10 max-w-[54ch]">
          {STEPS.map(([key, name, text]) => (
            <li
              key={key}
              className="grid gap-x-6 gap-y-1 border-t py-4 sm:grid-cols-[110px_minmax(0,1fr)]"
              data-on={key === state || undefined}
            >
              <span
                className={`font-medium transition-colors duration-320 ease-settle ${key === state ? 'text-primary' : ''}`}
              >
                {name}
              </span>
              <span className="text-[0.9375rem]/6 text-muted-foreground">
                {text}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div ref={box} className="grid gap-4">
        <Card className="py-0">
          <CardContent className="px-5 py-10 sm:px-10 sm:py-14">
            <LoadingRegion
              aria-label="Message"
              state={state}
              cycle={String(cycle)}
              refreshEffect="changes"
              timing={{ duration: SPEEDS[speed] }}
              placeholder={
                <div className={row}>
                  <SkeletonCircle style={{ width: 48, height: 48 }} />
                  <SkeletonText lines={4} />
                </div>
              }
            >
              <article className={row}>
                <Avatar className="size-12">
                  <AvatarFallback className="text-base">IC</AvatarFallback>
                </Avatar>
                <div className="text-base/7">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="font-medium">Inês Costa</h3>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {message?.time}
                    </p>
                  </div>
                  <p className="text-muted-foreground">
                    The new layouts are approved. I've attached the final files
                    and the invoice for the <span>{message?.phase}</span> phase.
                  </p>
                </div>
              </article>
            </LoadingRegion>
          </CardContent>
        </Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ToggleGroup
            aria-label="Speed of the handoff"
            value={[speed]}
            deselectable={false}
            onValueChange={([next]) => {
              if (!next) return;
              setSpeed(next as Speed);
              go('pending');
            }}
            variant="outline"
            spacing={0}
          >
            {Object.keys(SPEEDS).map((name) => (
              <ToggleGroupItem
                key={name}
                value={name}
                className="h-10 text-sm group-data-[spacing=0]/toggle-group:px-[8px] max-md:h-11"
              >
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="h-10 px-4 text-sm max-md:h-11"
              onClick={() => go('refreshing')}
            >
              Refresh
            </Button>
            <Button
              className="h-10 px-4 text-sm max-md:h-11"
              onClick={() => go('pending')}
            >
              Load again
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
