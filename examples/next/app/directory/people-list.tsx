'use client';
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/react';
import { useEffect, useRef, useState } from 'react';

interface Person {
  id: string;
  name: string;
  role: string;
}

/** One page of the list. Without people or an error it is still loading. */
interface Page {
  number: number;
  people?: Person[];
  more?: boolean;
  failed?: boolean;
}

async function fetchPage(number: number, signal: AbortSignal) {
  const response = await fetch(`/api/people?page=${number}`, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as { people: Person[]; more: boolean };
}

export function PeopleList() {
  const [pages, setPages] = useState<Page[]>([{ number: 1 }]);
  const button = useRef<HTMLButtonElement>(null);
  const last = pages[pages.length - 1] as Page;
  const { number, more, failed } = last;
  const loading = !last.people && !failed;
  const count = pages.reduce(
    (sum, page) => sum + (page.people?.length ?? 0),
    0,
  );

  // A page that is added to the list loads itself.
  useEffect(() => {
    if (!loading) return;
    const request = new AbortController();
    const settle = (answer: Omit<Page, 'number'>) => {
      if (request.signal.aborted) return;
      setPages((pages) => [...pages.slice(0, -1), { number, ...answer }]);
    };
    fetchPage(number, request.signal).then(settle, () =>
      settle({ failed: true }),
    );
    return () => request.abort();
  }, [number, loading]);

  // Loads the next page before the button is reached. Leave this out for a
  // list that only grows when people ask.
  useEffect(() => {
    if (!more || !button.current) return;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting)
          setPages((pages) => [...pages, { number: number + 1 }]);
      },
      { rootMargin: '300px' },
    );
    near.observe(button.current);
    return () => near.disconnect();
  }, [number, more]);

  function showMore() {
    if (failed) setPages([...pages.slice(0, -1), { number }]);
    else if (more) setPages([...pages, { number: number + 1 }]);
  }

  return (
    <section>
      <p role="status">{count > 0 && `${count} people`}</p>
      {/* A region for each page, so the rows above a new one never move. */}
      <div className="pages">
        {pages.map((page) => (
          <LoadingRegion
            key={page.number}
            aria-label={`People, page ${page.number}`}
            state={page.people || page.failed ? 'ready' : 'pending'}
            timing={page.failed ? { duration: 0 } : undefined}
            placeholder={
              <ul className="people">
                {[1, 2, 3, 4, 5].map((row) => (
                  <li key={row} className="person">
                    <SkeletonCircle style={{ width: 40 }} />
                    <SkeletonText lines={2} />
                  </li>
                ))}
              </ul>
            }
          >
            {page.failed ? (
              <p role="alert">We couldn’t load more people.</p>
            ) : (
              <ul className="people">
                {page.people?.map((person) => (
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
        ))}
      </div>
      {/* Always the same button, so it keeps the focus while a page loads. */}
      {(loading || failed || more) && (
        <button
          ref={button}
          type="button"
          aria-disabled={loading}
          onClick={showMore}
        >
          {failed ? 'Try again' : 'Show more'}
        </button>
      )}
    </section>
  );
}
