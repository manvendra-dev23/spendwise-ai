# Performance: measured numbers

Measured 2026-12-25 on a **OnePlus Nord 2 (DN2101), 90 Hz** (11.1 ms per frame), with a **release build** (Hermes bytecode, R8, arm64). Debug builds are several times slower and say nothing about real performance. Re-measure the same way after big changes and add a dated section; don't overwrite these.

## Startup (cold)

Process start → first frame, and process start → Home showing the user's numbers, taken from logcat timestamps (`Start proc`, `Displayed`, and the app's own `[startup]` line, see `src/lib/startupTiming.ts`). App killed before each launch, first launch after install discarded.

| | Median | Range |
|---|---|---|
| First frame (splash) | **~186 ms** | 174–210 |
| Home showing data | **~500–530 ms** | 481–579 |
| JS: database open + migrated | ~130–170 ms after JS start | |

App lock was on during these runs (the fingerprint prompt opens alongside Home); it doesn't block Home from loading underneath.

**Method lesson:** two batches of the same build, measured minutes apart, differed by ~35 ms. Comparing build A in one batch with build B in the next showed changes that weren't there. Compare by **interleaving** builds (A, B, A, B…).

## Database queries

10,000 expenses (about 3 years of heavy use), no `ANALYZE` (the app never runs it, so this is the planner the phone gets). Laptop timings (sql.js); a phone is several times slower, but what matters is whether a query grows with the data. Plans are asserted by `src/db/__tests__/queryPerformance.test.ts`; `PERF=1` prints timings.

| Query (screen) | Before | After `expenses_active_date_idx` |
|---|---|---|
| Recent 5 (Home) | 4.40 ms, scanned + sorted all rows | **0.20 ms**, reads 5 index entries |
| Month list (Transactions) | 1.55 ms + sort | **0.56 ms**, no sort |
| Month summary (Home, Insights, budgets) | 1.11 ms | **0.22 ms** |
| Daily totals (chart) | 1.25 ms | **0.19 ms** |
| 6-month totals (chart) | 1.43 ms | **0.60 ms** |

Cause: with no statistics, SQLite used the index on `deleted_at` for every query (`deleted_at IS NULL` matches ~95% of rows: an index lookup per row, worse than a plain scan). Fix: a partial index `(local_date, occurred_at, id) WHERE deleted_at IS NULL` (migration `0003_query_indexes`).

## Smoothness (frames)

`dumpsys gfxinfo`, frames over 11.1 ms count as janky.

| Scenario | Janky | p50 | p90 | p99 |
|---|---|---|---|---|
| Scroll Home (plain ScrollView) | **0%** | 7 ms | 9 ms | 12–14 ms |
| Scroll Transactions (FlashList, swipeable rows), steady | **0%** | 8 ms | 10–11 ms | 14 ms |
| Scroll Transactions, first scroll after opening the tab | 6.6% | 9 ms | 21 ms | 28 ms |
| Switching tabs | 4–6% | 10 ms | 22 ms | 105–133 ms |
| Insights: empty month → month with charts | ~50% of ~20 frames | 18–29 ms | 53–61 ms | 61–73 ms |

**Known hitches (not fixed yet):**
- **Charts appearing:** going from an empty month (empty state) to a month with data creates three Skia canvases at once: one 50–70 ms hitch per switch. Switching between months that both have data keeps the charts mounted and animates them.
- **Tab switches:** an occasional single 70–130 ms frame, not reproducible switch by switch (the same switch took 13 ms in the next round). Suspects: screens re-attaching (react-native-screens detaches inactive tabs, so Skia surfaces are recreated) and the phone's CPU slowing down between taps.
- Next step: a Perfetto trace of a tab switch, then try `detachInactiveScreens={false}` on the tab navigator and keeping the charts mounted for empty months. Measure each with interleaved runs.

## App size

| | Before | After |
|---|---|---|
| Minified JS | 12.74 MB, 4,661 modules | **9.52 MB, 2,492 modules** |
| Hermes bytecode in the APK | 6.60 MB | **5.06 MB** |
| Release APK (arm64 only) | 46.7 MB | **45.2 MB** |

Cause: `import { Mic } from 'lucide-react-native'` bundled all ~2,200 icons (3.3 MB, a quarter of the JS): Metro has no tree shaking. Icons now come from `src/ui/icons.ts` (one file per icon); ESLint blocks root imports. No startup change (interleaved A/B: 532 vs 526 ms): with `inlineRequires` the unused icons were never executed, only shipped.

Where the rest goes: native libraries are 36 MB of the APK, the largest being **Skia (13.6 MB)**, used only for the charts and the progress ring; then React Native (6.5 MB), Hermes (2.5 MB), Reanimated (2.1 MB). Play delivers per-ABI and compresses, so downloads are smaller. Replacing Victory/Skia charts with SVG charts (react-native-svg is already in, for the icons) would save about 14 MB: a design trade-off to weigh later, not a fix.
