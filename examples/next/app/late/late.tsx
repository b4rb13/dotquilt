'use client';

import { LoadingRegion, SkeletonText } from '@dotquilt/react';
import { useState } from 'react';

/** A page whose first loader arrives on a click. */
export function Late({ served }: { served: boolean }) {
  const [open, setOpen] = useState(served);
  return (
    <main>
      <h1>Late</h1>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <LoadingRegion
          state="pending"
          delay={60_000}
          aria-label="Details"
          placeholder={<SkeletonText lines={2} />}
        />
      )}
    </main>
  );
}
