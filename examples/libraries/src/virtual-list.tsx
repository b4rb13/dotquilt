import { SkeletonLine } from '@dotquilt/react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState } from 'react';

const pageSize = 50;

/** `count` rows, of which only those in view exist; each page loads once. */
export function VirtualList({
  count,
  load,
}: {
  count: number;
  load(page: number): Promise<string[]>;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const asked = useRef(new Set<number>());
  const [pages, setPages] = useState<ReadonlyMap<number, string[]>>(new Map());
  const list = useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: () => 40,
    overscan: 4,
  });
  const rows = list.getVirtualItems();
  const first = Math.floor((rows[0]?.index ?? 0) / pageSize);
  const last = Math.floor((rows.at(-1)?.index ?? 0) / pageSize);
  useEffect(() => {
    // Wait for the scroll to settle, so rows that only fly past aren't loaded.
    const settled = setTimeout(() => {
      for (let page = first; page <= last; page++) {
        if (asked.current.has(page)) continue;
        asked.current.add(page);
        load(page).then((names) =>
          setPages((known) => new Map(known).set(page, names)),
        );
      }
    }, 100);
    return () => clearTimeout(settled);
  }, [first, last, load]);
  return (
    <section
      className="scroller"
      ref={scroller}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll it
      tabIndex={0}
      aria-label="All customers"
    >
      <div style={{ height: list.getTotalSize(), position: 'relative' }}>
        {rows.map(({ index, key, start }) => {
          const name = pages.get(Math.floor(index / pageSize))?.[
            index % pageSize
          ];
          return (
            <div
              className="row"
              key={key}
              style={{ position: 'absolute', top: start, width: '100%' }}
            >
              {name ?? <SkeletonLine style={{ width: '45%' }} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
