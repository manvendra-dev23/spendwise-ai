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

interface SettingsState {
  currency: string;
  /** Pre-selects the payment method the user picked last time. */
  lastPaymentMethod: PaymentMethod | null;
  setLastPaymentMethod: (method: PaymentMethod | null) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      currency: 'INR',
      lastPaymentMethod: null,
      setLastPaymentMethod: method => set({ lastPaymentMethod: method }),
    }),
    { name: 'settings', version: 1, storage: createJSONStorage(() => mmkvStorage) },
  ),
);
