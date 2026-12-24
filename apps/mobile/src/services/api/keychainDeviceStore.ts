import * as Keychain from 'react-native-keychain';
import type { DeviceStore, StoredDevice } from './deviceAuth';

const SERVICE = 'com.spendwiseai.app.device';

/**
 * The device token is a credential, so it goes in the iOS Keychain / Android
 * Keystore-backed storage rather than MMKV or AsyncStorage (plain files).
 */
export const keychainDeviceStore: DeviceStore = {
  async load() {
    const entry = await Keychain.getGenericPassword({ service: SERVICE });
    if (!entry) return null;
    try {
      return JSON.parse(entry.password) as StoredDevice;
    } catch {
      return null;
    }
  },
  async save(device) {
    await Keychain.setGenericPassword('device', JSON.stringify(device), {
      service: SERVICE,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  },
};

/** Forget this install's device identity (used by "Delete all data"). */
export async function clearDeviceIdentity(): Promise<void> {
  await Keychain.resetGenericPassword({ service: SERVICE });
}
