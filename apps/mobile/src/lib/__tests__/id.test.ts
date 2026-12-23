import { uuidv7 } from '../id';

describe('uuidv7', () => {
  it('has the UUID v7 shape (version 7, RFC variant)', () => {
    expect(uuidv7()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('encodes the timestamp in the first 48 bits', () => {
    const ms = Date.UTC(2026, 11, 24, 12, 0, 0);
    const id = uuidv7(ms);
    const encoded = parseInt(id.replace(/-/g, '').slice(0, 12), 16);
    expect(encoded).toBe(ms);
  });

  it('sorts by creation time', () => {
    const earlier = uuidv7(1_000);
    const later = uuidv7(2_000);
    expect([later, earlier].sort()).toEqual([earlier, later]);
  });

  it('is unique', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv7(5_000)));
    expect(ids.size).toBe(1000);
  });
});
