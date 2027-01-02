// Server Components that stream: each part is sent when its data is ready,
// and a Dotquilt placeholder holds its place until then. No region is needed,
// because the browser loads nothing itself.
import { SkeletonText } from '@dotquilt/react';
import { connection } from 'next/server';
import { Suspense } from 'react';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function Summary() {
  await wait(600);
  return <p>Revenue grew 12% this month.</p>;
}

async function Notes() {
  await wait(1200);
  return (
    <ul>
      <li>Two new plans went live.</li>
      <li>Support replies are faster.</li>
    </ul>
  );
}

export default async function StreamingPage() {
  await connection();
  await wait(600);
  return (
    <div className="report">
      <h1>Report</h1>
      <section aria-label="Summary">
        <Suspense fallback={<SkeletonText fit="text" lines={1} />}>
          <Summary />
        </Suspense>
      </section>
      <section aria-label="Notes">
        <Suspense fallback={<SkeletonText fit="text" lines={2} />}>
          <Notes />
        </Suspense>
      </section>
    </div>
  );
}
