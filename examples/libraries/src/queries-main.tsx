import { SkeletonText } from '@dotquilt/react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import useSWR from 'swr';
import { Panel, type Result } from './panel';
import { fromQuery, fromSwr } from './query-result';
import './styles.css';

// A stand-in for your API: the buttons answer the requests that are waiting.
interface Request {
  answer(names: string[]): void;
  fail(error: Error): void;
}
const waiting = new Set<Request>();
const fetchNames = () =>
  new Promise<string[]>((answer, fail) => {
    waiting.add({ answer, fail });
  });
function settle(run: (request: Request) => void) {
  for (const request of waiting) run(request);
  waiting.clear();
}

// Failures show at once here; both libraries retry on their own by default.
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const once = { shouldRetryOnError: false, dedupingInterval: 0 };

function Names({ label, result }: { label: string; result: Result<string[]> }) {
  return (
    <Panel
      label={label}
      result={result}
      placeholder={<SkeletonText lines={2} />}
      empty="Nobody here yet."
    >
      {(names) => (
        <ul>
          {names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function App() {
  const [team, setTeam] = useState(1);
  const query = useQuery({ queryKey: ['team', team], queryFn: fetchNames });
  const response = useSWR(`/teams/${team}`, fetchNames, once);
  const results = [fromQuery(query), fromSwr(response)] as const;
  const actions: [string, () => void][] = [
    ['Answer', () => settle((r) => r.answer(['Ana Kovač', 'Sam Lee']))],
    ['Answer empty', () => settle((r) => r.answer([]))],
    ['Fail', () => settle((r) => r.fail(new Error('No answer')))],
    ['Refresh', () => results.map((result) => result.retry())],
    ['Another team', () => setTeam((id) => id + 1)],
  ];
  return (
    <main>
      <h1>TanStack Query and SWR, loading</h1>
      <div className="actions">
        {actions.map(([name, run]) => (
          <button type="button" key={name} onClick={run}>
            {name}
          </button>
        ))}
      </div>
      <Names label="TanStack Query" result={results[0]} />
      <Names label="SWR" result={results[1]} />
    </main>
  );
}

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  );
