import React, { createContext, useContext, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { createExpenseRepository, type ExpenseRepository } from '../features/expenses/repository';
import { createDatabase } from './createDatabase';
import { runMigrations } from './migrate';
import { openOpSqliteExecutor } from './opSqliteExecutor';
import { seedDefaultCategories } from './seed';

type State =
  | { status: 'loading' }
  | { status: 'ready'; repository: ExpenseRepository }
  | { status: 'error'; message: string };

const RepositoryContext = createContext<ExpenseRepository | null>(null);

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
          setState({ status: 'ready', repository: createExpenseRepository(db) });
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
    <RepositoryContext.Provider value={state.repository}>{children}</RepositoryContext.Provider>
  );
}

export function useExpenseRepository(): ExpenseRepository {
  const repository = useContext(RepositoryContext);
  if (!repository) {
    throw new Error('useExpenseRepository must be used inside <DatabaseProvider>');
  }
  return repository;
}
