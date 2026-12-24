import { useCallback } from 'react';
import Share from 'react-native-share';
import { useQueryClient } from '@tanstack/react-query';
import { useDataRepository } from '../../db/DatabaseProvider';
import { toLocalDateKey } from '../../lib/dates';
import { clearDeviceIdentity } from '../../services/api/keychainDeviceStore';
import { cancelAllNotifications } from '../../services/notifications';
import { clearSentAlertsStorage } from '../budgets/sentAlerts';
import { useCategories } from '../expenses/hooks';
import { disableAppLock } from '../security/appLock';
import { resetSettings } from '../settings/store';
import { clearPendingCaptureStorage } from '../voice/pendingCapture';
import { expensesToCsv, utf8ToBase64 } from './csv';

/** Builds a CSV of every expense and opens the share sheet (save to Files/Drive, email…). */
export function useExportCsv() {
  const data = useDataRepository();
  const { byId } = useCategories();
  return useCallback(async (): Promise<number> => {
    const rows = await data.listAllExpenses();
    // BOM so Excel reads it as UTF-8 (₹, Hindi merchant names).
    const csv = `\uFEFF${expensesToCsv(rows, byId)}`;
    await Share.open({
      title: 'Export expenses',
      url: `data:text/csv;base64,${utf8ToBase64(csv)}`,
      type: 'text/csv',
      filename: `spendwise-${toLocalDateKey(new Date())}`,
      failOnCancel: false,
    });
    return rows.length;
  }, [data, byId]);
}

/**
 * Erases everything and returns the app to first launch: database rows,
 * settings, queued work, alerts already sent, the device identity, the app-lock
 * secret and scheduled notifications.
 */
export function useEraseAllData() {
  const data = useDataRepository();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await data.eraseEverything();
    clearPendingCaptureStorage();
    clearSentAlertsStorage();
    await Promise.allSettled([disableAppLock(), clearDeviceIdentity(), cancelAllNotifications()]);
    queryClient.clear();
    resetSettings(); // onboarded → false: the intro shows again
  }, [data, queryClient]);
}
