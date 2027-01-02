'use client';
import {
  LoadingRegion,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '@dotquilt/react';
import Link from 'next/link';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useState,
} from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { months, RevenueBars, RevenueLine } from '../charts/charts';
import { buttonClass, ThemeToggle } from '../theme-toggle';

type Mark = 'dot' | 'dash' | 'square';

/** What the controls at the top set for every case. */
interface Settings {
  mark: Mark;
  /** How long the data takes, in ms. */
  delay: number;
  /** Keeps every case loading. */
  hold: boolean;
  timing: { duration: number } | undefined;
  /** Goes up with each Play all. */
  round: number;
}
const LabSettings = createContext<Settings>({
  mark: 'dot',
  delay: 1500,
  hold: false,
  timing: undefined,
  round: 0,
});

const people = [
  ['Ana Kovač', 'Design engineer'],
  ['Sam Okafor', 'Data lead'],
  ['Mina Park', 'Researcher'],
  ['Tomás Silva', 'Studio lead'],
  ['Lena Fischer', 'Product manager'],
  ['Arman Petrosyan', 'Front-end engineer'],
] as const;
const products = [
  ['Walnut desk', '$640'],
  ['Reading lamp', '$85'],
  ['Linen armchair', '$720'],
  ['Oak shelf', '$210'],
  ['Wool rug, 160 by 230 cm', '$390'],
  ['Desk clock', '$48'],
] as const;
const orders = ['Paid', 'Open', 'Overdue'] as const;

const numbered = (count: number) =>
  Array.from({ length: count }, (_, i) => i + 1);
const pick = <T,>(list: readonly T[], n: number) =>
  list[(n - 1) % list.length] as T;

/**
 * One request, as if from an API: `ready` turns true once the data is here.
 * A new `key`, Play all, or `replay` starts it again.
 */
function useRequest(key = '') {
  const { delay, hold, round } = useContext(LabSettings);
  const [own, setOwn] = useState(0);
  const cycle = `${round}-${own}-${key}`;
  const [done, setDone] = useState('');
  useEffect(() => {
    if (hold) {
      setDone('');
      return;
    }
    const timer = setTimeout(() => setDone(cycle), delay);
    return () => clearTimeout(timer);
  }, [cycle, delay, hold]);
  return {
    cycle,
    ready: done === cycle,
    replay: () => setOwn((n) => n + 1),
  };
}

/** The props every loading region here shares. */
function useRegion({ cycle, ready }: { cycle: string; ready: boolean }) {
  const { timing } = useContext(LabSettings);
  return {
    cycle,
    timing,
    state: ready ? ('ready' as const) : ('pending' as const),
  };
}

function Case({
  id,
  title,
  note,
  onReplay,
  controls,
  children,
}: {
  id: string;
  title: string;
  note: string;
  onReplay?: () => void;
  controls?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-t py-8 first:border-t-0">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="max-w-prose">
          <h2 id={id} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{note}</p>
        </div>
        {onReplay ? (
          <button
            type="button"
            className={buttonClass}
            onClick={onReplay}
            aria-label={`Replay: ${title}`}
          >
            Replay
          </button>
        ) : null}
      </div>
      {controls ? (
        <div className="mb-5 flex flex-wrap gap-x-8 gap-y-3">{controls}</div>
      ) : null}
      <div className="@container">{children}</div>
    </section>
  );
}

function Count({
  label,
  value,
  max = 24,
  onChange,
}: {
  label: string;
  value: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-6 w-36 max-w-full accent-foreground"
      />
      <output htmlFor={id} className="w-6 tabular-nums">
        {value}
      </output>
    </div>
  );
}

/** Placeholders and real items, which a real app can't know in advance. */
function useCounts(placeholders: number, real: number) {
  const [counts, setCounts] = useState({ placeholders, real });
  const request = useRequest(`${counts.placeholders}/${counts.real}`);
  const controls = (
    <>
      <Count
        label="Placeholders"
        value={counts.placeholders}
        onChange={(placeholders) => setCounts((c) => ({ ...c, placeholders }))}
      />
      <Count
        label="Real items"
        value={counts.real}
        onChange={(real) => setCounts((c) => ({ ...c, real }))}
      />
    </>
  );
  return { ...counts, ...request, controls };
}

