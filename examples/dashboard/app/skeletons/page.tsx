import type { Metadata } from 'next';
import { Skeleton } from '@/registry/dotquilt/skeleton';
import { buttonClass } from '../theme-toggle';

export const metadata: Metadata = {
  title: 'shadcn/ui skeletons, drawn in marks',
  description:
    "shadcn/ui's own skeleton layouts, with Dotquilt's Skeleton in place of the grey boxes.",
  // A page for checking the block, not one to find in a search.
  robots: { index: false },
};

/** Layouts written for shadcn/ui's Skeleton: the import is different, and they fit a narrow phone. */
export default function SkeletonsPage() {
  return (
    <main className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-8 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-semibold text-xl">shadcn/ui skeletons</h1>
        <a href="/" className={buttonClass}>
          Dashboard
        </a>
      </header>
      <section aria-label="Profile" className="flex items-center gap-4">
        <Skeleton className="size-12 shrink-0 rounded-full" />
        <div className="grid min-w-0 grid-cols-[minmax(0,auto)] gap-2">
          <Skeleton className="h-4 w-[250px] max-w-full" />
          <Skeleton className="h-4 w-[200px] max-w-full" />
        </div>
      </section>
      <section aria-label="Card" className="grid max-w-xs gap-3">
        <Skeleton className="aspect-video w-full rounded-xl" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </section>
      <section aria-label="Form" className="grid max-w-xs gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-24" />
      </section>
      <section aria-label="Rows" className="grid gap-2">
        {['a', 'b', 'c'].map((row) => (
          <div className="flex gap-4" key={row}>
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </section>
    </main>
  );
}
