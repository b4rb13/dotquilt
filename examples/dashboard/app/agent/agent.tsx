'use client';
import { SkeletonBlock, SkeletonLine } from '@dotquilt/react';
import { createAgent } from '@ui-sdk/react/agent';
import { Button } from '@ui-sdk/react/button';
import { Input } from '@ui-sdk/react/input';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { invoices } from '@/lib/data';
import { LoadingRegion } from '@/registry/dotquilt/loading-region';
import { buttonClass, ThemeToggle } from '../theme-toggle';

declare global {
  interface Window {
    agent?: ReturnType<typeof createAgent>;
  }
}

// UI SDK's agent bridge hears components as they mount, so it starts before
// the page does. It's on `window` so you, or a test, can play the agent.
const agent = typeof window === 'undefined' ? undefined : createAgent();
if (agent) window.agent = agent;

const choices = ['pending', 'refreshing', 'ready', 'failed'] as const;
type Choice = (typeof choices)[number];

const loadError = 'Invoices are unavailable.';

/** What an agent reads of the page now, one component per paragraph. */
const read = () =>
  (agent?.snapshot() ?? [])
    .map((component) => JSON.stringify(component, null, 1).replace(/\s+/g, ' '))
    .join('\n\n');

/** The same field, rows and buttons, so nothing moves when they arrive. */
function InvoicesPlaceholder() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <SkeletonBlock style={{ height: 32, borderRadius: 8 }} />
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
        {invoices.map((invoice) => (
          <li key={invoice.id} className="flex justify-between">
            <SkeletonLine
              style={{ width: `${invoice.customer.length}ch`, height: 20 }}
            />
            <SkeletonLine
              style={{ width: `${invoice.amount.length}ch`, height: 20 }}
            />
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <SkeletonBlock style={{ width: 66, height: 32, borderRadius: 8 }} />
        <SkeletonBlock style={{ width: 56, height: 32, borderRadius: 8 }} />
      </div>
    </div>
  );
}

export function Agent() {
  const [choice, setChoice] = useState<Choice>('pending');
  const [cycle, setCycle] = useState(1);
  const [exports, setExports] = useState(0);
  const [snapshot, setSnapshot] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Read the page as the agent would, once each change is on screen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `choice` changes what is there to read
  useEffect(() => {
    const update = () => setSnapshot(read());
    const frame = requestAnimationFrame(update);
    const stop = agent?.subscribe(() => requestAnimationFrame(update));
    return () => {
      cancelAnimationFrame(frame);
      stop?.();
    };
  }, [choice]);

  const show = (next: Choice) => {
    clearTimeout(timer.current);
    if (next === 'pending') setCycle((n) => n + 1);
    setChoice(next);
  };

  const reload = () => {
    show('pending');
    timer.current = setTimeout(() => show('ready'), 800);
  };

  const failed = choice === 'failed';

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Loading, as an agent reads it
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            A loading region in{' '}
            <a className="underline" href="https://ui-sdk.dev">
              UI SDK
            </a>
            &rsquo;s agent bridge, both in this browser. No model is involved.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/" className={buttonClass}>
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
            <CardDescription>
              <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
                <legend className="sr-only">Show the invoices as</legend>
                {choices.map((value) => (
                  <label key={value} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="state"
                      value={value}
                      checked={choice === value}
                      onChange={() => show(value)}
                    />
                    {value}
                  </label>
                ))}
              </fieldset>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoadingRegion
              aria-label="Invoices"
              state={failed ? 'ready' : choice}
              cycle={String(cycle)}
              error={failed ? loadError : undefined}
              onReload={reload}
              timing={failed ? { duration: 0 } : undefined}
              placeholder={<InvoicesPlaceholder />}
            >
              {failed ? (
                <p>{loadError}</p>
              ) : (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
                  <Input
                    aria-label="Filter invoices"
                    placeholder="Filter invoices"
                    className="h-8 rounded-lg border border-input bg-background px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                  <ul className="grid gap-1">
                    {invoices.map((invoice) => (
                      <li key={invoice.id} className="flex justify-between">
                        <span>{invoice.customer}</span>
                        <span className="tabular-nums">{invoice.amount}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2">
                    <Button
                      className={buttonClass}
                      onClick={() => setExports((n) => n + 1)}
                    >
                      Export
                    </Button>
                    {/* Plain HTML, which the bridge never lists. */}
                    <button type="button" className={buttonClass}>
                      Print
                    </button>
                  </div>
                </div>
              )}
            </LoadingRegion>
            <p className="mt-4 text-muted-foreground" role="status">
              Exported {exports} {exports === 1 ? 'time' : 'times'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>What the agent reads</CardTitle>
            <CardDescription>
              Try{' '}
              <code className="font-mono text-xs">await agent.snapshot()</code>{' '}
              in the console.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
              {snapshot}
            </pre>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
