import { QueryClient } from '@tanstack/react-query';

/**
 * Local SQLite data is the source of truth, so:
 *  - `networkMode: 'always'`: never pause DB queries just because the phone is offline
 *    (TanStack's default pauses queries/mutations when offline).
 *  - `staleTime: Infinity`: data only changes through our own mutations, which
 *    invalidate the affected query keys.
 * API calls added in Phase 2 will opt back into `networkMode: 'online'`.
 *  - `throwOnError` when there's nothing to show: the screen's error boundary
 *    (navigation/ScreenErrorBoundary.tsx) shows "Try again" instead of an
 *    empty state that would wrongly say "no expenses". A failed refetch with
 *    data already on screen keeps showing that data.
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always',
        staleTime: Infinity,
        retry: false,
        throwOnError: (_error, query) => query.state.data === undefined,
      },
      mutations: { networkMode: 'always', retry: false },
    },
  });

export const queryClient = createQueryClient();
