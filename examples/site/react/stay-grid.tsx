'use client';
import { LoadingRegion, SkeletonBlock, SkeletonLine } from '@dotquilt/react';
import { useEffect, useState } from 'react';

interface Stay {
  id: string;
  name: string;
  price: string;
  photo: string;
}

async function fetchStays(near: string, signal: AbortSignal): Promise<Stay[]> {
  const response = await fetch(`/api/stays?near=${near}`, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

type Result =
  | { status: 'loading' }
  | { status: 'done'; stays: Stay[] }
  | { status: 'failed' };

function StayGrid({ near }: { near: string }) {
  const [result, setResult] = useState<Result>({ status: 'loading' });

  useEffect(() => {
    const request = new AbortController();
    setResult({ status: 'loading' });
    fetchStays(near, request.signal)
      .then((stays) => setResult({ status: 'done', stays }))
      .catch(() => {
        if (!request.signal.aborted) setResult({ status: 'failed' });
      });
    return () => request.abort();
  }, [near]);

  return (
    <LoadingRegion
      aria-label={`Places near the ${near}`}
      state={result.status === 'loading' ? 'pending' : 'ready'}
      cycle={near}
      timing={result.status === 'failed' ? { duration: 0 } : undefined}
      // Six cards hold the place. If fewer or more arrive, the list adjusts.
      placeholder={
        <ul className="stays">
          {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
            <li key={key}>
              <SkeletonBlock style={{ height: 170 }} />
              <SkeletonLine style={{ width: '72%' }} />
              <SkeletonLine style={{ width: '44%' }} />
            </li>
          ))}
        </ul>
      }
    >
      {result.status === 'done' && (
        <ul className="stays">
          {result.stays.map((stay) => (
            <li key={stay.id}>
              <img src={stay.photo} alt="" height={170} />
              <p>{stay.name}</p>
              <p>Two nights, from {stay.price}</p>
            </li>
          ))}
        </ul>
      )}
      {result.status === 'failed' && (
        <p role="alert">We couldn't load these places. Try again later.</p>
      )}
    </LoadingRegion>
  );
}

const filters = ['lake', 'sea', 'city'];

export function Stays() {
  const [near, setNear] = useState('lake');
  return (
    <main>
      <h1>Weekend in June</h1>
      {filters.map((filter) => (
        <button
          key={filter}
          type="button"
          aria-pressed={filter === near}
          onClick={() => setNear(filter)}
        >
          {filter}
        </button>
      ))}
      <StayGrid near={near} />
    </main>
  );
}
