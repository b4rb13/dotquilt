'use client';
import { SkeletonText, SuspenseRegion } from '@dotquilt/react';
import { catchError, type ErrorInfo } from 'next/error';
import { type ReactNode, useTransition } from 'react';

const Failure = catchError(
  ({ start }: { start: (retry: () => void) => void }, { retry }: ErrorInfo) => (
    <p role="alert">
      We couldn’t load your team.{' '}
      <button type="button" onClick={() => start(retry)}>
        Try again
      </button>
    </p>
  ),
);

/** Around a Server Component: `retry` asks the server for it again. */
export function TeamPanel({ children }: { children: ReactNode }) {
  const [isPending, startTransition] = useTransition();
  return (
    <SuspenseRegion
      aria-label="Your team"
      refreshing={isPending}
      placeholder={<SkeletonText fit="text" lines={1} />}
    >
      <Failure start={startTransition}>{children}</Failure>
    </SuspenseRegion>
  );
}
