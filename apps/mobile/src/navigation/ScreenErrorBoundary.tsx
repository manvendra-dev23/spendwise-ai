import React from 'react';
import { View } from 'react-native';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { ErrorBoundary, ErrorState } from '../ui';

/**
 * Wraps every screen (navigators' `screenLayout`). A crash or a failed query
 * (queries throw when they have no data to show, see lib/queryClient.ts) only
 * replaces that screen; tabs and the rest of the app keep working. "Try again"
 * resets the failed queries so they fetch again, then re-renders the screen.
 */
export function ScreenErrorBoundary({ children }: { children: React.ReactNode }) {
  const { reset } = useQueryErrorResetBoundary();
  return (
    <ErrorBoundary onReset={reset} fallback={renderFallback}>
      {children}
    </ErrorBoundary>
  );
}

function renderFallback(retry: () => void) {
  return (
    <View className="flex-1 justify-center bg-background">
      <ErrorState onRetry={retry} />
    </View>
  );
}

/** For a navigator's `screenLayout` prop. */
export function renderScreenLayout({ children }: { children: React.ReactElement }) {
  return <ScreenErrorBoundary>{children}</ScreenErrorBoundary>;
}
