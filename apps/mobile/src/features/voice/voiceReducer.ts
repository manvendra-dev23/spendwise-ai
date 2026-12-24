import type { SpeechErrorCode } from './speechService';
import type { DraftOrigin, VoiceDraft } from './drafts';

export type VoiceProblem =
  | { kind: 'speech'; code: SpeechErrorCode; message: string }
  | { kind: 'not_expense'; message: string }
  | { kind: 'parse'; message: string };

/**
 * The voice screen as an explicit state machine: every screen state is one
 * variant, so impossible combinations ("processing" with drafts showing) can't
 * be represented, and transitions are unit-testable without React.
 */
export type VoiceState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'listening'; transcript: string }
  | { status: 'processing'; transcript: string }
  | {
      status: 'review';
      transcript: string;
      drafts: VoiceDraft[];
      origin: DraftOrigin;
      notice: string | null;
      /** The user edited or removed a draft: what gets saved is their call. */
      touched: boolean;
    }
  | { status: 'error'; transcript: string | null; problem: VoiceProblem };

export type VoiceAction =
  | { type: 'START_REQUESTED' }
  /** Re-process a transcript captured before the app was closed. */
  | { type: 'RESUME'; transcript: string }
  | { type: 'LISTENING' }
  | { type: 'PARTIAL'; text: string }
  | { type: 'FINAL'; text: string }
  | { type: 'SPEECH_FAILED'; code: SpeechErrorCode; message: string }
  | { type: 'PARSED'; drafts: VoiceDraft[]; origin: DraftOrigin; notice: string | null }
  | { type: 'NOT_EXPENSE' }
  | { type: 'PARSE_FAILED'; message: string }
  | { type: 'UPDATE_DRAFT'; key: string; patch: Partial<Omit<VoiceDraft, 'key'>> }
  | { type: 'REMOVE_DRAFT'; key: string }
  | { type: 'RESET' };

export const initialVoiceState: VoiceState = { status: 'idle' };

const transcriptOf = (state: VoiceState): string | null =>
  'transcript' in state ? state.transcript : null;

export function voiceReducer(state: VoiceState, action: VoiceAction): VoiceState {
  switch (action.type) {
    case 'START_REQUESTED':
      return state.status === 'listening' || state.status === 'processing'
        ? state
        : { status: 'starting' };
    case 'RESUME':
      return state.status === 'idle'
        ? { status: 'processing', transcript: action.transcript }
        : state;
    case 'LISTENING':
      return state.status === 'starting' ? { status: 'listening', transcript: '' } : state;
    case 'PARTIAL':
      return state.status === 'listening'
        ? { status: 'listening', transcript: action.text }
        : state;
    case 'FINAL':
      return state.status === 'listening' || state.status === 'starting'
        ? { status: 'processing', transcript: action.text.trim() }
        : state;
    case 'SPEECH_FAILED':
      return state.status === 'listening' || state.status === 'starting'
        ? {
            status: 'error',
            transcript: transcriptOf(state) || null,
            problem: { kind: 'speech', code: action.code, message: action.message },
          }
        : state;
    case 'PARSED':
      return state.status === 'processing'
        ? {
            status: 'review',
            transcript: state.transcript,
            drafts: action.drafts,
            origin: action.origin,
            notice: action.notice,
            touched: false,
          }
        : state;
    case 'NOT_EXPENSE':
      return state.status === 'processing'
        ? {
            status: 'error',
            transcript: state.transcript,
            problem: {
              kind: 'not_expense',
              message: "That didn't sound like an expense. Try “450 on lunch at Swiggy”.",
            },
          }
        : state;
    case 'PARSE_FAILED':
      return state.status === 'processing'
        ? {
            status: 'error',
            transcript: state.transcript,
            problem: { kind: 'parse', message: action.message },
          }
        : state;
    case 'UPDATE_DRAFT':
      return state.status === 'review'
        ? {
            ...state,
            touched: true,
            drafts: state.drafts.map(draft =>
              draft.key === action.key ? { ...draft, ...action.patch } : draft,
            ),
          }
        : state;
    case 'REMOVE_DRAFT': {
      if (state.status !== 'review') return state;
      const drafts = state.drafts.filter(draft => draft.key !== action.key);
      return drafts.length > 0 ? { ...state, drafts, touched: true } : initialVoiceState;
    }
    case 'RESET':
      return initialVoiceState;
  }
}
