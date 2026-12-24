import { Platform } from 'react-native';
import * as Keychain from 'react-native-keychain';

/**
 * App lock without an extra native library: a dummy secret stored in the
 * Keychain / Keystore with an access-control policy of "biometrics or device
 * passcode". Reading it makes the OS show its own Face ID / fingerprint /
 * passcode prompt, so the unlock decision is made by the system, not by JS.
 */
const SERVICE = 'com.spendwiseai.app.lock';

/** How the OS unlock is called on this platform (UI copy). */
export const UNLOCK_METHODS =
  Platform.OS === 'ios'
    ? 'Face ID, Touch ID or your passcode'
    : 'your fingerprint, face or screen lock';

const PROMPT = { title: 'Unlock SpendWise', cancel: 'Cancel' };

/** Whether the device can lock at all (biometrics enrolled, or a passcode set). */
export async function canUseAppLock(): Promise<boolean> {
  try {
    return (
      (await Keychain.getSupportedBiometryType()) !== null ||
      (await Keychain.isPasscodeAuthAvailable())
    );
  } catch {
    return false;
  }
}

/** Creates the protected item and asks once, so turning it on proves it works. */
export async function enableAppLock(): Promise<boolean> {
  await Keychain.setGenericPassword('lock', '1', {
    service: SERVICE,
    accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE,
    accessible: Keychain.ACCESSIBLE.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
  });
  return (await unlock()) === 'unlocked';
}

/**
 * - `unlocked`: the OS checked the user and released the secret.
 * - `cancelled`: they cancelled or failed; stay locked and offer "Unlock".
 * - `unavailable`: the lock can't work any more. The device has no screen lock
 *   now, or the item is gone (the OS deletes `WHEN_PASSCODE_SET_THIS_DEVICE_ONLY`
 *   items when the passcode is removed; settings restored onto a new phone come
 *   without it). Staying locked would lock the user out of their own data for
 *   good, and anyone able to remove the passcode already knew it.
 */
export type UnlockResult = 'unlocked' | 'cancelled' | 'unavailable';

/** Shows the system prompt. */
export async function unlock(): Promise<UnlockResult> {
  if (!(await canUseAppLock())) return 'unavailable';
  try {
    const entry = await Keychain.getGenericPassword({
      service: SERVICE,
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE,
      authenticationPrompt: PROMPT,
    });
    return entry === false ? 'unavailable' : 'unlocked';
  } catch {
    return 'cancelled'; // cancelled, failed, or temporarily locked out
  }
}

export async function disableAppLock(): Promise<void> {
  await Keychain.resetGenericPassword({ service: SERVICE });
}
