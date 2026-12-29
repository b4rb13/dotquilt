import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dashboard } from './dashboard';
import { invoices } from './invoices';
import { months } from './months';
import type { Result } from './panel';
import './styles.css';

// Each request is settled by its own button, so every state can be seen.
function useRequest<T>(): Result<T> & {
  start(): void;
  settle(data: T): void;
  fail(): void;
} {
  const [result, setResult] = useState<Omit<Result<T>, 'retry'>>({
    loading: true,
  });
  const start = () => setResult(({ data }) => ({ data, loading: true }));
  return {
    ...result,
    start,
    retry: start,
    settle: (data) => setResult({ data, loading: false }),
    fail: () =>
      setResult(({ data }) => ({ data, loading: false, failed: true })),
  };
}

function App() {
  const total = useRequest<string>();
  const revenue = useRequest<typeof months>();
  const due = useRequest<typeof invoices>();
  const actions: [string, () => void][] = [
    ['Total arrives', () => total.settle('$48,120')],
    ['Chart arrives', () => revenue.settle(months)],
    ['Table arrives', () => due.settle(invoices)],
    ['Table arrives empty', () => due.settle([])],
    ['Table fails', due.fail],
    ['Refresh', () => [total, revenue, due].map((request) => request.start())],
  ];
  return (
    <main>
      <h1>A dashboard, loading</h1>
      <div className="actions">
        {actions.map(([name, run]) => (
          <button type="button" key={name} onClick={run}>
            {name}
          </button>
        ))}
      </div>
      <Dashboard total={total} months={revenue} invoices={due} />
    </main>
  );
}

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
