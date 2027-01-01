// Server Components that stream into a SuspenseRegion: the placeholder holds
// the place, and its marks hand over to the content when it arrives.
import { SkeletonText, SuspenseRegion } from '@dotquilt/react';
import { connection } from 'next/server';
import { Refreshable } from './refreshable';

async function Later({ ms, children }: { ms: number; children: string }) {
  await new Promise((resolve) => setTimeout(resolve, ms));
  return <p>{children}</p>;
}

export default async function SuspensePage({
  searchParams,
}: {
  searchParams: Promise<{ ms?: string }>;
}) {
  await connection();
  const ms = Number((await searchParams).ms ?? 2000);
  return (
    <div className="report">
      <h1>Report</h1>
      {/* Safari paints a streamed page once it has some 200 characters. */}
      <p>
        The figures below come from the server while you read this. Each part is
        sent as soon as it is ready, so the page opens at once and a slow query
        holds back only its own place. Until then, dots keep that place, and
        they take the shape of the words when those arrive.
      </p>
      <SuspenseRegion
        aria-label="Summary"
        id="streamed"
        placeholder={<SkeletonText fit="text" lines={1} />}
      >
        <Later ms={ms}>Revenue grew 12% this month.</Later>
      </SuspenseRegion>
      <Refreshable />
    </div>
  );
}
