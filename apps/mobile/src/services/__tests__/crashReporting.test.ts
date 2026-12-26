import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';

type CrashReporting = typeof import('../crashReporting');
type SentryMock = typeof import('../../../__mocks__/@sentry/react-native');

const g = globalThis as unknown as { __DEV__: boolean };
const devBefore = g.__DEV__;

/**
 * A fresh copy of the module (its "running" flag is module state) together with
 * the SDK mock that copy sees: isolateModules gives each copy its own registry.
 */
let Sentry: SentryMock;
function load(): CrashReporting {
  let mod: CrashReporting | undefined;
  jest.isolateModules(() => {
    mod = require('../crashReporting');
    Sentry = require('@sentry/react-native');
  });
  return mod!;
}

beforeEach(() => {
  g.__DEV__ = false; // the release path
});

afterAll(() => {
  g.__DEV__ = devBefore;
});

describe('setCrashReporting', () => {
  it('starts Sentry once, privacy options on', () => {
    const { setCrashReporting } = load();
    setCrashReporting(true);
    setCrashReporting(true);

    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(Sentry.init.mock.calls[0][0]).toMatchObject({
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
    });
    const options = Sentry.init.mock.calls[0][0]!;
    expect(options).not.toHaveProperty('tracesSampleRate');
    expect(options).not.toHaveProperty('replaysSessionSampleRate');
  });

  it('never starts when the user turned it off', () => {
    load().setCrashReporting(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('stops the SDK when switched off, and starts it again when switched on', () => {
    const { setCrashReporting } = load();
    setCrashReporting(true);
    setCrashReporting(false);
    expect(Sentry.close).toHaveBeenCalledTimes(1);
    setCrashReporting(true);
    expect(Sentry.init).toHaveBeenCalledTimes(2);
  });

  it('does nothing in debug builds', () => {
    g.__DEV__ = true;
    load().setCrashReporting(true);
    expect(Sentry.init).not.toHaveBeenCalled();
  });
});

describe('reportError', () => {
  it('sends handled errors with the component stack while running', () => {
    const { setCrashReporting, reportError } = load();
    setCrashReporting(true);
    const error = new Error('boom');
    reportError(error, '\n    in HomeScreen');
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      contexts: { react: { componentStack: '\n    in HomeScreen' } },
    });
  });

  it('sends nothing when reporting is off', () => {
    const { setCrashReporting, reportError } = load();
    setCrashReporting(true);
    setCrashReporting(false);
    reportError(new Error('boom'));
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});

describe('filterBreadcrumb', () => {
  const { filterBreadcrumb } = load();

  it('drops console breadcrumbs (a log could contain a transcript)', () => {
    const crumb: Breadcrumb = { category: 'console', message: 'spent 450 at Swiggy' };
    expect(filterBreadcrumb(crumb)).toBeNull();
  });

  it('keeps request breadcrumbs without query strings or fragments', () => {
    const crumb: Breadcrumb = {
      category: 'fetch',
      data: { method: 'POST', url: 'https://api.example.com/v1/parse?debug=1#x', status_code: 200 },
    };
    expect(filterBreadcrumb(crumb)?.data).toEqual({
      method: 'POST',
      url: 'https://api.example.com/v1/parse',
      status_code: 200,
    });
  });

  it('keeps other breadcrumbs as they are', () => {
    const crumb: Breadcrumb = { category: 'navigation', data: { from: 'Home', to: 'Insights' } };
    expect(filterBreadcrumb(crumb)).toBe(crumb);
  });
});

describe('scrubEvent', () => {
  it('removes user and request data', () => {
    const { setCrashReporting, scrubEvent } = load();
    setCrashReporting(true);
    const event = {
      type: undefined,
      user: { id: 'device-1', ip_address: '1.2.3.4' },
      request: { url: 'https://api.example.com/v1/parse', data: 'spent 450' },
      message: 'boom',
    } as ErrorEvent;
    expect(scrubEvent(event)).toEqual({ type: undefined, message: 'boom' });
  });

  it('drops events once reporting is off (e.g. queued just before the switch)', () => {
    const { setCrashReporting, scrubEvent } = load();
    setCrashReporting(true);
    setCrashReporting(false);
    expect(scrubEvent({ type: undefined, message: 'boom' } as ErrorEvent)).toBeNull();
  });
});
