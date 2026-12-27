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

/** GitHub Pages site (privacy policy + support), deployed from site/ by .github/workflows/pages.yml. */
const SITE_URL = 'https://manvendra-dev23.github.io/spendwise-ai/';

/**
 * Sentry DSN: public by design (it only allows sending events to this project).
 * Used by release builds only; see src/services/crashReporting.ts.
 */
const SENTRY_DSN =
  'https://b119c0461b5a8dbd39f560d2c3042976@o4512669219356672.ingest.us.sentry.io/4512669222436864';

export const config = {
  apiBaseUrl: __DEV__ ? DEV_API_URL : PROD_API_URL,
  /** Set by `pnpm bump` with versionName/versionCode and MARKETING_VERSION/CURRENT_PROJECT_VERSION; don't edit by hand. */
  appVersion: '1.0',
  appBuild: 1,
  speechLocale: 'en-IN',
  sentryDsn: SENTRY_DSN as string,
  /** Public pages on GitHub Pages (source: site/ in the repo). */
  privacyPolicyUrl: `${SITE_URL}privacy.html`,
  supportUrl: SITE_URL,
} as const;
