import type { VoiceDraft } from '../drafts';
import {
  initialVoiceState,
  voiceReducer,
  type VoiceAction,
  type VoiceState,
} from '../voiceReducer';

const draft = (key: string): VoiceDraft => ({
  key,
  type: 'expense',
  amountMinor: 45000,
  currency: 'INR',
  categoryId: 'food',
  merchant: null,
  note: null,
  dateKey: '2026-12-23',
  paymentMethod: null,
  confidence: 0.9,
});

const run = (actions: VoiceAction[], from: VoiceState = initialVoiceState) =>
  actions.reduce(voiceReducer, from);

describe('voice reducer', () => {
  it('walks the happy path: start -> listen -> process -> review', () => {
    const state = run([
      { type: 'START_REQUESTED' },
      { type: 'LISTENING' },
      { type: 'PARTIAL', text: 'spent 450' },
      { type: 'FINAL', text: ' spent 450 on lunch ' },
      { type: 'PARSED', drafts: [draft('a')], origin: 'llm', notice: null },
    ]);
    expect(state).toEqual({
      status: 'review',
      transcript: 'spent 450 on lunch',
      drafts: [draft('a')],
      origin: 'llm',
      notice: null,
      touched: false,
    });
  });

  it('resumes a transcript captured before the app closed', () => {
    expect(run([{ type: 'RESUME', transcript: 'spent 450' }])).toEqual({
      status: 'processing',
      transcript: 'spent 450',
    });
  });

  it('keeps what was heard when speech fails mid-way', () => {
    const state = run([
      { type: 'START_REQUESTED' },
      { type: 'LISTENING' },
      { type: 'PARTIAL', text: 'spent' },
      { type: 'SPEECH_FAILED', code: 'network', message: 'offline' },
    ]);
    expect(state).toMatchObject({
      status: 'error',
      transcript: 'spent',
      problem: { kind: 'speech', code: 'network' },
    });
  });

  it('ignores late events from a finished stage', () => {
    const review = run([
      { type: 'START_REQUESTED' },
      { type: 'LISTENING' },
      { type: 'FINAL', text: 'x' },
      { type: 'PARSED', drafts: [draft('a')], origin: 'llm', notice: null },
    ]);
    expect(voiceReducer(review, { type: 'PARTIAL', text: 'late' })).toBe(review);
    expect(voiceReducer(review, { type: 'SPEECH_FAILED', code: 'unknown', message: '' })).toBe(
      review,
    );
    expect(voiceReducer(review, { type: 'START_REQUESTED' })).toEqual({ status: 'starting' });
  });

  it('edits and removes drafts; removing the last one resets', () => {
    let state = run([
      { type: 'START_REQUESTED' },
      { type: 'LISTENING' },
      { type: 'FINAL', text: 'x' },
      { type: 'PARSED', drafts: [draft('a'), draft('b')], origin: 'local', notice: 'offline' },
      { type: 'UPDATE_DRAFT', key: 'b', patch: { categoryId: 'transport' } },
    ]);
    expect(state.status === 'review' && state.drafts[1]?.categoryId).toBe('transport');
    expect(state.status === 'review' && state.touched).toBe(true);
    state = run([{ type: 'REMOVE_DRAFT', key: 'a' }], state);
    expect(state.status === 'review' && state.drafts.map(d => d.key)).toEqual(['b']);
    expect(run([{ type: 'REMOVE_DRAFT', key: 'b' }], state)).toEqual(initialVoiceState);
  });

  it('reports "not an expense" with the transcript', () => {
    const state = run([
      { type: 'START_REQUESTED' },
      { type: 'LISTENING' },
      { type: 'FINAL', text: 'hello' },
      { type: 'NOT_EXPENSE' },
    ]);
    expect(state).toMatchObject({
      status: 'error',
      transcript: 'hello',
      problem: { kind: 'not_expense' },
    });
  });
});
