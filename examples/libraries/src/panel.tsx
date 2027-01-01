import { LoadingRegion } from '@dotquilt/react';
import { type ReactNode, useRef } from 'react';

/** One request: its latest data, and whether it is running or has failed. */
export interface Result<T> {
  data?: T | undefined;
  loading: boolean;
  failed?: boolean | undefined;
  retry(): void;
}

/** First load, a refresh over data already on screen, or settled. */
export function stateOf({ data, loading }: Result<unknown>) {
  if (!loading) return 'ready';
  return data === undefined ? 'pending' : 'refreshing';
}

/** A dashboard panel that loads, refreshes, comes back empty or fails. */
export function Panel<T extends readonly unknown[]>({
  label,
  result,
  placeholder,
  empty,
  children,
}: {
  label: string;
  result: Result<T>;
  placeholder: ReactNode;
  empty: string;
  children(data: T): ReactNode;
}) {
  const { data, failed } = result;
  const heading = useRef<HTMLHeadingElement>(null);
  const retry = () => {
    // The button is about to go: keep a keyboard user's place.
    heading.current?.focus();
    result.retry();
  };
  return (
    <section>
      <h2 ref={heading} tabIndex={-1}>
        {label}
      </h2>
      <LoadingRegion
        aria-label={label}
        state={stateOf(result)}
        delay={150}
        minDisplay={500}
        // An error or an empty answer isn't a reveal: swap at once.
        timing={failed || !data?.length ? { duration: 0 } : undefined}
        placeholder={placeholder}
      >
        {data?.length ? children(data) : null}
        {data?.length === 0 ? <p>{empty}</p> : null}
      </LoadingRegion>
      {failed ? (
        <p role="alert">
          Couldn’t load this.{' '}
          <button type="button" onClick={retry}>
            Try again
          </button>
        </p>
      ) : null}
    </section>
  );
}
