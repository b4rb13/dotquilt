'use client';
import { SkeletonText, SuspenseRegion } from '@dotquilt/react';
import { Activity, use, useState, useTransition } from 'react';

function load(month: string) {
  return new Promise<string>((resolve) => {
    setTimeout(resolve, 600, `${month}: support replies are faster.`);
  });
}

function Notes({ notes }: { notes: Promise<string> }) {
  return <p>{use(notes)}</p>;
}

/** The same region for data the browser asks for. */
export function Refreshable() {
  const [notes, setNotes] = useState<Promise<string>>();
  const [isPending, startTransition] = useTransition();
  const [hidden, setHidden] = useState(false);
  return (
    <section>
      <button type="button" onClick={() => setNotes(load('May'))}>
        Load May
      </button>
      <button
        type="button"
        onClick={() => startTransition(() => setNotes(load('June')))}
      >
        Refresh to June
      </button>
      <button type="button" onClick={() => setHidden(!hidden)}>
        {hidden ? 'Show notes' : 'Hide notes'}
      </button>
      {/* Hidden and shown again, as a page is when a visitor comes back to it. */}
      <Activity mode={hidden ? 'hidden' : 'visible'}>
        {notes && (
          <SuspenseRegion
            aria-label="Notes"
            id="notes"
            refreshing={isPending}
            placeholder={<SkeletonText fit="text" lines={1} />}
          >
            <Notes notes={notes} />
          </SuspenseRegion>
        )}
      </Activity>
    </section>
  );
}
