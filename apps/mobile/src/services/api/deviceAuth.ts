import type { RegisterDeviceResponse } from '@spendwise/shared';
import type { TokenProvider } from './client';

export interface StoredDevice {
  installId: string;
  token: string | null;
  expiresAt: string | null;
}

/** Where the device identity lives (Keychain in the app, memory in tests). */
export interface DeviceStore {
  load(): Promise<StoredDevice | null>;
  save(device: StoredDevice): Promise<void>;
}

export interface DeviceAuthDeps {
  store: DeviceStore;
  register: (installId: string) => Promise<RegisterDeviceResponse>;
  newId: () => string;
  now?: () => Date;
}

/** Renew a day early so a token never expires mid-request. */
const RENEW_BEFORE_MS = 24 * 60 * 60 * 1000;

/**
 * Anonymous device identity: a random install id, exchanged for a signed token
 * the Worker uses to rate-limit per device. Concurrent callers share one
 * registration request instead of each starting their own.
 */
export function createDeviceAuth({
  store,
  register,
  newId,
  now = () => new Date(),
}: DeviceAuthDeps): TokenProvider {
  let cached: StoredDevice | null = null;
  let pending: Promise<string> | null = null;

  async function current(): Promise<StoredDevice> {
    if (!cached) {
      cached = (await store.load()) ?? { installId: newId(), token: null, expiresAt: null };
    }
    return cached;
  }

  const isFresh = (device: StoredDevice) =>
    device.token !== null &&
    device.expiresAt !== null &&
    Date.parse(device.expiresAt) - now().getTime() > RENEW_BEFORE_MS;

  async function registerAndSave(): Promise<string> {
    const device = await current();
    const issued = await register(device.installId);
    cached = { installId: device.installId, token: issued.token, expiresAt: issued.expiresAt };
    await store.save(cached);
    return issued.token;
  }

  return {
    async getToken() {
      const device = await current();
      if (isFresh(device) && device.token) return device.token;
      pending ??= registerAndSave().finally(() => {
        pending = null;
      });
      return pending;
    },
    async invalidate() {
      const device = await current();
      cached = { ...device, token: null, expiresAt: null };
      await store.save(cached);
    },
  };
}
