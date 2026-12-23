/**
 * UUID v7 (RFC 9562): 48-bit Unix-ms timestamp + version + random bits.
 * Created on the device (no server needed, works offline) and sorts by creation
 * time, which keeps SQLite's primary-key index append-friendly.
 *
 * Needs `crypto.getRandomValues`: provided by `react-native-get-random-values`
 * (imported first in index.js) on device, and natively by Node in Jest.
 */
// RN's TypeScript config has no DOM types; this is the one Web Crypto API we use.
declare const crypto: { getRandomValues<T extends ArrayBufferView>(array: T): T };

export function uuidv7(now: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  // 48-bit big-endian timestamp in bytes 0–5.
  let timestamp = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = timestamp % 256;
    timestamp = Math.floor(timestamp / 256);
  }
  // Bit manipulation is the point here: set the version and variant bits.
  /* eslint-disable no-bitwise */
  bytes[6] = 0x70 | ((bytes[6] ?? 0) & 0x0f); // version 7
  bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f); // RFC 4122 variant
  /* eslint-enable no-bitwise */

  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20,
  )}-${hex.slice(20)}`;
}
