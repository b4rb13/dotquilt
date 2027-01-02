/**
 * Paste HTML, see its skeleton load and hand over, copy the code. Everything
 * happens in the browser: what is pasted is never sent anywhere.
 */
import { IconPlayerPlay } from '@tabler/icons-react';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import type { LoadingRegion } from 'dotquilt/region';
import { registerAll } from 'dotquilt/register-all';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Source } from '@/components/live/code';
import { CopyButton } from '@/components/live/copy-button';
import { calm } from '@/components/live/loads';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  angularCode,
  htmlCode,
  loaders,
  reactCode,
  svelteCode,
  vueCode,
} from './code';
import { mount, type Part, plan } from './plan';
import { read } from './read';
import { samples } from './samples';

const first = samples[0].html;
const writers = {
  React: reactCode,
  Vue: vueCode,
  Svelte: svelteCode,
  Angular: angularCode,
  HTML: htmlCode,
};
type Framework = keyof typeof writers;
const frameworks = Object.keys(writers) as Framework[];
/** Where the docs' own tabs remember the framework you chose. */
const chosen = 'starlight-synced-tabs__framework';
/** How long the example request takes. */
const wait = 2400;
const limit = 60_000;
const look = `:host { display: block; }
.page { color-scheme: light; font: 16px/1.5 system-ui, sans-serif; color: #18181b; }
.page.dark { color-scheme: dark; color: #fafafa; }
.page img { max-width: 100%; }
dotquilt-region { --dotquilt-color: light-dark(#6e7889, #a3afc2); --dotquilt-accent-color: light-dark(#4f8f93, #8dc4c5); }`;

interface Result {
  parts: Part[];
  note?: string;
}

/** Shows the pasted content in `stage` and plans its skeleton from it. */
async function draw(
  stage: HTMLElement,
  source: string,
  dark: boolean,
  live: () => boolean,
): Promise<{ result: Result; region?: LoadingRegion } | undefined> {
  const { content, css, classes } = read(source.slice(0, limit));
  let rules = '';
  let note: string | undefined;
  if (classes.length)
    try {
      const { tailwind } = await import('./tailwind');
      rules = await tailwind(classes);
    } catch {
      note = "Tailwind didn't load, so classes have no effect in the preview.";
    }
  if (!live()) return;

  const root = stage.shadowRoot ?? stage.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `${look}\n${rules}\n${css}`;
  const page = document.createElement('div');
  page.className = dark ? 'page dark' : 'page';
  const region = document.createElement('dotquilt-region');
  region.setAttribute('aria-label', 'Your content');
  region.setAttribute('state', 'ready');
  const holder = document.createElement('div');
  holder.slot = 'placeholder';
  const own = document.createElement('div');
  // Its buttons and fields are a picture here.
  own.inert = true;
  own.append(content);
  // Margins at the edge count as part of each.
  holder.style.display = own.style.display = 'flow-root';
  region.append(holder, own);
  page.append(region);
  root.replaceChildren(style, page);

  // A picture without a size has none until its file is there.
  await Promise.race([
    Promise.allSettled([...own.querySelectorAll('img')].map((i) => i.decode())),
    new Promise((done) => setTimeout(done, 1500)),
  ]);
  if (!live()) return;
  const planned = plan(own.children);
  // Boxes alone are nothing to wait for.
  const parts = loaders(planned).size ? planned : [];
  mount(parts, holder);
  return { result: { parts, note }, region };
}

