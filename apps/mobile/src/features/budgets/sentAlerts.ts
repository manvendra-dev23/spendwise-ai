import { createMMKV } from 'react-native-mmkv';

/**
 * Budget alerts already sent (keys from `alertKey`), so each threshold notifies
 * once per month and limit. Keys of other months are dropped when saving.
 */
const storage = createMMKV({ id: 'budget-alerts' });
const KEY = 'sent';

export const sentAlerts = {
  get(): Set<string> {
    try {
      return new Set(JSON.parse(storage.getString(KEY) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  },
  add(monthKey: string, keys: string[]) {
    if (keys.length === 0) return;
    const kept = [...this.get()].filter(key => key.startsWith(`${monthKey}:`));
    storage.set(KEY, JSON.stringify([...new Set([...kept, ...keys])]));
  },
};

/** Used by "Delete all data". */
export const clearSentAlertsStorage = (): void => storage.clearAll();
