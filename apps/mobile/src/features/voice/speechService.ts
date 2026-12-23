import type { EventSubscription } from 'react-native';
import NativeSpendwiseSpeech, { type Spec } from '../../specs/NativeSpendwiseSpeech';

export type SpeechPermission = 'granted' | 'denied' | 'blocked' | 'undetermined';
export type SpeechErrorCode =
  | 'permission'
  | 'no_speech'
  | 'no_match'
  | 'network'
  | 'busy'
  | 'unavailable'
  | 'audio'
  | 'unknown';

export class SpeechError extends Error {
  constructor(readonly code: SpeechErrorCode, message: string) {
    super(message);
    this.name = 'SpeechError';
  }
}

export interface SpeechListeners {
  onPartial(text: string): void;
  onFinal(text: string): void;
  onError(error: SpeechError): void;
  onVolume(level: number): void;
}

export interface SpeechSession {
  /** Stop listening; the final result (or an error) follows. */
  stop(): void;
  /** Abort; no more callbacks. */
  cancel(): void;
}

export interface SpeechService {
  /** False when the native module isn't linked (e.g. a test or an old build). */
  readonly isSupported: boolean;
  isAvailable(locale: string): Promise<boolean>;
  getPermission(): Promise<SpeechPermission>;
  requestPermission(): Promise<SpeechPermission>;
  start(
    options: { locale: string; hints: string[] },
    listeners: SpeechListeners,
  ): Promise<SpeechSession>;
}

const ERROR_CODES: readonly SpeechErrorCode[] = [
  'permission',
  'no_speech',
  'no_match',
  'network',
  'busy',
  'unavailable',
  'audio',
];
const toCode = (code: unknown): SpeechErrorCode =>
  ERROR_CODES.find(known => known === code) ?? 'unknown';

const PERMISSIONS: readonly SpeechPermission[] = ['granted', 'denied', 'blocked', 'undetermined'];
const toPermission = (status: string): SpeechPermission =>
  PERMISSIONS.find(known => known === status) ?? 'denied';

/**
 * JS face of the SpendwiseSpeech Turbo Module: string codes become typed values,
 * and each session owns its event subscriptions so a stale session can never
 * deliver results into a new one.
 */
export function createSpeechService(
  native: Spec | null | undefined = NativeSpendwiseSpeech,
): SpeechService {
  if (!native) {
    const unsupported = async (): Promise<never> => {
      throw new SpeechError('unavailable', 'Voice input is not available in this build.');
    };
    return {
      isSupported: false,
      isAvailable: async () => false,
      getPermission: async () => 'denied',
      requestPermission: async () => 'denied',
      start: unsupported,
    };
  }

  return {
    isSupported: true,
    isAvailable: locale => native.isAvailable(locale),
    getPermission: async () => toPermission(await native.getPermissionStatus()),
    requestPermission: async () => toPermission(await native.requestPermission()),

    async start({ locale, hints }, listeners) {
      let active = true;
      const subscriptions: EventSubscription[] = [];
      const end = () => {
        active = false;
        subscriptions.forEach(subscription => subscription.remove());
        subscriptions.length = 0;
      };

      subscriptions.push(
        native.onResult(event => {
          if (!active) return;
          if (event.isFinal) {
            end();
            listeners.onFinal(event.text);
          } else {
            listeners.onPartial(event.text);
          }
        }),
        native.onError(event => {
          if (!active) return;
          end();
          listeners.onError(new SpeechError(toCode(event.code), event.message));
        }),
        native.onVolume(level => {
          if (active) listeners.onVolume(level);
        }),
      );

      try {
        await native.start(locale, hints, true);
      } catch (error) {
        end();
        const { code, message } = (error ?? {}) as { code?: unknown; message?: string };
        throw new SpeechError(toCode(code), message ?? 'Could not start listening.');
      }

      return {
        stop: () => {
          if (active) native.stop();
        },
        cancel: () => {
          if (!active) return;
          end();
          native.cancel();
        },
      };
    },
  };
}

export const speechService = createSpeechService();
