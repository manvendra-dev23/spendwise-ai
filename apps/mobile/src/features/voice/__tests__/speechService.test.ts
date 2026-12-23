import type {
  Spec,
  SpeechErrorEvent,
  SpeechResultEvent,
} from '../../../specs/NativeSpendwiseSpeech';
import { createSpeechService, SpeechError, type SpeechListeners } from '../speechService';

/** A fake Turbo Module with working event emitters. */
function fakeNative(overrides: Partial<Spec> = {}) {
  const handlers = {
    result: new Set<(e: SpeechResultEvent) => void>(),
    error: new Set<(e: SpeechErrorEvent) => void>(),
    volume: new Set<(v: number) => void>(),
  };
  const subscribe =
    <T>(set: Set<(value: T) => void>) =>
    (handler: (value: T) => void) => {
      set.add(handler);
      return { remove: () => set.delete(handler) };
    };
  const native = {
    isAvailable: jest.fn(async () => true),
    getPermissionStatus: jest.fn(async () => 'granted'),
    requestPermission: jest.fn(async () => 'granted'),
    start: jest.fn(async () => {}),
    stop: jest.fn(),
    cancel: jest.fn(),
    onResult: subscribe(handlers.result),
    onError: subscribe(handlers.error),
    onVolume: subscribe(handlers.volume),
    getConstants: () => ({}),
    ...overrides,
  } as unknown as Spec;
  const emit = {
    result: (e: SpeechResultEvent) => handlers.result.forEach(h => h(e)),
    error: (e: SpeechErrorEvent) => handlers.error.forEach(h => h(e)),
    volume: (v: number) => handlers.volume.forEach(h => h(v)),
  };
  return { native, emit, handlers };
}

function listeners(): jest.Mocked<SpeechListeners> {
  return { onPartial: jest.fn(), onFinal: jest.fn(), onError: jest.fn(), onVolume: jest.fn() };
}

describe('speech service', () => {
  it('streams partials, then delivers one final result and unsubscribes', async () => {
    const { native, emit, handlers } = fakeNative();
    const l = listeners();
    await createSpeechService(native).start({ locale: 'en-IN', hints: ['Swiggy'] }, l);
    expect(native.start).toHaveBeenCalledWith('en-IN', ['Swiggy'], true);

    emit.volume(0.5);
    emit.result({ text: 'spent 450', isFinal: false });
    emit.result({ text: 'spent 450 on lunch', isFinal: true });
    emit.result({ text: 'late event', isFinal: true });

    expect(l.onVolume).toHaveBeenCalledWith(0.5);
    expect(l.onPartial).toHaveBeenCalledWith('spent 450');
    expect(l.onFinal).toHaveBeenCalledTimes(1);
    expect(l.onFinal).toHaveBeenCalledWith('spent 450 on lunch');
    expect(handlers.result.size + handlers.error.size + handlers.volume.size).toBe(0);
  });

  it('maps native error codes to typed errors', async () => {
    const { native, emit } = fakeNative();
    const l = listeners();
    await createSpeechService(native).start({ locale: 'en-IN', hints: [] }, l);
    emit.error({ code: 'no_speech', message: "Didn't catch that." });
    const error = l.onError.mock.calls[0]![0];
    expect(error).toBeInstanceOf(SpeechError);
    expect(error.code).toBe('no_speech');
  });

  it('turns a rejected start into a SpeechError and cleans up', async () => {
    const { native, handlers } = fakeNative({
      start: jest.fn(async () => {
        throw Object.assign(new Error('nope'), { code: 'permission' });
      }),
    });
    const promise = createSpeechService(native).start({ locale: 'en-IN', hints: [] }, listeners());
    await expect(promise).rejects.toMatchObject({ code: 'permission' });
    expect(handlers.result.size).toBe(0);
  });

  it('cancel() silences the session', async () => {
    const { native, emit } = fakeNative();
    const l = listeners();
    const session = await createSpeechService(native).start({ locale: 'en-IN', hints: [] }, l);
    session.cancel();
    emit.result({ text: 'x', isFinal: true });
    expect(native.cancel).toHaveBeenCalled();
    expect(l.onFinal).not.toHaveBeenCalled();
    session.stop();
    expect(native.stop).not.toHaveBeenCalled();
  });

  it('normalises unknown permission strings and reports unsupported builds', async () => {
    const { native } = fakeNative({ getPermissionStatus: jest.fn(async () => 'weird') });
    expect(await createSpeechService(native).getPermission()).toBe('denied');

    const unsupported = createSpeechService(null);
    expect(unsupported.isSupported).toBe(false);
    await expect(
      unsupported.start({ locale: 'en-IN', hints: [] }, listeners()),
    ).rejects.toMatchObject({
      code: 'unavailable',
    });
  });
});
