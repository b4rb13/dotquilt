import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { InfiniteList } from './infinite-list';
import './styles.css';
import { VirtualList } from './virtual-list';

// As if from an API: a page of names, a moment later.
const load = (kind: string, size: number) => (page: number) =>
  new Promise<string[]>((resolve) => {
    setTimeout(
      () =>
        resolve(
          Array.from(
            { length: size },
            (_, i) => `${kind} ${page * size + i + 1}`,
          ),
        ),
      300,
    );
  });
const customers = load('Customer', 50);
const events = load('Event', 20);

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <main>
        <h1>Long lists, loading</h1>
        <div className="grid">
          <VirtualList count={10000} load={customers} />
          <InfiniteList pages={5} load={events} />
        </div>
      </main>
    </StrictMode>,
  );
