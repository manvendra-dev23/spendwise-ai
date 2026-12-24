import { voiceAnnouncement } from '../announcements';
import type { VoiceDraft } from '../drafts';

const draft = {} as VoiceDraft;

describe('voiceAnnouncement', () => {
  it('stays quiet while listening (the speaker would talk into the mic)', () => {
    expect(voiceAnnouncement({ status: 'listening', transcript: '450 on lunch' })).toBeNull();
    expect(voiceAnnouncement({ status: 'starting' })).toBeNull();
    expect(voiceAnnouncement({ status: 'idle' })).toBeNull();
  });

  it('announces processing, results and problems', () => {
    expect(voiceAnnouncement({ status: 'processing', transcript: 'x' })).toBe(
      'Understanding what you said',
    );
    expect(
      voiceAnnouncement({
        status: 'review',
        transcript: 'x',
        drafts: [draft, draft],
        origin: 'llm',
        notice: null,
        touched: false,
      }),
    ).toBe('Found 2 expenses. Check the details, then save.');
    expect(
      voiceAnnouncement({
        status: 'review',
        transcript: 'x',
        drafts: [draft],
        origin: 'local',
        notice: 'Read on your phone (AI is off). Check the details.',
        touched: false,
      }),
    ).toBe('Found 1 expense. Read on your phone (AI is off). Check the details.');
    expect(
      voiceAnnouncement({
        status: 'error',
        transcript: null,
        problem: { kind: 'speech', code: 'no_match', message: 'Couldn’t make that out.' },
      }),
    ).toBe('Couldn’t make that out.');
  });
});
