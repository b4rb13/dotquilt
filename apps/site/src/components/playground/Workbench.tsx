/**
 * The playground: every option of every loader. The chosen one loads on the
 * stage with its code, and a wall of cards follows the same style. The
 * settings live in the URL, so any setup can be shared as a link.
 */
import { IconPlayerPlay } from '@tabler/icons-react';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { refreshStyles } from 'dotquilt';
import {
  type ComponentProps,
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Source } from '@/components/live/code';
import {
  Activity,
  Bars,
  Chat,
  Invoices,
  Line,
  Note,
  Total,
} from '@/components/live/demos';
import { calm, useLoads, useSeen } from '@/components/live/loads';
import { customMarks } from '@/components/live/marks';
import { Place } from '@/components/live/scenes';
import { Tile } from '@/components/live/tile';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { htmlCode, reactCode } from '../examples/recipes';
import { animationOptions, changed } from './animation-options';
import { Choice, Range, TextField } from './controls';
import { Stage } from './Stage';
import {
  components,
  css,
  defaults,
  durations,
  handoff,
  handoffs,
  idle,
  idles,
  marks,
  OWN_LENGTH,
  palettes,
  parse,
  pointers,
  ranges,
  recipe,
  type Settings,
  samples,
  serialize,
  variants,
} from './settings';

const glyphs = {
  dot: <circle cx="12" cy="12" r="8" />,
  dash: <rect x="1" y="8" width="22" height="8" rx="4" />,
  square: <rect x="4" y="4" width="16" height="16" rx="4" />,
  star: <path d={customMarks.star} />,
  leaf: <path d={customMarks.leaf} />,
};
const markOptions = marks.map(
  ([key, name]) =>
    [
      key,
      name,
      <svg
        key={key}
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-4.5 fill-current"
      >
        {glyphs[key]}
      </svg>,
    ] as const,
);
const colourOptions = palettes.map(
  ({ id, name, swatch }) =>
    [
      id as string,
      name,
      <span
        key={id}
        className="size-4.5 rounded-full forced-color-adjust-none"
        style={{ background: swatch }}
      />,
    ] as const,
);
/** When each card of the wall answers, as a share of the request time. */
const shares = [0.86, 0.55, 0.35, 0.74, 0.62, 0.5, 0.68, 0.92];
const seconds = (ms: number) => `${ms / 1000} s`;
const px = (value: number) => `${value} px`;

/** Whether `pointer` answers anything here: no effect does on a touch screen. */
const answers = (pointer: string) =>
  pointer !== 'none' &&
  matchMedia('(hover: hover) and (pointer: fine)').matches;

/** One request for the stage: it settles after `ms`, or on demand. */
function useRequest(ms: number, held: boolean) {
  const [load, setLoad] = useState({ cycle: 0, ready: false });
  const { cycle, ready } = load;
  useEffect(() => {
    if (ready || held) return;
    const timer = setTimeout(() => setLoad({ cycle, ready: true }), ms);
    return () => clearTimeout(timer);
  }, [cycle, ready, held, ms]);
  const start = useCallback(
    () => setLoad((now) => ({ cycle: now.cycle + 1, ready: false })),
    [],
  );
  const reveal = useCallback(
    () => setLoad((now) => ({ ...now, ready: true })),
    [],
  );
  return { load, start, reveal };
}

/** A button that says when it has copied, without changing its width. */
function CopyButton({
  children,
  text,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {
  children: string;
  text: () => string;
}) {
  const [said, setSaid] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Button
      variant="ghost"
      className="grid h-8 px-3 text-[0.8125rem] text-muted-foreground max-md:h-11"
      onClick={async () => {
        clearTimeout(timer.current);
        const done = await navigator.clipboard.writeText(text()).then(
          () => 'Copied',
          () => 'Failed',
        );
        setSaid(done);
        timer.current = setTimeout(() => setSaid(''), 1600);
      }}
      {...props}
    >
      <span className={`col-start-1 row-start-1 ${said ? 'invisible' : ''}`}>
        {children}
      </span>
      {said && <span className="col-start-1 row-start-1">{said}</span>}
    </Button>
  );
}

