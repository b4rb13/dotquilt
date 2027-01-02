/**
 * Whole app screens. Each part waits for its own request, and the strip below
 * a screen shows when each one lands.
 */

import { LoadingRegion, SkeletonLine } from '@dotquilt/react';
import {
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDeviceTablet,
  IconRefresh,
} from '@tabler/icons-react';
import { type ReactNode, useRef, useState } from 'react';
import { Activity, Chat, Invoices, Line, Total } from '@/components/live/demos';
import { type Loads, useLoads, useSeen } from '@/components/live/loads';
import { Place, STAYS } from '@/components/live/scenes';
import { Tile } from '@/components/live/tile';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const KPIS = [
  ['Revenue', '$48,210', 'Up 8.2%'],
  ['Customers', '1,284', 'Up 3.1%'],
  ['Refund rate', '0.8%', 'Down 0.2 points'],
] as const;
const Finance = ({ loads }: { loads: Loads }) => (
  <div className="grid gap-4 p-2 min-[361px]:p-4 @xl:grid-cols-6 @3xl:p-6">
    <h3 className="text-xl font-medium tracking-tight @xl:col-span-6">
      Overview
    </h3>
    {KPIS.map(([name, value, note]) => (
      <Tile key={name} title={name} className="@xl:col-span-2">
        <p className="text-3xl font-medium tracking-tight">
          <Total {...loads.at(0)} value={value} label={name} />
        </p>
        {/* The change belongs to the figure, so it waits with it. */}
        <LoadingRegion
          aria-label={`${name}, change`}
          state={loads.at(0).ready ? 'ready' : 'pending'}
          cycle={String(loads.cycle)}
          className="mt-1"
          placeholder={<SkeletonLine style={{ width: '7rem' }} />}
        >
          <p className="text-sm text-muted-foreground">{note}</p>
        </LoadingRegion>
      </Tile>
    ))}
    <Tile title="Revenue by week" className="@xl:col-span-6 @3xl:col-span-4">
      <Line {...loads.at(2)} height={210} />
    </Tile>
    <Tile title="Activity" className="@xl:col-span-6 @3xl:col-span-2">
      <Activity {...loads.at(1)} />
    </Tile>
    <Tile title="Invoices" className="@xl:col-span-6">
      <Invoices {...loads.at(3)} />
    </Tile>
  </div>
);

const PEOPLE = [
  ['AR', 'Ana Ribeiro', 'The March invoice'],
  ['TS', 'Tomás Silva', 'Print run'],
  ['IC', 'Inês Costa', 'Holiday hours'],
  ['RA', 'Rui Almeida', 'New address'],
] as const;
const Inbox = ({ loads }: { loads: Loads }) => (
  <div className="grid min-h-130 @3xl:grid-cols-[280px_minmax(0,1fr)]">
    <div className="border-e @max-3xl:hidden">
      <h3 className="p-5 text-xl font-medium tracking-tight">Inbox</h3>
      {PEOPLE.map(([initials, name, subject], i) => (
        <div
          key={initials}
          className={`flex items-center gap-3 px-5 py-3 ${i ? '' : 'bg-muted'}`}
        >
          <Avatar className="size-9">
            <AvatarFallback className="text-[0.8125rem]">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 text-sm">
            <span className="block">{name}</span>
            <span className="block truncate text-muted-foreground">
              {subject}
            </span>
          </span>
        </div>
      ))}
    </div>
    <div className="mx-auto grid w-full max-w-160 content-center gap-8 p-2 min-[361px]:p-5">
      <Chat
        {...loads.at(0)}
        ask="Can you check the March invoice for Ana?"
        reply="It was sent on Mar 4 for $1,240 and paid on Mar 19. Nothing is open."
      />
      <Chat
        {...loads.at(1)}
        ask="And her next one?"
        reply="The April invoice goes out on Friday, for the same amount."
      />
      <div className="rounded-xl border p-3 min-[361px]:p-4">
        <Invoices {...loads.at(2)} />
      </div>
    </div>
  </div>
);

const FILTERS = Object.keys(STAYS);
const Stays = ({ loads }: { loads: Loads }) => {
  const [filter, setFilter] = useState('Lake');
  return (
    <div className="p-4 @3xl:p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-medium tracking-tight">Weekend in June</h3>
        <fieldset className="flex gap-1" aria-label="Near">
          {FILTERS.map((name) => (
            <Button
              key={name}
              variant={name === filter ? 'secondary' : 'ghost'}
              aria-pressed={name === filter}
              className="h-9 px-3.5 text-sm max-md:h-11"
              onClick={() => {
                setFilter(name);
                loads.reload();
              }}
            >
              {name}
            </Button>
          ))}
        </fieldset>
      </div>
      <div className="grid gap-x-4 gap-y-7 @xl:grid-cols-2 @4xl:grid-cols-3">
        {/* A card keeps its place when its content changes, as a slot does. */}
        {STAYS[filter].map(([name, price], i) => (
          <Place
            key={['a', 'b', 'c', 'd', 'e', 'f'][i]}
            {...loads.at(i % 4)}
            name={name}
            price={price}
            height={170}
          />
        ))}
      </div>
    </div>
  );
};

