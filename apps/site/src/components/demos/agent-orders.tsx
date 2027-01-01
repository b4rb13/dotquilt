import { SkeletonBlock, SkeletonText } from '@dotquilt/react';
import { createAgent } from '@ui-sdk/react/agent';
import { Button } from '@ui-sdk/react/button';
import { useEffect, useRef, useState } from 'react';
import { LoadingRegion } from '../../../../../examples/dashboard/registry/dotquilt/loading-region';
import { replayable } from '../../lib/replay';

// UI SDK's bridge hears components as they mount, so it starts before them.
const agent = typeof window === 'undefined' ? undefined : createAgent();

const orders = [
  ['Lisbon Ceramics', '€1,240.00'],
  ['Ada’s Bakery', '€318.50'],
  ['Northwind Studio', '€2,075.00'],
] as const;

interface Seen {
  component: string;
  label: string;
  value: string;
}
type Step = 'next' | 'now' | 'done';
const words: Record<Step, string> = {
  next: 'Next',
  now: 'Waiting',
  done: 'Done',
};

/** The UI SDK guide's demo: what people see, and what an agent reads and does. */
export function AgentOrders() {
  const root = useRef<HTMLDivElement>(null);
  const [cycle, setCycle] = useState(0);
  const [state, setState] = useState<'pending' | 'ready'>('pending');
  const [seen, setSeen] = useState<readonly Seen[]>([]);
  const [waited, setWaited] = useState<Step>('next');
  const [exported, setExported] = useState(false);

  useEffect(() => {
    // Each component the agent finds here, as it reads it.
    const read = () =>
      setSeen(
        (agent?.snapshot() ?? [])
          .filter(({ label }) => label === 'Orders' || label === 'Export')
          .map(({ component, label = '', value }) => ({
            component,
            label,
            value: value === undefined ? '' : String(value),
          })),
      );
    read();
    const stop = agent?.subscribe(() => requestAnimationFrame(read));
    // The button comes into view with the handoff, which the bridge can't hear.
    const demo = root.current;
    demo?.addEventListener('dotquilt-handoff-end', read);
    const figure = demo?.closest('figure');
    if (figure)
      replayable(figure, async () => {
        setState('pending');
        setCycle((n) => n + 1);
        setExported(false);
        setWaited('now');
        await new Promise((resolve) => setTimeout(resolve, 100));
        // The request. The agent asks before its answer is there.
        setTimeout(() => setState('ready'), 2400);
        await agent?.act({
          steps: [{ ref: 'Orders', action: 'waitUntilReady' }],
        });
        setWaited('done');
        await new Promise((resolve) => setTimeout(resolve, 900));
        await agent?.act({ steps: [{ ref: 'Export', action: 'press' }] });
      });
    return () => {
      stop?.();
      demo?.removeEventListener('dotquilt-handoff-end', read);
    };
  }, []);

  const steps: [string, string, Step][] = [
    ['Orders', 'waitUntilReady', waited],
    ['Export', 'press', exported ? 'done' : 'next'],
  ];

  return (
    <div className="agent-demo" ref={root}>
      <section>
        <p className="agent-label">On the page</p>
        <div className="agent-card">
          <p className="agent-heading">Orders</p>
          <LoadingRegion
            aria-label="Orders"
            state={state}
            cycle={String(cycle)}
            placeholder={
              <div className="agent-orders">
                <SkeletonText lines={3} />
                <SkeletonBlock style={{ width: 92, height: 34 }} />
              </div>
            }
          >
            <div className="agent-orders">
              <ul>
                {orders.map(([name, total]) => (
                  <li key={name}>
                    <span>{name}</span>
                    <span>{total}</span>
                  </li>
                ))}
              </ul>
              <Button
                aria-label="Export"
                className="agent-button"
                onClick={() => setExported(true)}
              >
                {exported ? 'Exported' : 'Export'}
              </Button>
            </div>
          </LoadingRegion>
        </div>
      </section>
      <section>
        <p className="agent-label">What the agent reads</p>
        <ul className="agent-list agent-reads">
          {seen.map(({ component, label, value }) => (
            <li key={label}>
              <code>{component}</code>
              <span>{label}</span>
              <span className="agent-value" data-value={value}>
                {value}
              </span>
            </li>
          ))}
        </ul>
        <p className="agent-label">What it does</p>
        <ol className="agent-list">
          {steps.map(([ref, action, step]) => (
            <li key={ref}>
              <code>{action}</code>
              <span>{ref}</span>
              <span className="agent-value" data-value={step}>
                {words[step]}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
