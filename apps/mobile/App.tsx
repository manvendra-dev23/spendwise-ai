import './global.css';

import React, { useMemo, useState } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { DatabaseProvider } from './src/db/DatabaseProvider';
import { BudgetAlertsHost } from './src/features/budgets/BudgetAlertsHost';
import { OutboxHost } from './src/features/outbox/OutboxHost';
import { queryClient } from './src/lib/queryClient';
import { useSettingsStore } from './src/features/settings/store';
import { AppLockGate } from './src/features/security/AppLockGate';
import { linking } from './src/navigation/linking';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ScreenErrorBoundary } from './src/navigation/ScreenErrorBoundary';
import { useIosQuickActions } from './src/navigation/useIosQuickActions';
import { createNavigationTheme } from './src/navigation/theme';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { SnackbarHost, ThemeProvider, useTheme } from './src/ui';

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            {/* Last resort for crashes outside a screen (hosts, providers). */}
            <ScreenErrorBoundary>
              <DatabaseProvider>
                <AppLockGate>
                  <AppNavigation />
                  <OutboxHost />
                  <BudgetAlertsHost />
                  <SnackbarHost />
                </AppLockGate>
              </DatabaseProvider>
            </ScreenErrorBoundary>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppNavigation() {
  const { scheme, palette } = useTheme();
  const navigationTheme = useMemo(() => createNavigationTheme(scheme, palette), [scheme, palette]);
  const onboarded = useSettingsStore(state => state.onboarded);
  const [navigationReady, setNavigationReady] = useState(false);
  useIosQuickActions(navigationReady);

  if (!onboarded) {
    return (
      <>
        <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
        <OnboardingScreen />
      </>
    );
  }

  return (
    <NavigationContainer
      theme={navigationTheme}
      linking={linking}
      onReady={() => setNavigationReady(true)}
    >
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <RootNavigator />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