const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border border-dashed p-8 text-center text-sm">
    <p className="font-medium">{children}</p>
    <p className="mt-1 text-muted-foreground">Try another filter.</p>
  </div>
);

function CardGrid() {
  const { mark } = useContext(LabSettings);
  const list = useCounts(6, 4);
  const region = useRegion(list);
  const grid = 'grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3';
  const card = 'overflow-hidden rounded-xl border bg-card';
  return (
    <Case
      id="cards"
      title="Card grid"
      note="Set more, fewer or no real items. Each card hands over on its own, and the page below glides to its new place."
      onReplay={list.replay}
      controls={list.controls}
    >
      <LoadingRegion
        {...region}
        aria-label="Products"
        placeholder={
          <div className={grid}>
            {numbered(list.placeholders).map((n) => (
              <div key={n} className={card}>
                <SkeletonBlock mark={mark} className="h-32 rounded-none" />
                <div className="grid gap-3 p-4">
                  <SkeletonLine mark={mark} className="w-3/4" />
                  <SkeletonLine mark={mark} className="w-1/4" />
                </div>
              </div>
            ))}
          </div>
        }
      >
        {!list.ready ? null : list.real ? (
          <div className={grid}>
            {numbered(list.real).map((n) => (
              <article key={n} className={card}>
                <div
                  className="h-32"
                  style={{
                    background: `linear-gradient(135deg, oklch(0.8 0.05 ${170 + n * 25}), oklch(0.62 0.07 ${190 + n * 25}))`,
                  }}
                />
                <div className="p-4">
                  <h3 className="font-medium">{pick(products, n)[0]}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {pick(products, n)[1]}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty>No products</Empty>
        )}
      </LoadingRegion>
      <p className="mt-4 text-sm text-muted-foreground">
        This line follows the grid.
      </p>
    </Case>
  );
}

function PeopleList() {
  const { mark } = useContext(LabSettings);
  const list = useCounts(4, 6);
  const region = useRegion(list);
  const row = 'flex items-center gap-4 border-b py-3 last:border-0';
  return (
    <Case
      id="list"
      title="List with avatars"
      note="Rows without cards. The round placeholders draw only whole dots."
      onReplay={list.replay}
      controls={list.controls}
    >
      <LoadingRegion
        {...region}
        aria-label="People"
        placeholder={
          <div>
            {numbered(list.placeholders).map((n) => (
              <div key={n} className={row}>
                <SkeletonCircle mark={mark} className="size-10 shrink-0" />
                <div className="grid w-full max-w-xs gap-1">
                  <SkeletonLine mark={mark} />
                  <SkeletonLine mark={mark} className="w-1/2" />
                </div>
              </div>
            ))}
          </div>
        }
      >
        {!list.ready ? null : list.real ? (
          <ul>
            {numbered(list.real).map((n) => (
              <li key={n} className={row}>
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-medium"
                >
                  {pick(people, n)[0]
                    .split(' ')
                    .map((part) => part[0])
                    .join('')}
                </span>
                <div>
                  <p className="text-sm font-medium">{pick(people, n)[0]}</p>
                  <p className="text-sm text-muted-foreground">
                    {pick(people, n)[1]}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nobody here</Empty>
        )}
      </LoadingRegion>
    </Case>
  );
}

function OrdersTable() {
  const { mark } = useContext(LabSettings);
  const list = useCounts(5, 8);
  const region = useRegion(list);
  // One more row for the header, at the average height of all of them.
  const rows = list.placeholders + 1;
  return (
    <Case
      id="table"
      title="Table"
      note="Rows pair up from the top. Extra rows slide in, spare ones fade."
      onReplay={list.replay}
      controls={list.controls}
    >
      <LoadingRegion
        {...region}
        aria-label="Orders"
        placeholder={
          <TableLoader
            mark={mark}
            rows={rows}
            rowHeight={(40 + 37 * list.placeholders) / rows}
            columns={[
              { kind: 'text', width: 2 },
              { kind: 'badge' },
              { kind: 'number' },
            ]}
          />
        }
      >
        {!list.ready ? null : list.real ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">Product</TableHead>
                <TableHead className="text-start">Status</TableHead>
                <TableHead className="text-start">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {numbered(list.real).map((n) => (
                <TableRow key={n}>
                  <TableCell>{pick(products, n)[0]}</TableCell>
                  <TableCell>{pick(orders, n)}</TableCell>
                  <TableCell>{pick(products, n)[1]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Empty>No orders</Empty>
        )}
      </LoadingRegion>
    </Case>
  );
}

function Avatars() {
  const { mark } = useContext(LabSettings);
  const request = useRequest();
  const region = useRegion(request);
  return (
    <Case
      id="circles"
      title="Round placeholders"
      note="From 20 to 128 px. Up to about 116 px only whole marks are drawn; a larger circle has a soft edge."
      onReplay={request.replay}
    >
      <LoadingRegion
        {...region}
        aria-label="Avatars"
        placeholder={
          <div className="flex flex-wrap items-center gap-5">
            {[20, 24, 28, 32, 40, 48, 64, 80, 96, 128].map((size) => (
              <SkeletonCircle
                key={size}
                mark={mark}
                style={{ width: size, height: size }}
              />
            ))}
          </div>
        }
      >
        {request.ready ? (
          <div className="flex flex-wrap items-center gap-5">
            {[20, 24, 28, 32, 40, 48, 64, 80, 96, 128].map((size, i) => (
              <div
                key={size}
                className="rounded-full"
                style={{
                  width: size,
                  height: size,
                  background: `oklch(0.7 0.06 ${170 + i * 20})`,
                }}
              />
            ))}
          </div>
        ) : null}
      </LoadingRegion>
    </Case>
  );
}

function Figures() {
  const { mark, timing } = useContext(LabSettings);
  const request = useRequest();
  return (
    <Case
      id="figures"
      title="Figures"
      note="The marks hold a figure's shape. The third is much longer than expected, and the last is shorter."
      onReplay={request.replay}
    >
      <dl className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-4">
        {(
          [
            ['Revenue', '$00,000', '$48,120'],
            ['Orders', '0,000', '1,284'],
            ['Views', '000', '2,481,907'],
            ['Refunds', '$0,000', '$9'],
          ] as const
        ).map(([label, mask, value]) => (
          <div key={label} className="rounded-xl border p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums">
              <TextLoader
                aria-label={label}
                mark={mark}
                mask={mask}
                timing={timing}
                cycle={request.cycle}
                state={request.ready ? 'ready' : 'pending'}
              >
                {request.ready ? value : ''}
              </TextLoader>
            </dd>
          </div>
        ))}
      </dl>
    </Case>
  );
}

/** Each value, and a mask of about its length. */
const words = [
  ['Title', 'Name of the article here', 'The quiet art of waiting well'],
  ['Person', 'First Lastname', 'Łucja Żeromska'],
  ['Armenian', 'Բարեւ աշխարհ', 'Արմեն Պետրոսյան'],
  ['Greek', 'Καλημέρα κόσμε', 'Ελένη Παπαδάκη'],
  ['Arabic', 'مرحبا بالعالم', 'ليلى حداد'],
  ['Japanese', 'こんにちは', '山田 花子'],
] as const;

function Words() {
  const { mark, timing } = useContext(LabSettings);
  const request = useRequest();
  const loader = (label: string, mask: string, value: ReactNode) => (
    <TextLoader
      aria-label={label}
      mark={mark}
      mask={mask}
      timing={timing}
      cycle={request.cycle}
      state={request.ready ? 'ready' : 'pending'}
    >
      {request.ready ? value : ''}
    </TextLoader>
  );
  return (
    <Case
      id="words"
      title="Words"
      note="Titles, names and addresses wait as text too. Letters stay letters of about their own shape, and scripts such as Arabic and Japanese wait word by word."
      onReplay={request.replay}
    >
      <dl className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3">
        {words.map(([label, mask, value]) => (
          <div key={label} className="rounded-xl border p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-semibold">
              {loader(label, mask, value)}
            </dd>
          </div>
        ))}
        <div className="rounded-xl border p-4">
          <dt className="text-sm text-muted-foreground">Address</dt>
          <dd className="mt-1">
            {loader(
              'Address',
              'Street name 00\nCity 0000',
              <>
                Abovyan Street 12
                <br />
                Yerevan 0001
              </>,
            )}
          </dd>
        </div>
        <div className="rounded-xl border p-4 @3xl:col-span-2">
          <dt className="text-sm text-muted-foreground">
            With code and a link
          </dt>
          <dd className="mt-1">
            {loader(
              'Commit',
              'name of the branch, by somebody',
              <>
                <code>fix/late-rows</code>, by{' '}
                <a className="underline" href="#words">
                  Mina Park
                </a>
              </>,
            )}
          </dd>
        </div>
      </dl>
    </Case>
  );
}

function ChartsCase() {
  const { mark, timing } = useContext(LabSettings);
  const request = useRequest();
  const props = {
    mark,
    timing,
    cycle: request.cycle,
    data: request.ready ? months : undefined,
  };
  return (
    <Case
      id="charts"
      title="Charts"
      note="Real Recharts charts. The marks move onto the real line and bars before those take over."
      onReplay={request.replay}
    >
      <div className="grid gap-6 @3xl:grid-cols-2">
        <RevenueLine {...props} />
        <RevenueBars {...props} />
      </div>
    </Case>
  );
}

function Article() {
  const { mark } = useContext(LabSettings);
  const request = useRequest();
  const region = useRegion(request);
  return (
    <Case
      id="article"
      title="Text and a picture"
      note="Three placeholder lines become a heading and a paragraph."
      onReplay={request.replay}
    >
      <LoadingRegion
        {...region}
        aria-label="Article"
        placeholder={
          <div className="grid gap-5 @md:grid-cols-[12rem_1fr]">
            <SkeletonBlock mark={mark} className="h-36 rounded-xl" />
            <SkeletonText mark={mark} lines={3} />
          </div>
        }
      >
        {request.ready ? (
          <div className="grid gap-5 @md:grid-cols-[12rem_1fr]">
            <div
              className="h-36 rounded-xl"
              style={{
                background:
                  'linear-gradient(160deg, oklch(0.82 0.05 200), oklch(0.55 0.08 230))',
              }}
            />
            <div>
              <h3 className="font-medium">Morning at the harbour</h3>
              <p className="mt-2 max-w-prose text-sm leading-relaxed">
                The first boats come back a little after six. By then the ice
                house is open, the café has its lights on, and the gulls know
                exactly where to wait. Nobody hurries, and everything is done
                before eight.
              </p>
            </div>
          </div>
        ) : null}
      </LoadingRegion>
    </Case>
  );
}

function Reply() {
  const { mark } = useContext(LabSettings);
  const request = useRequest();
  const region = useRegion(request);
  const bubble =
    'w-fit max-w-prose rounded-2xl rounded-bl-sm bg-muted px-4 py-2.5 text-sm';
  return (
    <Case
      id="chat"
      title="Chat reply"
      note="Typing dots unroll into the message."
      onReplay={request.replay}
    >
      <LoadingRegion
        {...region}
        aria-label="Assistant reply"
        placeholder={
          <div className={bubble}>
            <TypingDots mark={mark} />
          </div>
        }
      >
        {request.ready ? (
          <div className={bubble}>
            Revenue reached $48,120, up 12% on October, mostly from new
            subscriptions. Two invoices are still open.
          </div>
        ) : null}
      </LoadingRegion>
    </Case>
  );
}

function Refresh() {
  const { delay, hold, timing } = useContext(LabSettings);
  const [version, setVersion] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (!refreshing || hold) return;
    const timer = setTimeout(() => {
      setVersion((n) => n + 1);
      setRefreshing(false);
    }, delay);
    return () => clearTimeout(timer);
  }, [refreshing, hold, delay]);
  return (
    <Case
      id="refresh"
      title="Refresh"
      note="Content that is already there stays readable while a newer version loads. Then only what changed shows as marks."
    >
      <button
        type="button"
        className={buttonClass}
        aria-disabled={refreshing}
        onClick={() => setRefreshing(true)}
      >
        Refresh
      </button>
      <LoadingRegion
        aria-label="Latest report"
        className="mt-5"
        timing={timing}
        cycle={refreshing ? version + 1 : version}
        state={refreshing ? 'refreshing' : 'ready'}
        refreshEffect="changes"
        placeholder={null}
      >
        <dl className="grid gap-3 rounded-xl border p-4 text-sm">
          {(
            [
              ['Best seller', pick(products, version)[0]],
              ['Orders today', String(312 + version * 7)],
              ['Returns', '4'],
              ['Report', `Version ${version}`],
            ] as const
          ).map(([name, value]) => (
            <div key={name} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </LoadingRegion>
    </Case>
  );
}

function Failure() {
  const { mark } = useContext(LabSettings);
  const request = useRequest();
  const region = useRegion(request);
  return (
    <Case
      id="failure"
      title="A load that fails"
      note="An error message takes the placeholder's place."
      onReplay={request.replay}
    >
      <LoadingRegion
        {...region}
        aria-label="Notes"
        placeholder={
          <div className="grid gap-4 rounded-xl border p-4">
            <SkeletonText mark={mark} lines={5} />
          </div>
        }
      >
        {request.ready ? (
          <div className="rounded-xl border p-4 text-sm">
            <p className="font-medium">Your notes didn&rsquo;t load.</p>
            <p className="mt-1 text-muted-foreground">
              Check your connection, then replay this case.
            </p>
          </div>
        ) : null}
      </LoadingRegion>
    </Case>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="flex max-w-full flex-wrap items-center gap-2 text-sm">
      {label}
      <select
        className="h-8 max-w-full rounded-lg border bg-background px-2 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map(([option, name]) => (
          <option key={option} value={option}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Lab() {
  const [round, setRound] = useState(0);
  const [mark, setMark] = useState<Mark>('dot');
  const [data, setData] = useState<'300' | '1500' | '4000' | 'hold'>('1500');
  const [speed, setSpeed] = useState<'normal' | 'slow'>('normal');
  const [width, setWidth] = useState<'full' | 'phone'>('full');
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');
  const settings: Settings = {
    round,
    mark,
    hold: data === 'hold',
    delay: data === 'hold' ? 0 : Number(data),
    timing: speed === 'slow' ? { duration: 4000 } : undefined,
  };
  return (
    <LabSettings value={settings}>
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-between gap-4 px-4 pt-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Lab</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every loading case, with real components.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/" className={buttonClass}>
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <div className="z-10 mt-6 border-y bg-background sm:sticky sm:top-0">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
          <button
            type="button"
            className={buttonClass}
            onClick={() => setRound((n) => n + 1)}
          >
            Play all
          </button>
          <Choice
            label="Data takes"
            value={data}
            onChange={setData}
            options={[
              ['300', '0.3 s'],
              ['1500', '1.5 s'],
              ['4000', '4 s'],
              ['hold', 'Forever'],
            ]}
          />
          <Choice
            label="Handover"
            value={speed}
            onChange={setSpeed}
            options={[
              ['normal', 'Normal speed'],
              ['slow', 'Slow motion'],
            ]}
          />
          <Choice
            label="Mark"
            value={mark}
            onChange={setMark}
            options={[
              ['dot', 'Dot'],
              ['dash', 'Dash'],
              ['square', 'Square'],
            ]}
          />
          <Choice
            label="Width"
            value={width}
            onChange={setWidth}
            options={[
              ['full', 'Full'],
              ['phone', 'Phone'],
            ]}
          />
          <Choice
            label="Text"
            value={direction}
            onChange={setDirection}
            options={[
              ['ltr', 'Left to right'],
              ['rtl', 'Right to left'],
            ]}
          />
        </div>
      </div>
      <main
        dir={direction}
        className="mx-auto w-full px-4 pb-24 sm:px-6"
        style={{ maxWidth: width === 'phone' ? 390 : '64rem' }}
      >
        <CardGrid />
        <PeopleList />
        <OrdersTable />
        <Avatars />
        <Figures />
        <Words />
        <ChartsCase />
        <Article />
        <Reply />
        <Refresh />
        <Failure />
      </main>
    </LabSettings>
  );
}
