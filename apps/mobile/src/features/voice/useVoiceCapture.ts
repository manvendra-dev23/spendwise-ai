import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import type { ParseRequest, ParseResponse } from '@spendwise/shared';
import { config } from '../../config';
import { deviceTimeZone, toIsoWithOffset, toLocalDateKey } from '../../lib/dates';
import { uuidv7 } from '../../lib/id';
import { api, ApiClientError } from '../../services/api';
import { useSettingsStore } from '../settings/store';
import { draftsFromParse } from './drafts';
import { haptics } from './haptics';
import { parseLocally } from './localParser';
import { pendingCapture } from './pendingCapture';
import { SPEECH_HINTS } from './speechHints';
import {
  speechService,
  SpeechError,
  type SpeechPermission,
  type SpeechService,
  type SpeechSession,
} from './speechService';
import { initialVoiceState, voiceReducer } from './voiceReducer';

/** Stop listening after this much quiet once some words were heard. */
const SILENCE_STOP_MS = 2500;

export type VoicePermission = SpeechPermission | 'unsupported' | 'checking';

interface Deps {
  service?: SpeechService;
  parse?: (input: ParseRequest) => Promise<ParseResponse>;
  /** A transcript captured before the app closed: skip listening, parse it. */
  resumeTranscript?: string;
}

/** Thrown (and caught) to skip the AI when the user hasn't allowed it. */
class AiDisabledError extends Error {}

/**
 * Orchestrates one voice capture: permission -> native speech session -> AI parse
 * (with an on-device fallback) -> reviewable drafts. UI state lives in the
 * reducer; this hook only performs the side effects.
 */
