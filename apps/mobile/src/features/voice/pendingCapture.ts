import { createMMKV } from 'react-native-mmkv';

/**
 * The last transcript that hasn't been saved or dismissed yet. Written the moment
 * speech recognition finishes, cleared when the user saves or leaves the voice
 * screen. If the app is killed in between (mid-parse, or on the review cards),
 * it's still here on the next launch and Home offers to finish it.
 */
const storage = createMMKV({ id: 'voice-capture' });
const KEY = 'pending';

export interface PendingCapture {
  transcript: string;
  capturedAt: string;
}

export const pendingCapture = {
  get(): PendingCapture | null {
    const raw = storage.getString(KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PendingCapture;
    } catch {
      return null;
    }
  },
  set(transcript: string) {
    storage.set(KEY, JSON.stringify({ transcript, capturedAt: new Date().toISOString() }));
  },
  clear() {
    storage.remove(KEY);
  },
};

/** Used by "Delete all data". */
export const clearPendingCaptureStorage = (): void => storage.clearAll();
