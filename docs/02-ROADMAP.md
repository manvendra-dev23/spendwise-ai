# SpendWise AI — Roadmap & Build Plan

A realistic plan is **~11–13 weeks part-time** (the CLI adds about a week of native setup and release work compared with Expo). Each phase ends with something working that you can demo. Tick the boxes as you go; this file doubles as proof of progress.

> **Start the Google Play closed test (Phase 6) as early as you can.** New personal Play accounts must run a closed test with **at least 12 testers for 14 days in a row** before they can publish to production. This is the most common reason first apps get delayed.

---

## Phase 0 — Foundations (Week 1)
- [ ] Store accounts: Google Play ($25) around Week 9, Apple ($99/yr) only when the app is ready. Until then, use the free options (see [05-RELEASE.md](05-RELEASE.md)).
- [x] Development environment: Xcode, Android Studio + emulator, JDK 17, CocoaPods (Homebrew), Watchman, Node, pnpm
- [x] pnpm workspaces monorepo: `apps/mobile`, `packages/shared` (`pnpm-workspace.yaml`: `nodeLinker: hoisted`); `apps/api` comes in Phase 2
- [x] `@react-native-community/cli init` → RN 0.89.1 in `apps/mobile`, TypeScript strict (+ `noUncheckedIndexedAccess`), iOS on CocoaPods (`--skip-spm`)
- [x] App ID `com.spendwiseai.app` on both platforms; display name "SpendWise AI". **This can never change after release.**
- [x] Metro `watchFolders` + Android Gradle paths pointed at the hoisted root `node_modules`; the app imports `@spendwise/shared`
- [x] React Navigation: bottom tabs (raised mic button) + native stack + modal screens; typed params
- [x] ESLint + Prettier; `tsc --noEmit`; Jest (mobile) + Vitest (shared). *Husky/lint-staged: still to do*
- [x] NativeWind + colour tokens as CSS variables + automatic light/dark mode
- [x] `src/lib/money.ts` (integer paise, en-IN formatting) with tests (pulled forward from Phase 1)
- [x] Debug builds verified: iOS simulator ✅, Android APK ✅
- [x] ~~`react-native-config`~~ → a typed `src/config.ts` (the app holds no secrets; only the API URL differs per build)
- [ ] Run on a **real Android phone** (USB debugging) and a **real iPhone** (Xcode → Personal Team)
- [x] GitHub Actions: lint + typecheck + test on PRs
- [x] Sentry wired up (done in Phase 6, set up by hand instead of the wizard; see Phase 6)
- [x] `CLAUDE.md` / AI-tool conventions file (see [06-AI-TOOLS.md](06-AI-TOOLS.md))
- [ ] Start a `docs/NATIVE-NOTES.md` file: every Xcode/Gradle/Pods error you hit and how you fixed it

**Demo:** a blank app with tabs running on your physical Android phone and iPhone.

## Phase 1 — Core expense tracking, no AI (Weeks 2–3)
- [x] Drizzle schema + drizzle-kit migrations (`babel-plugin-inline-import` for `.sql`), own migration runner, idempotent category seeding
- [x] op-sqlite connected through drizzle's `sqlite-proxy` driver (drizzle 0.45's op-sqlite driver doesn't match op-sqlite v19)
- [x] TanStack Query hooks over the repository; writes invalidate `['expenses']`; `networkMode: 'always'` for local data
- [x] `react-native-mmkv` + Zustand persist for settings (currency, last payment method)
- [x] `lib/money.ts`, `lib/dates.ts` (local-day keys), `lib/id.ts` (UUID v7)
- [x] Expense repository: create / update / soft-delete / restore / list by month / recent / SQL aggregates
- [x] Add & edit screen: amount keypad, category grid, Today/Yesterday/date picker, payment chips, merchant, note
- [x] Transactions: month switcher, FlashList grouped by day with day totals, swipe to delete + Undo snackbar
- [x] Expense detail: edit, delete (with Undo)
- [x] Home dashboard: month total, income, top categories with bars, recent 5
- [x] Unit tests (80): money, dates, ids, keypad, grouping, migrations, and the repository against **real SQLite (sql.js) in Jest**
- [x] Builds verified: iOS simulator (launches, migrates, home renders) ✅, Android APK ✅
- [ ] Tap through add → edit → delete on a real phone (not yet tested by hand)
- [x] Haptics (`react-native-haptic-feedback`), added with the voice flow in Phase 2