export function Workbench() {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [linked, setLinked] = useState(false);
  const [held, setHeld] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const { load, start, reveal } = useRequest(settings.delay, held);
  const loads = useLoads(
    shares.map((share) => share * settings.delay),
    { hold: held, go: useSeen(wall) },
  );
  const restart = useRef(() => {});
  restart.current = () => {
    start();
    loads.reload();
  };

  // The link decides the first setup; the page is drawn with the defaults.
  useEffect(() => {
    const link = parse(location.search);
    setSettings(link);
    setHeld(answers(link.pointer));
    setLinked(true);
  }, []);
  const query = serialize(settings);
  const first = useRef(true);
  useEffect(() => {
    if (!linked) return;
    history.replaceState(null, '', `?${query}`);
    // Canvas loaders read new colours on request.
    if (root.current) refreshStyles(root.current);
    // At first the cards wait as they were drawn; less motion shows them loaded.
    if (!first.current) restart.current();
    else if (calm()) reveal();
    first.current = false;
  }, [query, linked, reveal]);

  const change = (next: Partial<Settings>) => {
    // Each choice shows what it changes: one about the wait keeps everything
    // waiting, for as long as someone looks or plays, and one about the
    // arrival lets go.
    const has = (...keys: (keyof Settings)[]) =>
      keys.some((key) => key in next);
    if (next.pointer) setHeld(answers(next.pointer));
    else if (!has('component')) {
      if (has('idle', 'idleOptions')) setHeld(true);
      if (has('handoff', 'handoffOptions', 'duration')) setHeld(false);
    }
    setSettings((now) => ({ ...now, ...next }));
  };
  const pick =
    <K extends keyof Settings>(key: K) =>
    (value: Settings[K]) =>
      change({ [key]: value });
  const { component } = settings;
  const dots = settings.mark === 'dot';
  const palette = palettes.find((entry) => entry.id === settings.palette);
  const style = {
    '--dotquilt-color': palette?.mark || 'light-dark(#6e7889, #a3afc2)',
    '--dotquilt-accent-color': palette?.glow || 'light-dark(#4f8f93, #8dc4c5)',
    '--dotquilt-dot-size': `${settings.size}px`,
    '--dotquilt-dot-gap': `${settings.gap}px`,
    '--dotquilt-radius': `${settings.radius}px`,
    // The cards' corners follow: 6 px on a loader goes with 10 px on a card.
    '--radius': `${(settings.radius * 10) / 6}px`,
  } as CSSProperties;
  const look = {
    mark: settings.mark as ComponentProps<typeof Line>['marks'] extends
      | { mark?: infer M }
      | undefined
      ? M
      : never,
    speed: settings.speed,
    pointerResponse: settings.pointer,
  };
  const card = (i: number) => ({ ...loads.at(i), marks: look });

  const code = useMemo(() => {
    const current = recipe(settings);
    return {
      react: reactCode(current),
      html: htmlCode(current),
      css:
        css(settings) ?? '/* The default colours and sizes: nothing to add. */',
    };
  }, [settings]);
  const [tab, setTab] = useState<keyof typeof code>('react');

  const tuning = (
    [
      ['i', 'idleOptions', idle(component, settings.idle, settings.variant)],
      ['h', 'handoffOptions', handoff(component, settings.handoff)],
    ] as const
  ).flatMap(([prefix, kind, name]) =>
    ((name && animationOptions[name]) || []).map((option) => {
      const id = `${prefix}.${option.key}`;
      const value = settings[kind][option.key] ?? option.default;
      const set = (next: number | string) =>
        change({
          [kind]: changed(name, { ...settings[kind], [option.key]: next }),
        });
      return 'values' in option ? (
        <Choice
          key={id}
          label={option.label}
          value={String(value)}
          options={option.values}
          onChange={set}
        />
      ) : (
        <Range
          key={id}
          label={option.label}
          name={id}
          value={Number(value)}
          show={(now) => `${now}${option.unit ? ` ${option.unit}` : ''}`}
          onChange={set}
          min={option.min}
          max={option.max}
          step={option.step}
        />
      );
    }),
  );
  const range = (
    key:
      | 'size'
      | 'gap'
      | 'radius'
      | 'speed'
      | 'delay'
      | 'lines'
      | 'rows'
      | 'count',
    label: string,
    show: (value: number) => string,
  ) => (
    <Range
      label={label}
      name={key}
      value={settings[key]}
      show={show}
      onChange={pick(key)}
      {...ranges[key]}
    />
  );

  return (
    <div
      ref={root}
      style={style}
      data-playground
      data-ready={linked || undefined}
    >
      <div className="grid *:min-w-0 max-lg:grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* On a phone the preview comes above the settings, but later in the
            HTML: until the wall below has started to arrive, the settings
            would show in its place and then jump down. */}
        <section
          className="controls max-lg:[:not(:has(+*))>&]:invisible lg:sticky lg:top-[calc(var(--sl-nav-height)+16px)] max-lg:order-1 max-lg:tall:**:scroll-mt-100"
          aria-label="Settings"
          data-controls
        >
          <Card className="gap-0 py-0 lg:max-h-[calc(100svh-var(--sl-nav-height)-32px)]">
            <CardContent className="scrollbar-thin grid min-h-0 gap-5 py-4 lg:overflow-y-auto">
              <Choice
                label="Component"
                value={component}
                options={components}
                // A new component starts from its own animations.
                onChange={(value) =>
                  change({
                    component: value,
                    idle: '',
                    handoff: '',
                    idleOptions: {},
                    handoffOptions: {},
                  })
                }
              />
              <Choice
                label="Mark"
                icons
                value={settings.mark}
                options={markOptions}
                onChange={pick('mark')}
              />
              <Choice
                label="Colour"
                icons
                value={settings.palette}
                options={colourOptions}
                onChange={pick('palette')}
              />
              {component === 'chart' && (
                <Choice
                  label="Chart"
                  value={settings.variant}
                  options={variants}
                  onChange={(value) =>
                    change({ variant: value, idleOptions: {} })
                  }
                />
              )}
              {component === 'text' && (
                <Choice
                  label="Text"
                  value={settings.sample}
                  options={samples}
                  onChange={pick('sample')}
                />
              )}
              {component === 'text' && settings.sample === 'own' && (
                <TextField
                  label="Your text"
                  hint="Latin letters, digits and currencies wait as characters. Other text waits as plain dots."
                  value={settings.own}
                  maxLength={OWN_LENGTH}
                  onChange={pick('own')}
                />
              )}
              {idles[component].length > 1 && (
                <Choice
                  label="While loading"
                  value={settings.idle}
                  options={idles[component]}
                  onChange={(value) => change({ idle: value, idleOptions: {} })}
                />
              )}
              {handoffs[component].length > 1 && (
                <Choice
                  label="When it arrives"
                  value={settings.handoff}
                  options={handoffs[component]}
                  onChange={(value) =>
                    change({ handoff: value, handoffOptions: {} })
                  }
                />
              )}
              {tuning.length > 0 && (
                <div className="grid gap-3 rounded-lg bg-muted p-3">
                  <p className="text-sm font-medium">Fine-tune</p>
                  {tuning}
                </div>
              )}
              {component !== 'typing' && (
                <Choice
                  label="Pointer"
                  value={settings.pointer}
                  options={pointers}
                  onChange={pick('pointer')}
                />
              )}
              {component !== 'typing' && settings.pointer !== 'none' && (
                <p className="text-xs text-muted-foreground">
                  <span className="not-pointer-fine:hidden">
                    Move over the dots while they load to see it.
                  </span>
                  <span className="pointer-fine:hidden">
                    It answers a mouse or pen. On a touch screen the dots stay
                    still.
                  </span>
                  {settings.pointer !== 'lift' &&
                    ' This effect needs Dotquilt 0.5.0.'}
                </p>
              )}
              <Choice
                label="Handoff length"
                value={settings.duration}
                options={durations}
                onChange={pick('duration')}
              />
              <div className="grid gap-2">
                {dots ? (
                  <>
                    {range('size', 'Dot size', px)}
                    {range('gap', 'Spacing', px)}
                  </>
                ) : (
                  <p className="text-[0.8125rem] text-muted-foreground">
                    Only dots change their size and spacing here.
                  </p>
                )}
                {range('radius', 'Corners', px)}
                {range('speed', 'Pace', (value) => `${value}×`)}
                {component === 'skeleton' && range('lines', 'Lines', String)}
                {component === 'table' && range('rows', 'Rows', String)}
                {component === 'typing' && range('count', 'Dots', String)}
                {range('delay', 'Slowest request', seconds)}
              </div>
              <button
                type="button"
                className="justify-self-start text-[0.8125rem] text-muted-foreground underline underline-offset-3 hover:text-foreground max-md:min-h-11"
                onClick={() => setSettings(defaults)}
              >
                Reset to defaults
              </button>
            </CardContent>
            {/* Always in reach: the options above scroll behind a soft edge. */}
            <div className="relative grid gap-3 border-t p-4 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:mb-px before:h-10 before:bg-linear-to-t before:from-card max-lg:before:hidden">
              <div className="flex min-h-8 items-center justify-between text-sm max-md:min-h-11">
                <span id="pg-keep">Keep everything loading</span>
                <Switch
                  aria-labelledby="pg-keep"
                  checked={held}
                  onCheckedChange={(on) => {
                    setHeld(on);
                    if (on) start();
                  }}
                />
              </div>
              <Button
                size="xl"
                onClick={() => {
                  setHeld(false);
                  restart.current();
                }}
                data-again
              >
                <IconPlayerPlay />
                Load everything again
              </Button>
            </div>
          </Card>
        </section>

        <div className="grid min-w-0 gap-4 max-lg:contents">
          {/* The outline and shadow hide the controls that pass behind it on a phone. */}
          <Card
            className="z-10 gap-0 py-0 max-lg:tall:sticky max-lg:top-[calc(var(--sl-nav-height)+8px)] max-lg:tall:outline-8 max-lg:tall:outline-offset-1 max-lg:tall:outline-background max-lg:tall:shadow-[0_0_0_1px_var(--background)]"
            role="region"
            aria-label="Live preview"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b py-2 ps-5 pe-2">
              <span
                role="status"
                className="text-[0.8125rem] text-muted-foreground"
                data-status
              >
                {load.ready ? 'Loaded' : 'Loading'}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="h-8 px-3 text-[0.8125rem] max-md:h-11"
                  onClick={start}
                  data-start
                >
                  Start loading
                </Button>
                <Button
                  className="h-8 px-3 text-[0.8125rem] aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-primary aria-disabled:active:scale-100 max-md:h-11"
                  // Not `disabled`: that would drop the keyboard's place.
                  aria-disabled={load.ready}
                  onClick={() => {
                    if (load.ready) return;
                    setHeld(false);
                    reveal();
                  }}
                  data-reveal
                >
                  Reveal
                </Button>
              </div>
            </div>
            <div className="grid min-h-90 place-items-center px-5 py-8 max-lg:min-h-64 max-lg:py-4">
              <div
                className="w-full max-w-120"
                data-demo={component}
                data-variant={
                  component === 'chart' ? settings.variant : undefined
                }
              >
                <Stage settings={settings} load={load} />
              </div>
            </div>
          </Card>

          {/* On a phone the code slides over the preview, so it can be read. */}
          <Card
            className="gap-0 py-0 max-lg:z-20 max-lg:order-2"
            role="region"
            aria-label="Code"
          >
            <Tabs
              value={tab}
              onValueChange={(next) => setTab(next as typeof tab)}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 border-b px-2">
                <TabsList aria-label="Code" className="tabs flex">
                  {(
                    [
                      ['react', 'React'],
                      ['html', 'HTML'],
                      ['css', 'CSS'],
                    ] as const
                  ).map(([key, name]) => (
                    <TabsTab
                      key={key}
                      value={key}
                      className="h-11 border-b-2 border-transparent px-3 text-[0.8125rem] text-muted-foreground transition-colors duration-320 ease-settle hover:text-foreground aria-selected:border-primary aria-selected:text-foreground"
                    >
                      {name}
                    </TabsTab>
                  ))}
                </TabsList>
                <div className="flex">
                  <CopyButton text={() => location.href} data-copy-link>
                    Copy link
                  </CopyButton>
                  <CopyButton text={() => code[tab]} data-copy-code>
                    Copy code
                  </CopyButton>
                </div>
              </div>
              <TabsPanel value={tab}>
                <Source code={code[tab]} className="min-h-56" />
              </TabsPanel>
            </Tabs>
          </Card>
        </div>
      </div>

      <section className="mt-20" aria-labelledby="pg-wall">
        <h2 id="pg-wall" className="text-3xl font-medium tracking-tight">
          The same style, on a whole page
        </h2>
        <p className="mt-2 mb-8 max-w-[52ch] text-muted-foreground">
          Every card below follows your mark, colour, sizes and pace, and waits
          for a request of its own.
        </p>
        <div ref={wall} className="wall" data-wall>
          <Tile title="Revenue by week" note="USD, thousands">
            <Line {...card(0)} height={190} />
          </Tile>
          <Tile title="Assistant">
            <Chat {...card(1)} />
          </Tile>
          <Tile title="Revenue this week">
            <p className="text-5xl font-medium tracking-tight">
              <Total {...card(2)} label="Revenue this week" />
            </p>
          </Tile>
          <Tile title="Invoices" note="4 of 104">
            <Invoices {...card(3)} />
          </Tile>
          <Card>
            <CardContent>
              <Place {...card(4)} height={170} />
            </CardContent>
          </Card>
          <Tile title="Activity">
            <Activity {...card(5)} />
          </Tile>
          <Tile title="Orders by day">
            <Bars {...card(6)} />
          </Tile>
          <Tile title="Meeting notes">
            <Note {...card(7)} />
          </Tile>
        </div>
      </section>
    </div>
  );
}
