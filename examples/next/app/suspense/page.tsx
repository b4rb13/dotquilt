// Server Components that stream into a SuspenseRegion: the placeholder holds
// the place, and its marks hand over to the content when it arrives.
import { SkeletonText, SuspenseRegion } from '@dotquilt/react';
import { connection } from 'next/server';
import { Refreshable } from './refreshable';
import { TeamPanel } from './team-panel';

async function Later({ ms, children }: { ms: number; children: string }) {
  await new Promise((resolve) => setTimeout(resolve, ms));
  return <p>{children}</p>;
}

const asked = new Set<string>();
/** Fails the first time each visit asks, as a busy server might. */
async function Team({ visit }: { visit: string }) {
  await new Promise((resolve) => setTimeout(resolve, 600));
  if (!asked.has(visit)) {
    asked.add(visit);
    throw new Error('The team service is busy');
  }
  return <p>Mira Holt leads support, with a team of nine.</p>;
}

export default async function SuspensePage({
  searchParams,
}: {
  searchParams: Promise<{ ms?: string; team?: string }>;
}) {
  await connection();
  const { ms: wait, team } = await searchParams;
  const ms = Number(wait ?? 2000);
  return (
    <div className="report">
      <h1>Report</h1>
      {/* Safari paints a streamed page once it has some 250 characters. */}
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
      <SuspenseRegion
        aria-label="Plan"
        id="taller"
        placeholder={<SkeletonText fit="text" lines={1} />}
      >
        <Later ms={ms}>
          Next month the team opens a second support desk, so that customers in
          the Americas get an answer on the same working day, and moves the
          three oldest reports to the new pipeline. Both are on schedule, and
          neither needs a decision this week.
        </Later>
      </SuspenseRegion>
      {team && (
        <TeamPanel>
          <Team visit={team} />
        </TeamPanel>
      )}
      <Refreshable />
    </div>
  );
}
