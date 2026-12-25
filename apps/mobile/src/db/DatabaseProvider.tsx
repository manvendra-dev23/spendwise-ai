import React, { createContext, useContext, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import BootSplash from 'react-native-bootsplash';
import { markStartup } from '../lib/startupTiming';
import { createBudgetRepository, type BudgetRepository } from '../features/budgets/repository';
import { createDataRepository, type DataRepository } from '../features/data/repository';
import { createExpenseRepository, type ExpenseRepository } from '../features/expenses/repository';
import { createInsightsRepository, type InsightsRepository } from '../features/insights/repository';
import { createOutboxRepository, type OutboxRepository } from '../features/outbox/repository';
import { createDatabase } from './createDatabase';
import { runMigrations } from './migrate';
import { openOpSqliteExecutor } from './opSqliteExecutor';
import { seedDefaultCategories } from './seed';

interface Repositories {
  expenses: ExpenseRepository;
  outbox: OutboxRepository;
  insights: InsightsRepository;
  budgets: BudgetRepository;
  data: DataRepository;
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; repositories: Repositories }
  | { status: 'error'; message: string };

const RepositoryContext = createContext<Repositories | null>(null);

/** Opens SQLite, runs pending migrations and seeds categories before showing the app. */
export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const executor = openOpSqliteExecutor();
        await runMigrations(executor);
        const db = createDatabase(executor);
        await seedDefaultCategories(db);
        if (!cancelled) {
          setState({
            status: 'ready',
            repositories: {
              expenses: createExpenseRepository(db),
              outbox: createOutboxRepository(db),
              insights: createInsightsRepository(db),
              budgets: createBudgetRepository(db),
              data: createDataRepository(db),
            },
          });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The native splash stays up until the database is open (or failed), so the
  // first frame the user sees is real content, not a blank screen.
  useEffect(() => {
    if (state.status === 'ready') markStartup('dbReady');
    if (state.status !== 'loading') BootSplash.hide({ fade: true }).catch(() => {});
  }, [state.status]);

  if (state.status === 'loading') {
    return <View className="flex-1 bg-background" />;
  }
  if (state.status === 'error') {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <Text className="text-center text-lg font-semibold text-foreground">
          Couldn’t open your data
        </Text>
        <Text className="mt-2 text-center text-sm text-muted">{state.message}</Text>
      </View>
    );
  }
  return (
    <RepositoryContext.Provider value={state.repositories}>{children}</RepositoryContext.Provider>
  );
}

function useRepositories(): Repositories {
  const repositories = useContext(RepositoryContext);
  if (!repositories) {
    throw new Error('Repositories are only available inside <DatabaseProvider>');
  }
  return repositories;
}

export const useExpenseRepository = (): ExpenseRepository => useRepositories().expenses;
export const useOutboxRepository = (): OutboxRepository => useRepositories().outbox;
export const useInsightsRepository = (): InsightsRepository => useRepositories().insights;
export const useBudgetRepository = (): BudgetRepository => useRepositories().budgets;
export const useDataRepository = (): DataRepository => useRepositories().data;
