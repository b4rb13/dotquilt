/** The loader being designed, in the place it lives. */
import {
  ChartLoader,
  LoadingRegion,
  SkeletonBlock,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '@dotquilt/react';
import type { TargetProvider } from 'dotquilt/chart';
import { type ComponentProps, useMemo } from 'react';
import { bars, INVOICES, line, points, WEEKS } from '@/components/live/data';
import { Desk } from '@/components/live/desk';
import type { Load } from '@/components/live/loads';
import { Badge } from '@/components/ui/badge';
import { animationsOf, deals } from '../examples/live';
import { textMask } from '../examples/recipes';
import { recipe, type Settings } from './settings';

const texts = {
  number: '$48,210',
  label: 'Shipped, Nov 2',
  international: 'こんにちは世界',
};
const cloud = (w: number, h: number) =>
  deals.map(([x = 0, y = 0]) => ({ x: (x / 320) * w, y: h - (y / 180) * h }));

export function Stage({ settings, load }: { settings: Settings; load: Load }) {
  const current = recipe(settings);
  const key = JSON.stringify([
    current.idle,
    current.handoff,
    current.idleOptions,
    current.handoffOptions,
  ]);
  // The loaders' types name each family's animations; here they come by name.
  const animations = useMemo(
    () => animationsOf(...(JSON.parse(key) as Parameters<typeof animationsOf>)),
    [key],
  ) as never;
  const marks = {
    mark: settings.mark as ComponentProps<typeof SkeletonBlock>['mark'],
    speed: settings.speed,
    pointerResponse: settings.pointer,
    animations,
  };
  const owner = {
    state: load.ready ? ('ready' as const) : ('pending' as const),
    cycle: String(load.cycle),
    timing:
      settings.duration === 'auto'
        ? undefined
        : { duration: Number(settings.duration) },
  };

  if (settings.component === 'text')
    return (
      <div className="grid gap-2">
        <span className="text-sm text-muted-foreground">
          {current.value?.caption ??
            (settings.sample === 'number'
              ? 'Revenue this month'
              : 'Latest order')}
        </span>
        <p className="text-5xl font-medium tracking-tight wrap-anywhere max-sm:text-4xl">
          <TextLoader
            key={settings.sample}
            aria-label={current.title}
            mask={textMask(current)}
            {...marks}
            {...owner}
          >
            {load.ready
              ? (current.value?.text ??
                texts[settings.sample as keyof typeof texts])
              : ''}
          </TextLoader>
        </p>
      </div>
    );

  if (settings.component === 'chart') {
    const { variant } = settings;
    const target: TargetProvider = ({ width, height }) =>
      !load.ready
        ? null
        : variant === 'bar'
          ? { kind: 'bar', bars: bars(WEEKS, width, height), baseline: height }
          : variant === 'scatter'
            ? { kind: 'scatter', points: cloud(width, height) }
            : {
                kind: 'line',
                points: points(WEEKS, width, height),
                baseline: height,
              };
    return (
      <LoadingRegion
        key={variant}
        aria-label="Revenue by week"
        {...owner}
        placeholder={
          <ChartLoader
            variant={variant}
            {...marks}
            style={{ height: 220 }}
            targetProvider={target}
          />
        }
      >
        <svg
          className="series h-55 w-full overflow-visible"
          viewBox="0 0 300 100"
          preserveAspectRatio="none"
          role="img"
          aria-label="Revenue by week, rising"
        >
          {variant === 'line' && <path d={line(WEEKS, 300, 100)} />}
          {variant === 'bar' &&
            bars(WEEKS, 300, 100).map((bar) => (
              <rect key={bar.x} {...bar} fill="var(--primary)" />
            ))}
          {variant === 'scatter' &&
            // A zero-length line with round ends: a dot that doesn't stretch.
            cloud(300, 100).map((p) => (
              <path
                key={p.x}
                d={`M${p.x} ${p.y}h.01`}
                style={{ strokeWidth: 8 }}
              />
            ))}
        </svg>
      </LoadingRegion>
    );
  }

  if (settings.component === 'table')
    return (
      <LoadingRegion
        aria-label="Invoices"
        {...owner}
        placeholder={
          <TableLoader
            rows={settings.rows}
            rowHeight={40}
            columns={[
              { kind: 'text', width: 1.6 },
              { kind: 'number' },
              { kind: 'badge' },
            ]}
            {...marks}
          />
        }
      >
        <table className="w-full table-fixed text-sm tabular-nums">
          <tbody>
            {[...INVOICES, ...INVOICES]
              .slice(0, settings.rows)
              .map(([customer, amount, status], i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows repeat
                <tr key={i} className="h-10 border-b last:border-0">
                  <td className="w-[44%] truncate">{customer}</td>
                  <td className="w-[28%]">{amount}</td>
                  <td className="w-[28%]">
                    <Badge variant="secondary" className="text-[0.8125rem]">
                      {status}
                    </Badge>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </LoadingRegion>
    );

  if (settings.component === 'typing') {
    const bubble = 'w-fit max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm/6';
    return (
      <div className="grid gap-3">
        <p
          className={`${bubble} ms-auto rounded-ee-md bg-primary text-primary-foreground`}
        >
          When is the Globex invoice due?
        </p>
        <div className="min-h-19">
          <LoadingRegion
            aria-label="Assistant reply"
            {...owner}
            placeholder={
              <div className={`${bubble} rounded-es-md bg-muted`}>
                <TypingDots
                  mark={marks.mark}
                  speed={marks.speed}
                  count={settings.count}
                />
              </div>
            }
          >
            <p className={`${bubble} rounded-es-md bg-muted`}>
              It was due on Oct 28. Want me to send a reminder?
            </p>
          </LoadingRegion>
        </div>
      </div>
    );
  }

  return (
    <LoadingRegion
      aria-label="Article"
      {...owner}
      placeholder={
        <div className="grid gap-4">
          <SkeletonBlock {...marks} style={{ height: 120 }} />
          <SkeletonText
            className="text-sm/6"
            fit="text"
            lines={settings.lines}
            {...marks}
          />
        </div>
      }
    >
      <div className="grid gap-4">
        <div className="overflow-hidden rounded-(--dotquilt-radius)">
          <Desk className="w-full rounded-lg" height={120} />
        </div>
        <div className="text-sm/6">
          <p className="font-medium">Closing the quarter calmly</p>
          <p className="text-muted-foreground">
            How the finance team cut month-end from five days to two, and what
            they stopped doing along the way.
          </p>
        </div>
      </div>
    </LoadingRegion>
  );
}