export function useVoiceCapture({
  service = speechService,
  parse = api.parseExpense,
  resumeTranscript,
}: Deps = {}) {
  const [state, dispatch] = useReducer(voiceReducer, initialVoiceState);
  const [permission, setPermission] = useState<VoicePermission>('checking');
  const currency = useSettingsStore(s => s.currency);
  const aiEnabled = useSettingsStore(s => s.aiConsent);
  /** 0..1 microphone level, animated on the UI thread by Reanimated. */
  const volume = useSharedValue(0);
  const session = useRef<SpeechSession | null>(null);
  const stopRequested = useRef(false);
  const mounted = useRef(true);
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSilenceTimer = () => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    silenceTimer.current = null;
  };

  const refreshPermission = useCallback(async () => {
    if (!service.isSupported || !(await service.isAvailable(config.speechLocale))) {
      setPermission('unsupported');
      return;
    }
    setPermission(await service.getPermission());
  }, [service]);

  useEffect(() => {
    mounted.current = true;
    refreshPermission().catch(() => setPermission('unsupported'));
    // Coming back from Settings may have changed the permission.
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') refreshPermission().catch(() => {});
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      // Leaving the screen is a decision; only an app kill keeps the capture.
      pendingCapture.clear();
      clearSilenceTimer();
      session.current?.cancel();
      session.current = null;
    };
  }, [refreshPermission]);

  const parseTranscript = useCallback(
    async (transcript: string) => {
      const now = new Date();
      try {
        // AI off: don't touch the network at all; read it on the phone.
        if (!aiEnabled) throw new AiDisabledError();
        const response = await parse({
          transcript,
          now: toIsoWithOffset(now),
          tz: deviceTimeZone(),
          currency,
          locale: config.speechLocale,
        });
        if (!mounted.current) return;
        if (!response.isExpense) {
          haptics.problem();
          dispatch({ type: 'NOT_EXPENSE' });
          return;
        }
        dispatch({
          type: 'PARSED',
          drafts: draftsFromParse(response, uuidv7),
          origin: 'llm',
          notice: null,
        });
      } catch (error) {
        if (!mounted.current) return;
        // Offline or AI trouble: rough on-device parse, clearly flagged for review.
        const local = parseLocally(transcript, { today: toLocalDateKey(now), currency });
        if (local.isExpense) {
          const offline = error instanceof ApiClientError && error.isOffline;
          dispatch({
            type: 'PARSED',
            drafts: draftsFromParse(local, uuidv7),
            origin: 'local',
            notice:
              error instanceof AiDisabledError
                ? 'Read on your phone (AI is off). Check the details.'
                : offline
                ? 'You’re offline, so this was read on your phone. Check the details.'
                : 'The AI couldn’t help this time, so this was read on your phone. Check the details.',
          });
          return;
        }
        haptics.problem();
        // Server wording ("not configured", "busy") means nothing to the user here;
        // what helps is knowing an amount is needed.
        const offline = error instanceof ApiClientError && error.isOffline;
        dispatch({
          type: 'PARSE_FAILED',
          message: offline
            ? 'You’re offline and no amount was heard. Say it again with the amount, or type it.'
            : 'Couldn’t understand that. Say it again with the amount, or type it.',
        });
      }
    },
    [parse, currency, aiEnabled],
  );

  // Resume once, on mount.
  const resumed = useRef(false);
  useEffect(() => {
    if (!resumeTranscript || resumed.current) return;
    resumed.current = true;
    pendingCapture.set(resumeTranscript);
    dispatch({ type: 'RESUME', transcript: resumeTranscript });
    parseTranscript(resumeTranscript).catch(() => {});
  }, [resumeTranscript, parseTranscript]);

  const start = useCallback(async () => {
    if (session.current) return;
    let status = permission;
    if (status === 'undetermined' || status === 'denied') {
      status = await service.requestPermission();
      setPermission(status);
    }
    if (status !== 'granted') return;

    stopRequested.current = false;
    dispatch({ type: 'START_REQUESTED' });
    haptics.listen();
    try {
      const started = await service.start(
        { locale: config.speechLocale, hints: SPEECH_HINTS },
        {
          onPartial: text => {
            dispatch({ type: 'PARTIAL', text });
            // Tap mode has no "release": stop after a pause once something was said.
            clearSilenceTimer();
            if (text.trim()) {
              silenceTimer.current = setTimeout(() => session.current?.stop(), SILENCE_STOP_MS);
            }
          },
          onFinal: text => {
            clearSilenceTimer();
            session.current = null;
            volume.value = withTiming(0);
            if (!text.trim()) {
              haptics.problem();
              dispatch({ type: 'SPEECH_FAILED', code: 'no_speech', message: 'Didn’t catch that.' });
              return;
            }
            haptics.heard();
            pendingCapture.set(text.trim());
            dispatch({ type: 'FINAL', text });
            parseTranscript(text.trim()).catch(() => {});
          },
          onError: error => {
            clearSilenceTimer();
            session.current = null;
            volume.value = withTiming(0);
            haptics.problem();
            dispatch({ type: 'SPEECH_FAILED', code: error.code, message: error.message });
          },
          onVolume: level => {
            volume.value = withTiming(level, { duration: 90 });
          },
        },
      );
      if (!mounted.current) {
        started.cancel();
        return;
      }
      session.current = started;
      dispatch({ type: 'LISTENING' });
      // The finger was lifted before the recognizer was ready.
      if (stopRequested.current) started.stop();
    } catch (error) {
      const speechError =
        error instanceof SpeechError
          ? error
          : new SpeechError('unknown', 'Could not start listening.');
      haptics.problem();
      dispatch({ type: 'SPEECH_FAILED', code: speechError.code, message: speechError.message });
      if (speechError.code === 'permission') refreshPermission().catch(() => {});
    }
  }, [permission, service, volume, parseTranscript, refreshPermission]);

  const stop = useCallback(() => {
    if (session.current) session.current.stop();
    else stopRequested.current = true;
  }, []);

  const reset = useCallback(() => {
    pendingCapture.clear();
    clearSilenceTimer();
    session.current?.cancel();
    session.current = null;
    volume.value = 0;
    dispatch({ type: 'RESET' });
  }, [volume]);

  const requestPermission = useCallback(async () => {
    setPermission(await service.requestPermission());
  }, [service]);

  return {
    state,
    dispatch,
    permission,
    volume,
    start,
    stop,
    reset,
    requestPermission,
    openSettings: () => Linking.openSettings(),
  };
}
