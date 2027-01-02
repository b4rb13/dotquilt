/** Real Dotquilt loaders around real shadcn/ui content. */
import {
  ChartLoader,
  LoadingRegion,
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

export const region = ({ cycle, ready }: Load) => ({
  state: ready ? ('ready' as const) : ('pending' as const),
  cycle,
});
const series = (cycle: number) => SERIES[cycle % SERIES.length] ?? [];
const COLUMNS = [
  { kind: 'text', width: 31 },
  { kind: 'number', width: 21, align: 'start' },
  { kind: 'badge', width: 28 },
  { kind: 'text', width: 20, align: 'end' },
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

const invoiceTable =
  'w-full table-fixed bg-(--stage,var(--card)) text-start text-sm tabular-nums max-[360px]:text-[0.8125rem]';
// Known before the rows, so they stay on screen while the rows load.
const headings = (
  <thead className="text-muted-foreground">
    <tr className="h-10 border-b">
      <th className="w-[31%] pe-1 text-start font-normal">Customer</th>
      <th className="w-[21%] pe-1 text-start font-normal">Amount</th>
      <th className="w-[28%] pe-1 text-start font-normal">Status</th>
      <th className="w-[20%] text-end font-normal">Due</th>
    </tr>
  </thead>
);

export function Invoices({ marks, ...load }: DemoProps) {
  return (
    <LoadingRegion
      aria-label="Invoices"
      // Draws the lines between the waiting rows, so they stay while marks
      // become words. The table covers them: its rows grow with the text.
      className="bg-[repeating-linear-gradient(#0000_0_39px,var(--border)_0_40px)] bg-size-[100%_calc(100%-1px)] bg-no-repeat"
      {...region(load)}
      placeholder={
        <>
          <table className={invoiceTable}>{headings}</table>
          {/* The cells have no padding: marks start 4 px in and end 10 px
              before. The headings' own table is a border taller than its row. */}
          <TableLoader
            className="-me-2.5 -ms-1 -mt-px w-auto"
            rows={4}
            rowHeight={40}
            columns={COLUMNS}
            {...marks}
          />
        </>
      }
    >
      <table className={invoiceTable}>
        {headings}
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
              <td className="truncate text-end">{due}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </LoadingRegion>
  );
}

const feedRow =
  'grid min-h-13 grid-cols-[36px_minmax(0,1fr)] items-center gap-3 py-1';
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

export function Note({ marks, ...load }: DemoProps) {
  return (
    <LoadingRegion
      aria-label="Meeting notes"
      {...region(load)}
      placeholder={
        <SkeletonText className="text-sm/6" fit="text" lines={3} {...marks} />
      }
    >
      <p className="text-sm/6 text-muted-foreground">
        We agreed to send the spring catalogue on Friday. Ana checks the photos,
        Rui confirms the print run, and the new price list goes out with it.
      </p>
    </LoadingRegion>
  );
}
