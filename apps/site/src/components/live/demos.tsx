/** Real Dotquilt loaders around real shadcn/ui content. */
import {
  ChartLoader,
  LoadingRegion,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '@dotquilt/react';
import type { ComponentProps } from 'react';
import {
  bars,
  FEED,
  INVOICES,
  line,
  points,
  SERIES,
  TOTALS,
} from '@/components/live/data';
import type { Load } from '@/components/live/loads';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

type Marks = Pick<
  ComponentProps<typeof SkeletonLine>,
  'mark' | 'speed' | 'pointerResponse'
>;
/** One card: its load, and how its marks look and move. */
export interface DemoProps extends Load {
  marks?: Marks;
  height?: number | string;
}

const region = ({ cycle, ready }: Load) => ({
  state: ready ? ('ready' as const) : ('pending' as const),
  cycle: String(cycle),
});
const series = (cycle: number) => SERIES[cycle % SERIES.length] ?? [];
const COLUMNS = [
  { kind: 'text', width: 30 },
  { kind: 'number', width: 22 },
  { kind: 'badge', width: 26 },
  { kind: 'date', width: 22 },
] as const;

export function Total({
  value,
  label = 'Total',
  marks,
  ...load
}: DemoProps & { value?: string; label?: string }) {
  const text = value ?? TOTALS[load.cycle % TOTALS.length] ?? '';
  return (
    <TextLoader
      aria-label={label}
      mask={text.replace(/\d/g, '0')}
      {...marks}
      {...region(load)}
    >
      {load.ready ? text : ''}
    </TextLoader>
  );
}

export function Line({
  height = 180,
  values: own,
  marks,
  ...load
}: DemoProps & { values?: readonly number[] }) {
  const values = own ?? series(load.cycle);
  return (
    <LoadingRegion
      aria-label="Revenue by week"
      {...region(load)}
      placeholder={
        <ChartLoader
          variant="line"
          {...marks}
          style={{ height }}
          targetProvider={(box) =>
            load.ready
              ? {
                  kind: 'line',
                  points: points(values, box.width, box.height),
                  baseline: box.height,
                }
              : null
          }
        />
      }
    >
      <svg
        className="series w-full overflow-visible"
        style={{ height }}
        viewBox="0 0 300 100"
        preserveAspectRatio="none"
        role="img"
        aria-label="Revenue by week, rising"
      >
        <path d={line(values, 300, 100)} />
      </svg>
    </LoadingRegion>
  );
}

export function Bars({ height = 150, marks, ...load }: DemoProps) {
  const values = series(load.cycle + 1).slice(0, 8);
  return (
    <LoadingRegion
      aria-label="Orders by day"
      {...region(load)}
      placeholder={
        <ChartLoader
          variant="bar"
          bars={values.length}
          {...marks}
          style={{ height }}
          targetProvider={(box) =>
            load.ready
              ? {
                  kind: 'bar',
                  bars: bars(values, box.width, box.height),
                  baseline: box.height,
                }
              : null
          }
        />
      }
    >
      <svg
        className="w-full"
        style={{ height }}
        viewBox="0 0 300 100"
        preserveAspectRatio="none"
        role="img"
        aria-label="Orders by day"
      >
        {bars(values, 300, 100).map((bar, i) => (
          <rect
            key={bar.x}
            {...bar}
            fill="var(--primary)"
            opacity={i === 7 ? 1 : 0.55}
          />
        ))}
      </svg>
    </LoadingRegion>
  );
}

export function Invoices({ marks, ...load }: DemoProps) {
  return (
    <LoadingRegion
      aria-label="Invoices"
      {...region(load)}
      placeholder={
        <TableLoader rows={5} rowHeight={40} columns={COLUMNS} {...marks} />
      }
    >
      <table className="w-full table-fixed text-start text-sm tabular-nums max-[360px]:text-[0.8125rem]">
        <thead className="text-muted-foreground">
          <tr className="h-10 border-b">
            <th className="w-[31%] pe-1 text-start font-normal">Customer</th>
            <th className="w-[21%] pe-1 text-start font-normal">Amount</th>
            <th className="w-[28%] pe-1 text-start font-normal">Status</th>
            <th className="w-[20%] text-start font-normal">Due</th>
          </tr>
        </thead>
        <tbody>
          {INVOICES.map(([customer, amount, status, due]) => (
            <tr key={customer} className="h-10 border-b last:border-0">
              <td className="truncate pe-1">{customer}</td>
              <td className="truncate pe-1">{amount}</td>
              <td>
                <Badge
                  variant={status === 'Overdue' ? 'destructive' : 'secondary'}
                  className="text-[0.8125rem] max-[360px]:px-1.5 max-[360px]:text-xs"
                >
                  {status}
                </Badge>
              </td>
              <td className="truncate pe-1">{due}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </LoadingRegion>
  );
}

const feedRow = 'grid h-13 grid-cols-[36px_minmax(0,1fr)] items-center gap-3';
const feedWidths = ['78%', '92%', '70%'];
export function Activity({ marks, ...load }: DemoProps) {
  return (
    <LoadingRegion
      aria-label="Activity"
      {...region(load)}
      placeholder={
        <div>
          {FEED.map((item, i) => (
            <div key={item.from} className={feedRow}>
              <SkeletonCircle {...marks} style={{ width: 36, height: 36 }} />
              <SkeletonLine {...marks} style={{ width: feedWidths[i] }} />
            </div>
          ))}
        </div>
      }
    >
      <ul>
        {FEED.map((item) => (
          <li key={item.from} className={feedRow}>
            <Avatar className="size-9">
              <AvatarFallback className="text-[0.8125rem]">
                {item.from}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block text-sm max-[360px]:text-[0.8125rem]">
                {item.text}
              </span>
              <span className="text-[0.8125rem] text-muted-foreground">
                {item.time}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}

const bubble = 'w-fit max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm/6';
export function Chat({
  ask = 'When is the Globex invoice due?',
  reply = 'It was due on Oct 28, so it is overdue. Want me to draft a reminder?',
  marks,
  ...load
}: DemoProps & { ask?: string; reply?: string }) {
  return (
    <div className="grid gap-3">
      <p
        className={`${bubble} ms-auto rounded-ee-md bg-primary text-primary-foreground`}
      >
        {ask}
      </p>
      <div className="min-h-19">
        <LoadingRegion
          aria-label="Assistant reply"
          {...region(load)}
          placeholder={
            <div className={`${bubble} rounded-es-md bg-muted`}>
              <TypingDots mark={marks?.mark} speed={marks?.speed} />
            </div>
          }
        >
          <p className={`${bubble} rounded-es-md bg-muted`}>{reply}</p>
        </LoadingRegion>
      </div>
    </div>
  );
}

/** A drawn stand-in for a photo. */
export function Hills({
  hue,
  height,
}: {
  hue: number;
  height: number | string;
}) {
  const tone = (l: number, c: number, turn = 0) =>
    `oklch(${l} ${c} ${hue + turn})`;
  return (
    <svg
      className="w-full rounded-lg"
      style={{ height }}
      viewBox="0 0 320 150"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Hills at dusk"
    >
      <rect width="320" height="150" fill={tone(0.5, 0.07, 20)} />
      <rect
        y="60"
        width="320"
        height="60"
        fill={tone(0.62, 0.07, 40)}
        opacity=".5"
      />
      <circle cx="232" cy="52" r="17" fill={tone(0.94, 0.04, 60)} />
      <path
        d="M0 92 58 48l34 26 48-44 62 58 44-30 74 46v60H0z"
        fill={tone(0.38, 0.055)}
      />
      <path
        d="M0 112c50-26 92-22 138-6s106 8 182-14v58H0z"
        fill={tone(0.29, 0.045)}
      />
      <path d="M0 132c80-12 200 8 320-6v24H0z" fill={tone(0.2, 0.03)} />
    </svg>
  );
}
export function Place({
  name = 'Cabin above the lake',
  price = '$180',
  hue = 205,
  height = 150,
  marks,
  ...load
}: DemoProps & { name?: string; price?: string; hue?: number }) {
  return (
    <LoadingRegion
      aria-label={name}
      {...region(load)}
      placeholder={
        <div className="grid gap-3">
          <SkeletonBlock {...marks} style={{ height }} />
          {/* Each line in the box of the text it stands for: 20 px. */}
          <div className="grid">
            <div className="flex h-5 items-center">
              <SkeletonLine {...marks} style={{ width: '72%' }} />
            </div>
            <div className="flex h-5 items-center">
              <SkeletonLine {...marks} style={{ width: '44%' }} />
            </div>
          </div>
        </div>
      }
    >
      <div>
        <Hills hue={hue} height={height} />
        <p className="mt-3 text-sm font-medium">{name}</p>
        <p className="text-sm text-muted-foreground">
          Two nights, from {price}
        </p>
      </div>
    </LoadingRegion>
  );
}

export function Note({ marks, ...load }: DemoProps) {
  return (
    <LoadingRegion
      aria-label="Meeting notes"
      {...region(load)}
      placeholder={<SkeletonText lines={4} {...marks} />}
    >
      <p className="text-sm/6 text-muted-foreground">
        We agreed to send the spring catalogue on Friday. Ana checks the photos,
        Rui confirms the print run, and the new price list goes out with it.
      </p>
    </LoadingRegion>
  );
}
