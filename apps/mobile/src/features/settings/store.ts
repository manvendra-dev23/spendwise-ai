import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { PaymentMethod } from '../expenses/types';

// MMKV: synchronous key-value storage, so settings are available on the first render.
const storage = createMMKV({ id: 'settings' });

const mmkvStorage: StateStorage = {
  getItem: name => storage.getString(name) ?? null,
  setItem: (name, value) => storage.set(name, value),
  removeItem: name => {
    storage.remove(name);
  },
};

/** 'system' follows the phone's setting; the app defaults to light. */
export type ThemePreference = 'light' | 'dark' | 'system';

interface SettingsState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  currency: string;
  /** Pre-selects the payment method the user picked last time. */
  lastPaymentMethod: PaymentMethod | null;
  setLastPaymentMethod: (method: PaymentMethod | null) => void;
  /** Daily "log your spends" reminder (local notification), off until the user turns it on. */
  reminder: { enabled: boolean; hour: number; minute: number };
  setReminder: (reminder: { enabled: boolean; hour: number; minute: number }) => void;
  /** Notify at 80% / 100% of a budget. */
  budgetAlerts: boolean;
  setBudgetAlerts: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      theme: 'light',
      setTheme: theme => set({ theme }),
      currency: 'INR',
      lastPaymentMethod: null,
      setLastPaymentMethod: method => set({ lastPaymentMethod: method }),
      reminder: { enabled: false, hour: 21, minute: 0 },
      setReminder: reminder => set({ reminder }),
      budgetAlerts: true,
      setBudgetAlerts: budgetAlerts => set({ budgetAlerts }),
    }),
    { name: 'settings', version: 1, storage: createJSONStorage(() => mmkvStorage) },
  ),
);
