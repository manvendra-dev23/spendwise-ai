// Jest stand-in for the Sentry SDK (a native module). Picked up automatically
// for every test; tests can inspect the calls.
export const init = jest.fn();
export const close = jest.fn(() => Promise.resolve(true));
export const captureException = jest.fn();
