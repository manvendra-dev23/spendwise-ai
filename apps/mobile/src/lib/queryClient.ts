import { QueryClient } from '@tanstack/react-query';

/**
 * Local SQLite data is the source of truth, so:
 *  - `networkMode: 'always'`: never pause DB queries just because the phone is offline
 *    (TanStack's default pauses queries/mutations when offline).
 *  - `staleTime: Infinity`: data only changes through our own mutations, which
 *    invalidate the affected query keys.
 * API calls added in Phase 2 will opt back into `networkMode: 'online'`.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', staleTime: Infinity, retry: false },
    mutations: { networkMode: 'always', retry: false },
  },
});
