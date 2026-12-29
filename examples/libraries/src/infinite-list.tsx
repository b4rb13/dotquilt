import { SkeletonLine } from '@dotquilt/react';
import { useEffect, useRef, useState } from 'react';

/** Loads the next page when the skeleton rows at its end come into view. */
export function InfiniteList({
  pages,
  load,
}: {
  pages: number;
  load(page: number): Promise<string[]>;
}) {
  const [names, setNames] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const target = end.current;
    if (!target || page === pages) return;
    let stale = false;
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      watcher.disconnect();
      load(page).then((more) => {
        if (stale) return;
        setNames((known) => [...known, ...more]);
        setPage(page + 1);
      });
    });
    watcher.observe(target);
    return () => {
      stale = true;
      watcher.disconnect();
    };
  }, [page, pages, load]);
  return (
    <section
      className="scroller"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll it
      tabIndex={0}
      aria-label="Activity"
      aria-busy={page < pages}
    >
      <ol>
        {names.map((name) => (
          <li className="row" key={name}>
            {name}
          </li>
        ))}
        {page < pages
          ? [0, 1, 2].map((row) => (
              <li
                className="row"
                key={`skeleton-${row}`}
                ref={row === 0 ? end : undefined}
                aria-hidden="true"
              >
                <SkeletonLine style={{ width: '45%' }} />
              </li>
            ))
          : null}
      </ol>
    </section>
  );
}
