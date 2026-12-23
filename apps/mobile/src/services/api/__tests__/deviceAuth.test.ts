import { createDeviceAuth, type DeviceStore, type StoredDevice } from '../deviceAuth';

function memoryStore(initial: StoredDevice | null = null) {
  let value = initial;
  const store: DeviceStore = {
    load: async () => value,
    save: async device => {
      value = device;
    },
  };
  return { store, get: () => value };
}

const NOW = new Date('2026-12-23T10:00:00Z');

describe('device auth', () => {
  it('registers once with a new install id and caches the token', async () => {
    const { store, get } = memoryStore();
    const register = jest.fn(async () => ({ token: 't1', expiresAt: '2027-01-22T10:00:00.000Z' }));
    const auth = createDeviceAuth({ store, register, newId: () => 'install-1', now: () => NOW });

    // Concurrent callers share one registration.
    const tokens = await Promise.all([auth.getToken(), auth.getToken()]);
    expect(tokens).toEqual(['t1', 't1']);
    expect(await auth.getToken()).toBe('t1');
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith('install-1');
    expect(get()).toEqual({
      installId: 'install-1',
      token: 't1',
      expiresAt: '2027-01-22T10:00:00.000Z',
    });
  });

  it('keeps the install id but re-registers when the token is about to expire', async () => {
    const { store } = memoryStore({
      installId: 'kept',
      token: 'old',
      expiresAt: '2026-12-24T01:00:00.000Z',
    });
    const register = jest.fn(async () => ({
      token: 'fresh',
      expiresAt: '2027-01-22T10:00:00.000Z',
    }));
    const auth = createDeviceAuth({ store, register, newId: () => 'unused', now: () => NOW });
    expect(await auth.getToken()).toBe('fresh');
    expect(register).toHaveBeenCalledWith('kept');
  });

  it('re-registers after invalidate()', async () => {
    const { store } = memoryStore({
      installId: 'i',
      token: 'bad',
      expiresAt: '2027-06-01T00:00:00.000Z',
    });
    const register = jest.fn(async () => ({
      token: 'good',
      expiresAt: '2027-06-01T00:00:00.000Z',
    }));
    const auth = createDeviceAuth({ store, register, newId: () => 'x', now: () => NOW });
    expect(await auth.getToken()).toBe('bad');
    await auth.invalidate();
    expect(await auth.getToken()).toBe('good');
  });

  it('lets a failed registration be retried', async () => {
    const { store } = memoryStore();
    const register = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ token: 't', expiresAt: '2027-06-01T00:00:00.000Z' });
    const auth = createDeviceAuth({ store, register, newId: () => 'i', now: () => NOW });
    await expect(auth.getToken()).rejects.toThrow('offline');
    await expect(auth.getToken()).resolves.toBe('t');
  });
});
