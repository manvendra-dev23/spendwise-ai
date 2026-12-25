/**
 * Startup timeline, logged once per launch (also in release builds, as one
 * `[startup]` line in logcat / the device console). React Native's own marks
 * (`performance.rnStartupTiming`) plus ours, all in ms since React Native began
 * starting. Phase 6 sends the same numbers to Sentry.
 */
type AppMark = 'dbReady' | 'homeData';

/** RN's Web Performance API (exists at runtime; not in this project's RN typings). */
interface RNPerformance {
  now(): number;
  rnStartupTiming?: {
    startTime?: number | null;
    initializeRuntimeStart?: number | null;
    executeJavaScriptBundleEntryPointStart?: number | null;
  };
}
const perf = (globalThis as unknown as { performance: RNPerformance }).performance;

const marks: Partial<Record<AppMark, number>> = {};
let reported = false;

export function markStartup(name: AppMark): void {
  if (marks[name] !== undefined) return;
  marks[name] = perf.now();
  if (name === 'homeData') report();
}

function report() {
  if (reported) return;
  reported = true;
  const rn = perf.rnStartupTiming ?? {};
  const zero = rn.startTime ?? 0;
  const since = (t: number | null | undefined) => (t == null ? '?' : `${Math.round(t - zero)}`);
  console.log(
    `[startup] ms since RN start: runtime ${since(rn.initializeRuntimeStart)}, ` +
      `bundle ${since(rn.executeJavaScriptBundleEntryPointStart)}, ` +
      `db ready ${since(marks.dbReady)}, home data ${since(marks.homeData)}`,
  );
}
