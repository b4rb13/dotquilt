import type { UseQueryResult } from '@tanstack/react-query';
import type { SWRResponse } from 'swr';
import type { Result } from './panel';

/** A TanStack Query result as a panel's result. */
export function fromQuery<T>(query: UseQueryResult<T>): Result<T> {
  // Offline, a query waits instead of fetching: that is still loading.
  const loading = query.isFetching || query.isPaused;
  return {
    data: query.data,
    loading,
    failed: query.isError && !loading,
    retry: () => query.refetch(),
  };
}

/** An SWR response as a panel's result. */
export function fromSwr<T>(response: SWRResponse<T>): Result<T> {
  const { data, error, isValidating, mutate } = response;
  return {
    data,
    loading: isValidating,
    // SWR keeps the last error until a retry succeeds.
    failed: error !== undefined && !isValidating,
    retry: () => mutate(),
  };
}
