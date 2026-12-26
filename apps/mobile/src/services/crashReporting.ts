import * as Sentry from '@sentry/react-native';
import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';
import { config } from '../config';

/**
 * Crash reporting (Sentry), release builds only, errors only.
 *
 * Privacy rules (the privacy policy and store forms promise these):
 * - Off switch in Settings. Off = the SDK isn't running at all (native crash
 *   handlers included), not just "events dropped".
 * - No personal data: no user, no IP inference, no screenshots or view
 *   hierarchy, no performance tracing or session replay.
 * - Console breadcrumbs are dropped, so a stray log can never carry a
 *   transcript or an amount. No touch breadcrumbs either: `Sentry.wrap(App)` is
 *   not used, because a row's tap label contains the merchant and amount.
 */

let running = false;

/** Breadcrumbs that may leave the phone (exported for tests). */
export function filterBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === 'console') {
    return null;
  }
  const url = breadcrumb.data?.url;
  if ((breadcrumb.category === 'fetch' || breadcrumb.category === 'xhr') && typeof url === 'string') {
    return { ...breadcrumb, data: { ...breadcrumb.data, url: url.split(/[?#]/)[0] } };
  }
  return breadcrumb;
}

/** Last pass over every event before it is sent (exported for tests). */
export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  if (!running) {
    return null;
  }
  delete event.user;
  delete event.request;
  return event;
}

/** Starts or stops reporting to match the user's setting. Safe to call repeatedly. */
export function setCrashReporting(enabled: boolean): void {
  if (__DEV__ || !config.sentryDsn) {
    return;
  }
  if (enabled && !running) {
    running = true;
    Sentry.init({
      dsn: config.sentryDsn,
      environment: 'production',
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      // Release health (crash-free sessions): anonymous session counts only.
      enableAutoSessionTracking: true,
      maxBreadcrumbs: 50,
      beforeBreadcrumb: filterBreadcrumb,
      beforeSend: scrubEvent,
    });
  } else if (!enabled && running) {
    running = false;
    Sentry.close().catch(() => {});
  }
}

/**
 * Reports an error that the app handled (e.g. caught by an error boundary), so
 * it still shows up in Sentry. Pass only technical context, never user data.
 */
export function reportError(error: unknown, componentStack?: string | null): void {
  if (!running) {
    return;
  }
  Sentry.captureException(error, {
    contexts: componentStack ? { react: { componentStack } } : undefined,
  });
}
