# CLAUDE.md — SpendWise AI

Voice-first expense tracker. The full plan is in `docs/` (start with docs/01-ARCHITECTURE.md and docs/02-ROADMAP.md).

## Stack
React Native **CLI** (no Expo; latest stable RN, New Architecture, Hermes) · TypeScript strict · React Navigation 7 · NativeWind · Reanimated · op-sqlite + Drizzle (reads via TanStack Query; writes invalidate keys) · MMKV · react-native-keychain · react-native-haptic-feedback · Zustand · Zod · Victory Native XL (`react-native-skia` 2.x, the unscoped package) · FlashList · react-native-notify-kit (maintained Notifee fork, same API) · Fastlane. Native modules are Turbo Modules (TS spec + Codegen), never old bridge `RCTBridgeModule`. Backend: Cloudflare Worker + Hono in `apps/api`. Shared Zod schemas in `packages/shared`. pnpm workspaces.

## Layout & commands
- App ID: `com.spendwiseai.app` (both platforms). RN 0.89, React Navigation 7 classic API with typed param lists in `src/navigation/types.ts`.
- pnpm `nodeLinker: hoisted`: all deps live in the ROOT `node_modules`; Android Gradle paths point there (`android/settings.gradle`, `android/app/build.gradle`, incl. `hermesCommand`). Release builds run R8: after adding a native library, smoke-test `./gradlew assembleRelease` on a device. Release signing reads the `SPENDWISE_UPLOAD_*` upload-key properties from `~/.gradle/gradle.properties` (never the repo); `bundleRelease` fails without them, `assembleRelease` falls back to the debug key.
- From the repo root: `pnpm start | ios | android | pods | lint | typecheck | test`.
- Styling: NativeWind classNames with colour tokens (`bg-background`, `text-muted`, `bg-primary`…) from `src/ui/theme/palette.ts`; use `useTheme().palette` where a JS colour is needed (icons, navigation). Light theme by default (Settings → Appearance). Category icons/colours come from `src/features/expenses/categoryVisuals.ts` (`<CategoryIcon>`, `useCategoryColor()`), not the DB colour. No emoji in UI chrome.
- Icons: import from `src/ui/icons.ts` (add new ones there), never from the `lucide-react-native` root (ESLint enforces it; the root bundles ~2,200 icons).
- Queries on `expenses` must stay on `expenses_active_date_idx` (include `deleted_at IS NULL`); `queryPerformance.test.ts` asserts the plans. Performance numbers and method: docs/07-PERFORMANCE.md (release build, real phone, interleaved A/B).
- Accessibility: text colours must pass the contrast test in `palette.test.ts`; large display text uses `fontScaleCap` (`src/ui/typography.ts`), body text scales freely; Skia charts need an `accessibilityLabel` summary; never make text a live region while the mic is listening.
- Amounts: use `tabularNums` from `src/ui` (iOS only), never `fontVariant: ['tabular-nums']` directly: on Android, Roboto widens the comma ("₹3 , 435"). Hero amounts use `<Amount>`.
- Errors/loading: screens don't handle `isError`; failed queries with no data throw into the per-screen `ScreenErrorBoundary` (`src/navigation/`). Show `<Skeleton>` while `data` is undefined and empty states only after data loads; month-keyed queries use `keepPreviousData`.
- Tests: Jest in `apps/mobile`, Vitest in `packages/shared`. E2E: Maestro flows in `apps/mobile/.maestro/` (`pnpm e2e`: release build on an Android emulator; it refuses physical phones because flows clear app data). Select by visible text or accessibility label; add a `testID` only when text is ambiguous (keypad keys, hold-to-talk). Saving from a deep-linked form returns to the screen underneath. Component tests use `react-test-renderer` (see `navigation/__tests__/`). Repository tests use `createTestDatabase()` (sql.js, real SQLite, migrated + seeded).
- DB: schema in `src/db/schema.ts` → `pnpm --filter @spendwise/mobile db:generate` → commit the new migration in `src/db/migrations/`. Drizzle talks to op-sqlite via `sqlite-proxy` (`src/db/createDatabase.ts`); don't switch to `drizzle-orm/op-sqlite` (incompatible with op-sqlite v19).
- Month/day queries filter on `local_date` (YYYY-MM-DD, user's local day), not `occurred_at`.
- Data access in components goes through the TanStack Query hooks in `src/features/expenses/hooks.ts`.
- Multi-statement writes use `inTransaction(db, fn)` from `src/db/transaction.ts` (one connection, so transactions are queued); never call `db.transaction` directly.
- Budgets: `features/budgets/` (`status.ts` is pure: levels at 80% / 100%, which alerts to send). `BudgetAlertsHost` notifies from data changes, once per month + budget + limit (keys in MMKV). Insights queries live in `features/insights/repository.ts`; their query keys sit under `['expenses', …]` so expense writes refresh charts.
- Releases: `pnpm bump patch|minor|major|build` sets the version in `build.gradle`, the Xcode project and `config.ts` together (never edit them by hand; a test checks they agree). Fastlane lanes in `apps/mobile/fastlane/` (`pnpm fastlane android build|beta|promote`, `ios build|beta`); gems in `apps/mobile/vendor/bundle` (`bundle install`), excluded from ESLint/tsc/Jest. Store keys live in `~/keys/` (Play service-account JSON), never the repo. Setup: docs/05-RELEASE.md §3.
- Privacy policy + support page: `site/` (GitHub Pages via `.github/workflows/pages.yml`; URLs in `config.ts`, linked from Settings → About). **Any change to what leaves the phone (new field sent, new SDK, new log, new provider) must update `site/privacy.html`, the onboarding consent text and docs/05-RELEASE.md §2b in the same change.**
- Crash reporting only through `src/services/crashReporting.ts` (Sentry, release builds, errors only; `crashReports` setting starts/stops the SDK). No tracing/replay/screenshots, console breadcrumbs dropped, never `Sentry.wrap(App)` (touch breadcrumbs carry row labels with amounts). Pass only technical context to `reportError`. The DSN in `config.ts` is public. Release builds upload JS source maps, the R8 mapping and dSYMs when the machine has a Sentry token (`~/.sentryclirc`, never the repo); without one they skip it (`android/app/build.gradle`, `ios/scripts/sentry-env.sh`). `metro.config.js` change → `pnpm start --reset-cache`.
- Notifications only through `src/services/notifications.ts` (channels, permission, inexact daily reminder; `SCHEDULE_EXACT_ALARM` is removed from the manifest on purpose).
- Outbox (`src/features/outbox/`): network work queued in the same transaction as the data. The re-parse runner only updates rows still `parse_status='local'` and never changes amounts (mismatch → `needs_review`); user edits make rows `manual`. Call `kickOutbox()` after queuing a job.
- API (`apps/api`): Hono app in `src/app.ts` (`createApp({ createProvider })` for tests); `pnpm api:dev` (wrangler on :8787; phone needs `pnpm api:reverse`), `pnpm api:deploy`, `pnpm eval` (live Gemini eval; key from `apps/api/.dev.vars`). Bump `PROMPT_VERSION` on every prompt change. Keep `src/parse/jsonSchema.ts` in sync with `ParsedExpense` (a test enforces it). Never log transcripts.
- LLM contract: amounts in major units (app converts to minor), `date` is the user's local `YYYY-MM-DD`.
- Speech: Turbo Module spec `apps/mobile/src/specs/NativeSpendwiseSpeech.ts` (Codegen via `codegenConfig` in apps/mobile/package.json); iOS `ios/SpendWiseAI/Speech/` (Swift + ObjC++ wrapper), Android `android/app/src/main/java/com/spendwiseai/app/speech/` (registered in `MainApplication.kt`). Change the spec → `pnpm pods` + rebuild both. JS goes through `src/features/voice/speechService.ts`.
- AI consent: `aiConsent` in the settings store (asked in onboarding). Off → no network parse, voice results saved `manual`, outbox runner paused. Respect it in any new network feature.
- Deep links `spendwise://…` in `src/navigation/linking.ts`; quick actions use them (iOS via SceneDelegate → `Settings` key `pendingShortcut`). App lock + iOS switcher cover: `src/features/security/`. Export/erase: `src/features/data/` ("Delete all data" is the one hard delete).
- Brand: edit `apps/mobile/scripts/generate-brand.mjs`, then `pnpm --filter @spendwise/mobile brand` and `… splash`. The bootsplash CLI rewrites AndroidManifest.xml; check its diff.
- `patches/` holds `pnpm patch` fixes to dependencies (registered in `pnpm-workspace.yaml`); recreate them when upgrading the patched package.

## Conventions
- Money is always an integer in minor units (`amount_minor`); never floats. Format only at display time via `src/lib/money.ts`.
- Dates are stored as ISO UTC + `tz`; use `src/lib/dates.ts`.
- IDs: UUID v7 generated on the device.
- Only repositories (`src/features/*/repository.ts`) touch the DB; only `src/services/api` touches the network.
- Screens in `src/screens/` stay thin; logic lives in `src/features/*`; navigation in `src/navigation/`.
- Validate every network response and every LLM output with the Zod schemas from `packages/shared`.
- Never put provider API keys in the mobile app or in env files: everything in the app binary is extractable. App config is `apps/mobile/src/config.ts` (no secrets). Worker secrets: `wrangler secret put` / `apps/api/.dev.vars` (gitignored).
- Never commit keystores, `gradle.properties` with passwords, or `.env.production` secrets.
- After adding a library with native code: `pnpm pods` (runs `pod install`; CocoaPods comes from Homebrew, not the Gemfile/system Ruby), and rebuild both platforms. Edit Info.plist / AndroidManifest directly for permissions. iOS uses CocoaPods, not Swift Package Manager.
- Changing `babel.config.js` or `metro.config.js` needs `pnpm start --reset-cache`.
- Soft delete (`deleted_at`), never hard delete expenses.
- Prefer small, reviewable changes; add or adjust tests with every logic change.
- The user is preparing to explain this project in interviews: explain non-obvious decisions briefly and record significant ones in docs/04-INTERVIEW-PREP.md §6 (build log) when asked.
