import './global.css';

import React, { useMemo } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { DatabaseProvider } from './src/db/DatabaseProvider';
import { BudgetAlertsHost } from './src/features/budgets/BudgetAlertsHost';
import { OutboxHost } from './src/features/outbox/OutboxHost';
import { queryClient } from './src/lib/queryClient';
import { RootNavigator } from './src/navigation/RootNavigator';
import { createNavigationTheme } from './src/navigation/theme';
import { SnackbarHost, ThemeProvider, useTheme } from './src/ui';

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DatabaseProvider>
              <AppNavigation />
              <OutboxHost />
              <BudgetAlertsHost />
              <SnackbarHost />
            </DatabaseProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppNavigation() {
  const { scheme, palette } = useTheme();
  const navigationTheme = useMemo(() => createNavigationTheme(scheme, palette), [scheme, palette]);

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <RootNavigator />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
