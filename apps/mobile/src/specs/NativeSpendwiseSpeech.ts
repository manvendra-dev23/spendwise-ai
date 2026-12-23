/**
 * Codegen spec for our own speech-recognition Turbo Module. Codegen turns this file
 * into a C++/ObjC++ protocol (iOS) and an abstract Kotlin/Java class (Android), so
 * the JS <-> native contract is type-checked on both sides at build time.
 * Implementations: ios/SpendWiseAI/Speech/*, android/.../speech/*.
 *
 * Session contract: after `start` resolves, native emits any number of partial
 * `onResult` events, then ends the session with EXACTLY ONE of
 * `onResult({ isFinal: true })` or `onError`.
 */
import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type SpeechResultEvent = {
  text: string;
  isFinal: boolean;
};

export type SpeechErrorEvent = {
  /** 'permission' | 'no_speech' | 'no_match' | 'network' | 'busy' | 'unavailable' | 'audio' | 'unknown' */
  code: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Whether a recognizer exists for this locale on this device right now. */
  isAvailable(locale: string): Promise<boolean>;
  /** Microphone + speech permission combined: 'granted' | 'denied' | 'blocked' | 'undetermined'. */
  getPermissionStatus(): Promise<string>;
  /** Shows the system prompt(s) if allowed; resolves with the resulting status. */
  requestPermission(): Promise<string>;
  /**
   * Starts listening. `contextualStrings` bias recognition towards words we expect
   * (merchant names, "rupees", "lakh"); `preferOnDevice` keeps audio on the phone
   * where the OS supports it.
   */
  start(locale: string, contextualStrings: Array<string>, preferOnDevice: boolean): Promise<void>;
  /** Stop capturing audio and deliver the final result. */
  stop(): void;
  /** Abort without a result (no events after this). */
  cancel(): void;

  readonly onResult: CodegenTypes.EventEmitter<SpeechResultEvent>;
  readonly onError: CodegenTypes.EventEmitter<SpeechErrorEvent>;
  /** Input level 0..1, throttled to ~15 Hz, for the mic animation. */
  readonly onVolume: CodegenTypes.EventEmitter<number>;
}

/** `get` (not `getEnforcing`): JS degrades to "voice unavailable" instead of crashing. */
export default TurboModuleRegistry.get<Spec>('SpendwiseSpeech');
