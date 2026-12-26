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
  /** Finished (or skipped) the first-run intro. */
  onboarded: boolean;
  /**
   * The user agreed to send transcripts (text only) to the AI. Off = nothing
   * leaves the phone: the on-device parser reads entries and no re-parse is queued.
   */
  aiConsent: boolean;
  completeOnboarding: (aiConsent: boolean) => void;
  setAiConsent: (aiConsent: boolean) => void;
  /** Require Face ID / fingerprint / device passcode to open the app. */
  appLock: boolean;
  setAppLock: (appLock: boolean) => void;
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
  /** Send anonymous crash reports (Sentry, release builds). On by default, disclosed in the privacy policy. */
  crashReports: boolean;
  setCrashReports: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      onboarded: false,
      aiConsent: false,
      completeOnboarding: aiConsent => set({ onboarded: true, aiConsent }),
      setAiConsent: aiConsent => set({ aiConsent }),
      appLock: false,
      setAppLock: appLock => set({ appLock }),
      theme: 'light',
      setTheme: theme => set({ theme }),
      currency: 'INR',
      lastPaymentMethod: null,
      setLastPaymentMethod: method => set({ lastPaymentMethod: method }),
      reminder: { enabled: false, hour: 21, minute: 0 },
      setReminder: reminder => set({ reminder }),
      budgetAlerts: true,
      setBudgetAlerts: budgetAlerts => set({ budgetAlerts }),
      crashReports: true,
      setCrashReports: crashReports => set({ crashReports }),
    }),
    { name: 'settings', version: 1, storage: createJSONStorage(() => mmkvStorage) },
  ),
);

/** Back to first-run defaults (used by "Delete all data"). */
export function resetSettings(): void {
  storage.clearAll();
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
}
