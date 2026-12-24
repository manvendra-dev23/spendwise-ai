import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { config } from '../../config';
import { useExpenseRepository, useOutboxRepository } from '../../db/DatabaseProvider';
import { api } from '../../services/api';
import { useSnackbar } from '../../ui';
import { expenseKeys } from '../expenses/hooks';
import { useSettingsStore } from '../settings/store';
import { createOutboxRunner, type RunResult } from './runner';

const listeners = new Set<() => void>();

/** Ask the runner to look at the outbox now (e.g. right after queueing a job). */
export function kickOutbox() {
  listeners.forEach(listener => listener());
}

const MIN_WAKE_MS = 1000;
const MAX_WAKE_MS = 30 * 60 * 1000;

function describe({ improved, needsReview }: RunResult): string | null {
  const parts: string[] = [];
  if (improved > 0) parts.push(`AI refined ${improved} ${improved === 1 ? 'expense' : 'expenses'}`);
  if (needsReview > 0) parts.push(`${needsReview} to review`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * Invisible component that keeps the outbox draining while the app is open.
 * Triggers: launch, app back in the foreground, connection restored, a new job,
 * and a timer for the next scheduled retry. (No background execution: the OS
 * decides that, so correctness never depends on it.)
 */
export function OutboxHost() {
  const expenses = useExpenseRepository();
  const outbox = useOutboxRepository();
  const queryClient = useQueryClient();
  const showSnackbar = useSnackbar(state => state.show);

  // Without consent nothing is sent: jobs wait until AI is turned on.
  const aiEnabled = useSettingsStore(state => state.aiConsent);

  const runner = useMemo(
    () =>
      createOutboxRunner({
        outbox,
        getExpenses: ids => expenses.getByIds(ids),
        parse: api.parseExpense,
        locale: config.speechLocale,
      }),
    [expenses, outbox],
  );

  useEffect(() => {
    if (!aiEnabled) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (at: Date | null) => {
      clearTimeout(timer);
      if (!at || disposed) return;
      const delay = Math.min(Math.max(at.getTime() - Date.now(), MIN_WAKE_MS), MAX_WAKE_MS);
      timer = setTimeout(() => run({ ignoreSchedule: false }), delay);
    };

    // Start, foreground, reconnect and kicks ignore the backoff schedule (a fresh
    // chance that it works now); the timer follows it.
    async function run({ ignoreSchedule = true }: { ignoreSchedule?: boolean } = {}) {
      if (disposed) return;
      try {
        if ((await NetInfo.fetch()).isConnected === false) return; // reconnect will trigger us
        const result = await runner.run({ ignoreSchedule });
        if (disposed) return;
        const message = describe(result);
        if (message) {
          await queryClient.invalidateQueries({ queryKey: expenseKeys.all });
          showSnackbar({ message });
        }
        schedule(result.nextDueAt);
      } catch {
        schedule(new Date(Date.now() + 60_000)); // e.g. a DB hiccup: look again later
      }
    }

    run();
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') run();
    });
    let wasConnected = true;
    const unsubscribeNet = NetInfo.addEventListener(state => {
      const connected = state.isConnected !== false;
      if (connected && !wasConnected) run();
      wasConnected = connected;
    });
    listeners.add(run);

    return () => {
      disposed = true;
      clearTimeout(timer);
      appState.remove();
      unsubscribeNet();
      listeners.delete(run);
    };
  }, [aiEnabled, runner, queryClient, showSnackbar]);

  return null;
}
