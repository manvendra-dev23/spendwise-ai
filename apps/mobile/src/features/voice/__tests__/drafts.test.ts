import { draftsFromParse, draftToInput, parseStatusFor } from '../drafts';

describe('voice drafts', () => {
  const response = {
    isExpense: true,
    expenses: [
      {
        type: 'expense' as const,
        amount: 450.5,
        currency: 'INR',
        category: 'food' as const,
        merchant: 'Swiggy',
        note: 'lunch',
        date: '2026-12-22',
        paymentMethod: 'upi' as const,
        confidence: 0.9,
      },
    ],
  };

  it('converts major units to integer minor units', () => {
    let n = 0;
    const [draft] = draftsFromParse(response, () => `k${++n}`);
    expect(draft).toMatchObject({
      key: 'k1',
      amountMinor: 45050,
      categoryId: 'food',
      dateKey: '2026-12-22',
    });
  });

  it('builds a voice ExpenseInput on the parsed day at the current time of day', () => {
    const [draft] = draftsFromParse(response, () => 'k');
    const now = new Date(2026, 11, 23, 19, 45, 0);
    const input = draftToInput(draft!, { transcript: 'raw words', parseStatus: 'llm', now });
    expect(input).toMatchObject({
      amountMinor: 45050,
      source: 'voice',
      rawTranscript: 'raw words',
      parseStatus: 'llm',
      paymentMethod: 'upi',
    });
    expect(input.occurredAt.getDate()).toBe(22);
    expect(input.occurredAt.getHours()).toBe(19);
  });

  it('marks on-device parses for AI re-reading only when saved untouched', () => {
    expect(parseStatusFor('llm', true)).toBe('llm');
    expect(parseStatusFor('local', false)).toBe('local');
    expect(parseStatusFor('local', true)).toBe('manual');
  });

  it('never waits for AI when the user turned it off', () => {
    expect(parseStatusFor('local', false, false)).toBe('manual');
  });
});