const APPS = [
  {
    id: 'dashboard',
    name: 'Finance dashboard',
    text: 'Totals, a chart, a feed and a table, each on its own request.',
    View: Finance,
    parts: [
      ['Totals', 0.3],
      ['Activity', 0.5],
      ['Chart', 0.75],
      ['Invoices', 1],
    ],
  },
  {
    id: 'inbox',
    name: 'Assistant inbox',
    text: 'Replies that arrive while you read, and a table inside the thread.',
    View: Inbox,
    parts: [
      ['First reply', 0.5],
      ['Second reply', 0.8],
      ['Invoices', 1],
    ],
  },
  {
    id: 'stays',
    name: 'Places to stay',
    text: 'A photo grid that reloads with every filter, without moving.',
    View: Stays,
    parts: [
      ['First photos', 0.4],
      ['Second', 0.6],
      ['Third', 0.8],
      ['Last', 1],
    ],
  },
] as const;
const NETWORK = { Fast: 700, Normal: 1900, Slow: 4500 };
type Speed = keyof typeof NETWORK;
const SCREENS = {
  Desktop: ['100%', IconDeviceDesktop],
  Tablet: ['768px', IconDeviceTablet],
  Phone: ['390px', IconDeviceMobile],
} as const;
type Screen = keyof typeof SCREENS;

const item = 'h-9 px-3 text-sm max-md:h-11';

/** `code` holds each app's source, drawn by the page. */
function Frame({ app, code }: { app: (typeof APPS)[number]; code: ReactNode }) {
  const [speed, setSpeed] = useState<Speed>('Normal');
  const [screen, setScreen] = useState<Screen>('Desktop');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ms = NETWORK[speed];
  const loads = useLoads(
    app.parts.map(([, share]) => share * ms),
    { go: useSeen(box, '0px 0px -25% 0px') },
  );
  return (
    <section id={app.id} className="scroll-mt-24 pb-24" aria-label={app.name}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-medium tracking-tight">{app.name}</h2>
          <p className="mt-1.5 text-muted-foreground">{app.text}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-md:w-full">
          <ToggleGroup
            aria-label="Network"
            value={[speed]}
            deselectable={false}
            onValueChange={([next]) => {
              if (!next) return;
              setSpeed(next as Speed);
              loads.reload();
            }}
            variant="outline"
            spacing={0}
            className="max-md:w-full"
          >
            {Object.keys(NETWORK).map((name) => (
              <ToggleGroupItem
                key={name}
                value={name}
                className={`${item} max-md:flex-1`}
              >
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <ToggleGroup
            aria-label="Screen size"
            value={[screen]}
            deselectable={false}
            onValueChange={([next]) => {
              if (next) setScreen(next as Screen);
            }}
            variant="outline"
            spacing={0}
            className="max-md:hidden"
          >
            {Object.entries(SCREENS).map(([name, [, Icon]]) => (
              <ToggleGroupItem
                key={name}
                value={name}
                aria-label={name}
                title={name}
                className={item}
              >
                <Icon />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button
            variant="outline"
            className={`${item} max-md:flex-1`}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? 'Hide code' : 'Code'}
          </Button>
          <Button
            className={`gap-1.5 ${item} max-md:flex-1`}
            onClick={loads.reload}
          >
            <IconRefresh />
            Load again
          </Button>
        </div>
      </div>
      <div className="mb-5" hidden={!open} data-app-code>
        {code}
      </div>
      <div
        ref={box}
        className="overflow-hidden rounded-xl border bg-clip-padding bg-[radial-gradient(var(--input)_1px,transparent_1.4px)] bg-size-[14px_14px]"
      >
        <div
          className="@container mx-auto bg-background [--stage:var(--background)] transition-[max-width] duration-700 ease-settle motion-reduce:transition-none"
          style={{ maxWidth: SCREENS[screen][0] }}
          data-screen
        >
          <app.View loads={loads} />
        </div>
        {/* One set of columns, so every bar in a column starts and ends in line. */}
        <ul className="grid grid-cols-[auto_1fr_auto] gap-x-3 border-t bg-card px-5 py-3 sm:grid-cols-[repeat(2,auto_1fr_auto)] sm:pe-0 lg:grid-cols-[repeat(4,auto_1fr_auto)]">
          {app.parts.map(([name, share], i) => (
            <li
              key={name}
              className="col-span-3 grid grid-cols-subgrid items-center py-1.5 text-[0.8125rem]"
            >
              <span>{name}</span>
              <span className="relative h-1.5 bg-[radial-gradient(circle,var(--muted-foreground)_1.2px,transparent_1.6px)] bg-size-[6px_6px]">
                <span
                  key={loads.cycle}
                  className="absolute inset-0 origin-left rounded-full bg-primary transition-transform duration-500 ease-settle motion-reduce:transition-none rtl:origin-right"
                  style={{ transform: `scaleX(${loads.ready[i] ? 1 : 0})` }}
                />
              </span>
              <span className="text-muted-foreground tabular-nums sm:pe-5">
                {((share * ms) / 1000).toFixed(1)} s
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export const Dashboard = ({ children }: { children?: ReactNode }) => (
  <Frame app={APPS[0]} code={children} />
);
export const InboxApp = ({ children }: { children?: ReactNode }) => (
  <Frame app={APPS[1]} code={children} />
);
export const StaysApp = ({ children }: { children?: ReactNode }) => (
  <Frame app={APPS[2]} code={children} />
);
