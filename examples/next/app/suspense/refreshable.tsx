'use client';
import { SkeletonText, SuspenseRegion } from '@dotquilt/react';
import { use, useState, useTransition } from 'react';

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
    </section>
  );
}
