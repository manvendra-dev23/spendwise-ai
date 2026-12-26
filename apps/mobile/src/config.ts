/**
 * App configuration. Nothing here is secret: anything shipped in the app binary
 * can be extracted, which is why provider API keys live only in the Worker.
 *
 * Dev: `pnpm api:dev` runs the Worker on :8787. A physical Android phone reaches it
 * through `pnpm api:reverse` (adb reverse tcp:8787 tcp:8787), so "localhost" works
 * on every target (simulator, emulator, USB phone) with one URL.
 */
const DEV_API_URL = 'http://localhost:8787';

/** Set to the URL `wrangler deploy` prints (or your custom domain). */
const PROD_API_URL = 'https://spendwise-api.workers.dev';

/**
 * Sentry DSN: public by design (it only allows sending events to this project).
 * Used by release builds only; see src/services/crashReporting.ts.
 */
const SENTRY_DSN =
  'https://b119c0461b5a8dbd39f560d2c3042976@o4512669219356672.ingest.us.sentry.io/4512669222436864';

export const config = {
  apiBaseUrl: __DEV__ ? DEV_API_URL : PROD_API_URL,
  appVersion: '0.0.1',
  speechLocale: 'en-IN',
  sentryDsn: SENTRY_DSN as string,
} as const;
