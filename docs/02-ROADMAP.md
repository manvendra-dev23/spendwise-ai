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
- [ ] `react-native-config` with `.env.development` / `.env.production` (do it in Phase 2, when the API URL exists)
- [ ] Run on a **real Android phone** (USB debugging) and a **real iPhone** (Xcode → Personal Team)
- [x] GitHub Actions: lint + typecheck + test on PRs
- [ ] Sentry wired up (`npx @sentry/wizard -i reactNative`). Needs your free Sentry account + DSN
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
- [ ] Haptics on save (`react-native-haptic-feedback`), moved to Phase 5 polish

**Demo:** a fully usable offline manual expense tracker. *This alone should feel good to use.*

## Phase 2 — Voice + AI parsing (Weeks 3–5)
- [ ] `packages/shared`: Zod schemas (`ParseRequest`, `ParseResponse`, categories)
- [ ] Cloudflare Worker with Hono: `/v1/health`, `/v1/devices/register`, `/v1/parse-expense`
- [ ] Gemini provider behind the `LLMProvider` interface; prompt v1; Zod validation + one retry
- [ ] Device-token auth + rate limiting; secrets via `wrangler secret put`
- [ ] Mobile API client (timeout, retry, typed errors, response validation)
- [ ] `SpeechService` interface + `@react-native-voice/voice` implementation (check it builds on your RN version first; if not, move the custom Turbo Module from Phase 5 to here)
- [ ] `react-native-permissions` + Info.plist / AndroidManifest entries; permission priming screen, hold-to-talk mic, live transcript
- [ ] Device token stored with `react-native-keychain`
- [ ] Confirmation card with editable chips (amount, category, merchant, date); haptics
- [ ] Support several expenses in one utterance
- [ ] Eval fixtures: 50+ real utterances (record yourself and friends; Hinglish too) + an accuracy script

**Demo:** say "Spent 450 on lunch at Swiggy and 80 on auto", and two expenses appear and are categorised.

## Phase 3 — Offline robustness (Weeks 5–6)
- [ ] Outbox table + runner (app start, foreground, NetInfo reconnect)
- [ ] Exponential backoff with jitter, idempotency keys, max attempts → `needs_review`
- [ ] Local rule-based fallback parser + 50+ table-driven tests
- [ ] "✨ Improve with AI" for locally parsed items once back online
- [ ] Offline indicator; test in airplane mode and by killing the app mid-parse
- [ ] Whisper fallback (`/v1/transcribe`) when on-device STT is unavailable or fails

**Demo:** turn on airplane mode, log by voice, turn airplane mode off, and watch it re-parse with AI on its own.

## Phase 4 — Insights, charts & budgets (Weeks 6–7)
- [ ] Victory Native XL: category donut, daily bar chart for the month, month-over-month line
- [ ] SQL aggregation queries (by category, day, month) + tests
- [ ] Budgets per category / overall, with a progress ring
- [ ] Local notifications with Notifee: daily reminder (user picks the time), budget at 80% / 100%; Android channel + `POST_NOTIFICATIONS`
- [ ] Animated transitions when data changes (Reanimated)

## Phase 5 — Polish (Week 8)
- [ ] Onboarding (3 screens) + AI data-sharing consent screen
- [ ] Empty states, loading skeletons, error states for every screen
- [ ] Biometric lock (`react-native-biometrics`, optional toggle), privacy blur in the app switcher
- [ ] CSV export (`@dr.pogodin/react-native-fs` + `react-native-share`), "Delete all data"
- [ ] Quick action: long-press app icon → "Add by voice" (write it natively: `UIApplicationShortcutItems` + Android `shortcuts.xml`)
- [ ] **Own native module:** replace the speech library with a `SpendwiseSpeech` Turbo Module (TS spec → Codegen → Swift + Kotlin) with on-device recognition and vocabulary hints. *This is your headline native-skills story.*
- [ ] Accessibility pass: labels, Dynamic Type / font scaling, contrast, VoiceOver/TalkBack
- [ ] App icon (Xcode asset catalog, Android Studio Image Asset, adaptive icon) + splash (`react-native-bootsplash`)
- [ ] Android release hardening: R8/ProGuard on (`minifyEnabled true`) + keep rules for libraries that need them; check that the release build still works
- [ ] Performance pass: profile, fix re-renders, **record numbers**

## Phase 6 — Testing & store prep (Weeks 9–10)
- [ ] Maestro E2E flows for the critical paths
- [ ] Android upload keystore (`keytool`), signing config in `~/.gradle/gradle.properties` (never in git); **back up the keystore + passwords** in a password manager
- [ ] Fastlane set up for both platforms: `fastlane android beta` → Play internal track, `fastlane ios beta` → TestFlight
- [ ] Sentry source maps + dSYMs uploaded for release builds
- [ ] Privacy policy + support page on GitHub Pages
- [ ] Store listing: screenshots, short/long description, feature graphic, keywords
- [ ] Play: internal test → **closed test with 12+ testers for 14+ days** (recruit friends/classmates *before* this week)
- [ ] iOS: TestFlight internal → external beta
- [ ] Fill in the Data safety form (Play) and Privacy nutrition labels (App Store)
- [ ] See [05-RELEASE.md](05-RELEASE.md) for the full checklist

## Phase 7 — Launch (Weeks 11–12)
- [ ] Apply for Play production access, then roll out in stages (20% → 100%)
- [ ] Submit for App Store review
- [ ] Release checklist written down (version bump → build → test release build → upload), so hotfixes are quick (no OTA in v1)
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
