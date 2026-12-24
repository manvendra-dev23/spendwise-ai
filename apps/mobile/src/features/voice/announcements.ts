import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { VoiceState } from './voiceReducer';

/**
 * What a screen reader should say when the voice screen changes state.
 * Nothing while listening: the phone's speaker would talk into the microphone
 * (that's also why the live transcript isn't a live region).
 */
export function voiceAnnouncement(state: VoiceState): string | null {
  switch (state.status) {
    case 'processing':
      return 'Understanding what you said';
    case 'review': {
      const count = state.drafts.length;
      const found = count === 1 ? 'Found 1 expense' : `Found ${count} expenses`;
      // The notice (e.g. "Read on your phone…") already tells them what to check.
      return `${found}. ${state.notice ?? 'Check the details, then save.'}`;
    }
    case 'error':
      return state.problem.message;
    default:
      return null;
  }
}

/** Speaks each new announcement (once per state change, not on every re-render). */
export function useVoiceAnnouncements(state: VoiceState) {
  const message = voiceAnnouncement(state);
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