export function Generator() {
  const [source, setSource] = useState<string>(first);
  const [dark, setDark] = useState(false);
  const [result, setResult] = useState<Result>();
  const [state, setState] = useState<'pending' | 'ready'>('pending');
  const [tab, setTab] = useState<Framework>('React');
  const stage = useRef<HTMLDivElement>(null);
  const region = useRef<LoadingRegion>(undefined);
  const turn = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(() => {
    clearTimeout(timer.current);
    const shown = region.current;
    if (!shown) return;
    const cycle = String(++turn.current);
    shown.update({ state: 'pending', cycle });
    setState('pending');
    timer.current = setTimeout(
      () => {
        shown.update({ state: 'ready' });
        setState('ready');
      },
      calm() ? 0 : wait,
    );
  }, []);

  useEffect(() => {
    try {
      const known = localStorage.getItem(chosen) as Framework;
      if (frameworks.includes(known)) setTab(known);
    } catch {
      // Storage is off: start with the first one.
    }
  }, []);
  const choose = (next: Framework) => {
    setTab(next);
    try {
      localStorage.setItem(chosen, next);
    } catch {
      // It is still chosen on this page.
    }
  };

  useEffect(() => {
    registerAll();
    let current = true;
    const soon = setTimeout(
      () => {
        if (!stage.current) return;
        draw(stage.current, source, dark, () => current).then((drawn) => {
          if (!drawn) return;
          region.current = drawn.region;
          setResult(drawn.result);
          load();
        });
      },
      // While typing, wait for a rest.
      region.current ? 350 : 0,
    );
    return () => {
      current = false;
      clearTimeout(soon);
      clearTimeout(timer.current);
    };
  }, [source, dark, load]);

  const parts = result?.parts ?? [];
  const code = parts.length ? writers[tab](parts) : undefined;
  const empty = result && !parts.length;

  return (
    <div className="grid gap-4" data-generator data-ready={result && true}>
      <div className="grid items-stretch gap-4 *:min-w-0 max-lg:grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Card className="gap-0 py-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b py-2 ps-5 pe-3">
            <label htmlFor="own-html" className="text-sm font-medium">
              Your HTML
            </label>
            <div className="flex flex-wrap gap-1.5" data-samples>
              {samples.map(({ name, html }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={source === html}
                  className="h-8 rounded-md border px-2.5 text-[0.8125rem] text-muted-foreground transition-[color,border-color,background-color] duration-320 ease-settle hover:text-foreground aria-pressed:border-primary aria-pressed:bg-(--dq-accent-soft) aria-pressed:text-foreground max-md:h-11"
                  onClick={() => setSource(html)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <textarea
            id="own-html"
            value={source}
            maxLength={limit}
            onChange={(event) => setSource(event.target.value)}
            placeholder="<article>…</article>"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            className="scrollbar-thin min-h-96 w-full flex-1 resize-none rounded-b-lg bg-transparent p-5 font-mono text-[0.8125rem]/[1.75] text-foreground -outline-offset-2 max-lg:min-h-64 max-md:text-base/[1.6]"
          />
        </Card>

        <Card className="gap-0 py-0" role="region" aria-label="Live preview">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b py-2 ps-5 pe-2">
            <span
              role="status"
              className="text-[0.8125rem] text-muted-foreground"
              data-status
            >
              {empty
                ? 'Nothing to show'
                : state === 'ready'
                  ? 'Loaded'
                  : 'Loading'}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-8 px-3 text-[0.8125rem] max-md:h-11"
                aria-pressed={dark}
                onClick={() => setDark(!dark)}
                data-dark
              >
                Dark
              </Button>
              <Button
                className="h-8 px-3 text-[0.8125rem] max-md:h-11"
                onClick={load}
                disabled={!parts.length}
                data-again
              >
                <IconPlayerPlay />
                Load again
              </Button>
            </div>
          </div>
          <div
            className={`flex-1 overflow-auto rounded-b-lg p-5 contain-paint sm:p-8 ${dark ? 'bg-[#09090b]' : 'bg-[#f4f4f5]'}`}
          >
            <div ref={stage} data-stage />
            {empty && (
              <p
                className={`text-sm ${dark ? 'text-[#a1a1aa]' : 'text-[#52525b]'}`}
              >
                Paste some HTML with text or pictures in it.
              </p>
            )}
          </div>
        </Card>
      </div>
      {result?.note && (
        <p role="status" className="text-sm text-muted-foreground">
          {result.note}
        </p>
      )}

      <Card className="gap-0 py-0" role="region" aria-label="Code">
        <Tabs value={tab} onValueChange={(next) => choose(next as Framework)}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 border-b px-2">
            <TabsList aria-label="Code" className="tabs flex flex-wrap">
              {frameworks.map((name) => (
                <TabsTab
                  key={name}
                  value={name}
                  className="h-11 border-b-2 border-transparent px-3 text-[0.8125rem] max-sm:px-2 text-muted-foreground transition-colors duration-320 ease-settle hover:text-foreground aria-selected:border-primary aria-selected:text-foreground"
                >
                  {name}
                </TabsTab>
              ))}
            </TabsList>
            <CopyButton text={() => code ?? ''} disabled={!code} data-copy-code>
              Copy
            </CopyButton>
          </div>
          <TabsPanel value={tab}>
            <Source
              code={code ?? '// Your skeleton’s code shows here.'}
              className="max-h-[70svh] min-h-96"
            />
          </TabsPanel>
        </Tabs>
      </Card>
    </div>
  );
}
