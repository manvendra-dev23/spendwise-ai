import { useNetInfo } from '@react-native-community/netinfo';

/**
 * True unless the OS says we're offline. "Unknown" (null) counts as online: the
 * API client finds out soon enough, and a false "offline" warning is worse.
 */
export function useIsOnline(): boolean {
  const { isConnected, isInternetReachable } = useNetInfo();
  return isConnected !== false && isInternetReachable !== false;
}
