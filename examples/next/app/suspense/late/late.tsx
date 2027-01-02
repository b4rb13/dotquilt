'use client';
import { LoadingRegion, SkeletonText, SuspenseRegion } from '@dotquilt/react';
import { Suspense, use, useState } from 'react';

const text = 'Revenue grew 12% this month.';

/** At once on the server; in the browser it takes as long as a slow script. */
const load = () =>
  typeof window === 'undefined'
    ? Promise.resolve(text)
    : new Promise<string>((resolve) => setTimeout(resolve, 1000, text));

function Words({ words }: { words: Promise<string> }) {
  return <p>{use(words)}</p>;
}

export function Late() {
  const [words] = useState(load);
  return (
    <>
      {/* Registers the element while the regions below wait to be hydrated. */}
      <LoadingRegion state="ready" aria-label="Note">
        <p>The page’s HTML has all of this.</p>
      </LoadingRegion>
      <SuspenseRegion
        aria-label="Waits inside"
        id="inside"
        placeholder={<SkeletonText lines={1} />}
      >
        <Words words={words} />
      </SuspenseRegion>
      <Suspense>
        <Words words={words} />
        <SuspenseRegion
          aria-label="Waits with others"
          id="beside"
          placeholder={<SkeletonText lines={1} />}
        >
          <p>Support replies are faster.</p>
        </SuspenseRegion>
      </Suspense>
    </>
  );
}