**Demo:** a fully usable offline manual expense tracker. *This alone should feel good to use.*

## Phase 2 — Voice + AI parsing (Weeks 3–5)
- [x] `packages/shared`: Zod schemas (`ParseRequest`, `ParseResponse` with a local `date`, `RegisterDeviceRequest/Response`, `HealthResponse`)
- [x] Cloudflare Worker with Hono (`apps/api`): `/v1/health`, `/v1/devices/register`, `/v1/parse-expense`; one error envelope `{code, message, retryable}`; transcripts never logged
- [x] Gemini provider (REST, structured output, `thinkingLevel: MINIMAL`) behind `LLMProvider`; prompt `parse-v1` with category hints + few-shot; Zod validation + one retry with feedback; post-checks (no future dates, type/category consistency)
- [x] Device-token auth (HS256 JWT, 30 days, algorithm pinned) + Cloudflare rate-limit bindings; secrets via `wrangler secret put` / `.dev.vars`
- [x] 34 API tests (Vitest, `app.request()` with a scripted provider); smoke-tested in the real Workers runtime (`wrangler dev`)
- [x] Mobile API client (timeout, retry with backoff + jitter, re-register on 401, typed errors, Zod-validated responses)
- [x] **Own Turbo Module `SpendwiseSpeech`** (Codegen spec; Swift + ObjC++ on iOS, Kotlin on Android) behind a JS `SpeechService` (moved here from Phase 5: `@react-native-voice/voice` is abandoned)
- [x] Permissions handled by the module + Info.plist / AndroidManifest; inline priming text, "Open Settings" when blocked
- [x] Hold-to-talk (or tap-to-talk) mic with volume animation, live transcript, silence auto-stop
- [x] Device token in `react-native-keychain`
- [x] Review cards: editable amount, category chips, merchant, note, date, payment; low-confidence warning; "Save N expenses" + Undo; haptics
- [x] Several expenses in one utterance
- [x] Offline / AI-down fallback: basic on-device rule parser, results flagged for review (pulled forward from Phase 3)
- [x] Eval fixtures: 57 utterances (Hinglish too) + `pnpm eval` accuracy/latency script
- [x] Verified on a real Android phone: speech → API → fallback → review card
- [x] Gemini key set up locally; first live eval: 56/57 (98%), p50 4.3 s (see the build log)
- [ ] Prompt v2: state the "future plans aren't expenses" rule explicitly (the model does it today without being told), bump `PROMPT_VERSION`, re-run the eval
- [ ] Latency: compare models / prompt length with `GEMINI_MODEL=… pnpm eval`; target p50 < 2 s
- [ ] **You:** `wrangler login`, `wrangler secret put GEMINI_API_KEY` / `JWT_SECRET`, `pnpm api:deploy`, then put the URL in `src/config.ts`
- [ ] Test voice on a real iPhone (the iOS 26 simulator can't run speech recognition at all: its speech models are Cryptex images only devices mount)
- [ ] Replace the fixtures with recordings of real people (yourself, friends) once the app is on your phone

**Demo:** say "Spent 450 on lunch at Swiggy and 80 on auto", and two expenses appear and are categorised.

## Phase 3 — Offline robustness (Weeks 5–6)
- [x] Outbox table + runner (app start, foreground, NetInfo reconnect, kick after save, timer at the next due job)
- [x] Expenses + their re-parse job written in **one transaction**; per-connection transaction queue
- [x] Backoff with equal jitter (capped at 30 min); non-retryable errors or jobs older than 7 days → `needs_review`. No idempotency key: `/v1/parse` is stateless, so the client's apply step is the idempotent part (see ARCHITECTURE §7)
- [x] Local fallback parser grown: English + Hindi number words ("two hundred and fifty", "dedh sau", "dhai hazaar"), prefers the ₹-marked or largest number; 57 new table-driven tests
- [x] "✨ Improve with AI" happens automatically: AI may refine labels, **never silently change money**; disagreements become "Check" items with a "Looks right" button
- [x] Offline pill (Home + voice screen); "AI pending" / "Check" badges; transcript shown on the detail screen
- [x] Killed mid-parse: the transcript is kept (MMKV) and Home offers "Finish it / Discard"
- [x] Tested on the phone: Worker stopped → voice → saved "AI pending" → Worker started → re-parsed, badge cleared, amount unchanged
- [ ] ~~Whisper fallback~~ **deferred**: it needs audio recording + upload and a second provider key, and it doesn't help offline (the real gap). Revisit if on-device speech fails for real users

**Demo:** turn on airplane mode, log by voice, turn airplane mode off, and watch it re-parse with AI on its own.

## Phase 4 — Insights, charts & budgets (Weeks 6–7)
- [x] Victory Native XL 45 (on `react-native-skia` 2.x): category donut, daily bar chart for the month, 6-month line; month switcher on Insights
- [x] SQL aggregation queries (by category, day, month; gaps filled with 0) + tests
- [x] Budgets per category / overall (`budgets` table, migration `0002_budgets`), Skia progress ring on Home and the Budgets screen; amber at 80%, red only when over
- [x] Local notifications with **react-native-notify-kit** (Notifee was archived in April 2026; the fork keeps its API): daily reminder (pick a time), budget alerts at 80% / 100% once per month + limit; Android channels + `POST_NOTIFICATIONS`; inexact alarm, no exact-alarm permission
- [x] Animated transitions when data changes: the ring animates on the UI thread (Reanimated shared value → Skia), bars and line animate between values
- [x] Tested on the phone: charts with real data; budgets set → ring animates; crossing 80% / 100% → one alert each
- [ ] Watch the daily reminder fire (incl. after a reboot on the OnePlus); check charts in light mode

## Phase 5 — Polish (Week 8)
- [x] Onboarding (3 screens) + AI consent screen; consent off = nothing leaves the phone (local parse saved as final, outbox paused); toggle in Settings → Privacy
- [x] Empty, loading and error states: per-screen error boundary (navigator `screenLayout`) that failed queries throw into; skeletons on first load; previous month kept (dimmed) while the next loads, so empty states never flash
- [x] App lock (optional): no extra library. A Keychain/Keystore item with "biometrics or device passcode" access control, so the OS makes the unlock decision; asks again after 60 s in the background
- [x] App-switcher privacy: Android `setRecentsScreenshotEnabled(false)` (API 33+), iOS cover view while inactive
- [x] CSV export via `react-native-share` (base64 data URL, no file-system library; UTF-8 BOM for Excel) + "Delete all data" (real erase + VACUUM, back to onboarding)
- [x] Quick actions written natively: `UIApplicationShortcutItems` + SceneDelegate, Android `shortcuts.xml`; both end up as `spendwise://` deep links (React Navigation `linking`)
- [x] ~~Own native module~~ done in Phase 2 (`SpendwiseSpeech`)
- [x] Accessibility pass: WCAG AA contrast enforced by a test (3 light colours darkened); large text checked at Android 2.0 / iOS AX5 (one-line hero amounts, stacked Home card, capped display text); headers, field labels, radio `checked`, chart text summaries; snackbar timing (WCAG 2.2.1); voice result/errors announced, nothing spoken while listening; TalkBack tree audited (no unlabelled controls); app-lock lockout fixed
- [ ] **You:** a quick VoiceOver run on a real iPhone when you have one
- [x] App icon generated from one SVG (`pnpm brand`: iOS 1024 + Android legacy, round, adaptive and themed/monochrome) + splash with `react-native-bootsplash` (`pnpm splash`), hidden once the DB is ready
- [x] Android release hardening: R8 + `shrinkResources` on; no app keep rules needed (libraries ship theirs). Release APK (arm64) tested on the phone: data, charts, speech module, share sheet, deep links
- [x] App lock tried on the phone
- [ ] **You:** quick actions from the launcher; themed icon (Android 13+ "Themed icons")
- [x] Performance pass, numbers in [07-PERFORMANCE.md](07-PERFORMANCE.md): cold start ~186 ms to first frame / ~0.5 s to data (release, Nord 2); query index fix (Home "recent" 22× faster at 10k rows, no longer grows with data); JS bundle −25% (icon imports); steady scrolling 0% jank at 90 Hz
- [ ] Follow-up: Perfetto trace of the occasional 70–130 ms frame on tab switch and the chart-mount hitch (empty month → charts); try `detachInactiveScreens={false}` / keeping charts mounted, measured A/B

## Phase 6 — Testing & store prep (Weeks 9–10)
- [x] Maestro E2E flows for the critical paths (`pnpm e2e`, Android emulator; 5 flows in `apps/mobile/.maestro/`)
- [ ] Android upload keystore (`keytool`), signing config in `~/.gradle/gradle.properties` (never in git); **back up the keystore + passwords** in a password manager
- [x] Fastlane set up (`pnpm fastlane android build | beta | promote`, `ios build | beta`) + `pnpm bump` keeps the version in step across Gradle, Xcode and `config.ts`; `android build` verified (signed AAB)
- [ ] **You:** Play service-account JSON key in `~/keys/` and the first AAB uploaded by hand (docs/05-RELEASE.md §3 "Fastlane"), then `pnpm fastlane android beta`
- [ ] iOS lanes run for real once the Apple account exists (App Store Connect API key)
- [x] Sentry crash reporting in release builds (errors only, Settings switch, privacy filters)
- [x] Sentry source maps + dSYMs + R8 mapping uploaded by release builds (token in `~/.sentryclirc`; builds without it skip the upload)
- [x] Privacy policy + support page written (`site/`, deployed by GitHub Actions; linked in Settings → About)
- [x] Contact email filled in (manvendra.dev23@gmail.com)
- [ ] Pages enabled → policy live at https://manvendra-dev23.github.io/spendwise-ai/privacy.html
- [ ] Store listing: screenshots, short/long description, feature graphic, keywords
- [ ] Play: internal test → **closed test with 12+ testers for 14+ days** (recruit friends/classmates *before* this week)
- [ ] iOS: TestFlight internal → external beta
- [ ] Fill in the Data safety form (Play) and Privacy nutrition labels (App Store)
- [ ] See [05-RELEASE.md](05-RELEASE.md) for the full checklist

## Phase 7 — Launch (Weeks 11–12)
- [ ] Apply for Play production access, then roll out in stages (20% → 100%)
- [ ] Submit for App Store review
- [x] Release checklist written down (version bump → build → test release build → upload), so hotfixes are quick (no OTA in v1): docs/05-RELEASE.md §3 "A release, step by step"
- [ ] Add store links + demo GIF to the README and resume

## Phase 8 — Stretch (after launch; pick 1–2 for interview "depth")
- [ ] Optional sign-in (Supabase Auth: Apple + Google) + cloud backup/sync (LWW)
- [ ] Monthly AI insights (aggregates only)
- [ ] Home-screen widget (iOS WidgetKit extension + Android App Widget) / Siri Shortcut (App Intents)
- [ ] OTA JS updates with self-hosted hot-updater on Cloudflare
- [ ] Receipt scan (camera + OCR)
- [ ] On-device LLM parsing on supported devices
- [ ] Hindi UI (i18n)
- [ ] Recurring expenses (rent, subscriptions)

---

## Resume line (fill in the real numbers when done)

> **SpendWise AI** — Voice-first expense tracker (React Native CLI, TypeScript, New Architecture) live on Google Play & the App Store. Wrote a custom Turbo Module (Swift/Kotlin) for on-device speech recognition; built an offline-first architecture (SQLite + outbox sync) and an LLM parsing pipeline (Gemini structured output, Zod validation, rule-based offline fallback) reaching **__% categorisation accuracy** on a 100-utterance eval set; voice-to-saved in **<__s**. Skia-powered charts at 60fps; serverless AI proxy on Cloudflare Workers at $0/month. **__ downloads, __★.**
