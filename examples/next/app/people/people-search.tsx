'use client';
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/react';
import { useEffect, useRef, useState } from 'react';

interface Person {
  id: string;
  name: string;
  role: string;
}

async function fetchPeople(text: string, signal: AbortSignal) {
  const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as Person[];
}

export function PeopleSearch() {
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<{ text: string; people: Person[] }>();
  const [status, setStatus] = useState<'loading' | 'done' | 'failed'>(
    'loading',
  );
  const latest = useRef<AbortController>(undefined);

  function search(text: string) {
    // Only the latest search may update the list.
    latest.current?.abort();
    const request = new AbortController();
    latest.current = request;
    setText(text);
    setStatus('loading');
    fetchPeople(text, request.signal).then(
      (people) => {
        if (request.signal.aborted) return;
        setAnswer({ text, people });
        setStatus('done');
      },
      () => {
        if (request.signal.aborted) return;
        // The last results don't answer this search.
        setAnswer(undefined);
        setStatus('failed');
      },
    );
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on mount.
  useEffect(() => {
    search('');
    return () => latest.current?.abort();
  }, []);

  return (
    <section>
      <label>
        Search people{' '}
        <input
          type="search"
          value={text}
          onChange={(event) => search(event.target.value)}
        />
      </label>
      <p className="found" role="status">
        {answer && `${answer.people.length} found`}
      </p>
      <LoadingRegion
        aria-label="People"
        // With results on screen a new search keeps them there.
        state={
          status !== 'loading' ? 'ready' : answer ? 'refreshing' : 'pending'
        }
        timing={status === 'failed' ? { duration: 0 } : undefined}
        placeholder={
          <ul className="people">
            {[1, 2, 3, 4].map((row) => (
              <li key={row} className="person">
                <SkeletonCircle style={{ width: 40 }} />
                <SkeletonText lines={2} />
              </li>
            ))}
          </ul>
        }
      >
        {status === 'failed' ? (
          <p role="alert">
            We couldn’t search right now.{' '}
            <button type="button" onClick={() => search(text)}>
              Try again
            </button>
          </p>
        ) : answer?.people.length === 0 ? (
          <p>No one matches “{answer.text}”.</p>
        ) : (
          <ul className="people">
            {answer?.people.map((person) => (
              <li key={person.id} className="person">
                <span className="avatar" aria-hidden="true">
                  {person.name[0]}
                </span>
                <p>
                  {person.name}
                  <br />
                  {person.role}
                </p>
              </li>
            ))}
          </ul>
        )}
      </LoadingRegion>
    </section>
  );
}
