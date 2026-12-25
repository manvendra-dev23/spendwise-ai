# SpendWise AI — Interview Prep Guide

> A living document. **Update it while you build.** Every bug you fight and every decision you make becomes an interview answer. Replace the `__` placeholders with your real numbers.

---

## 1. The pitch

### 30-second version
"I built SpendWise AI, a voice-first expense tracker in React Native (CLI, New Architecture) that's live on both app stores. You just say something like *'Spent 450 on lunch at Swiggy'*. A Turbo Module I wrote in Swift and Kotlin turns speech into text on the device, an LLM pulls out the amount, category, merchant and date as validated JSON, and it saves to a local SQLite database, so it works fully offline. When there's no internet, a rule-based parser takes over and the AI refines the entry later through an outbox queue. Charts are drawn with Skia at 60fps, and the AI backend is a Cloudflare Worker that costs nothing to run."

### 2-minute version (structure)
1. **Problem:** people stop tracking expenses because typing is slow.
2. **Solution:** voice capture → AI structuring → one-tap confirm.
3. **Architecture:** local-first (SQLite source of truth) + thin serverless AI proxy.
4. **Hardest part:** making AI output reliable *and* the app work offline (pick one story from §3).
5. **Result:** numbers: accuracy __%, voice-to-save __s, __ users, crash-free __%.
6. **What I'd do next:** cloud sync, on-device LLM, widgets.

---

## 2. Architecture you should be able to draw on a whiteboard

```
[Mic] → On-device STT → transcript
          ↓ (save to outbox first)
   online? ── yes → Worker (auth, rate-limit) → Gemini (JSON schema) → Zod → app
          └─ no  → local regex parser → mark "refine later"
          ↓
   Confirmation card → SQLite (Drizzle) → live queries → Skia charts
```
Be ready to explain every arrow: *what happens if it fails?*

---

## 3. STAR stories (prepare 4; write them as they happen)

Template: **S**ituation · **T**ask · **A**ction · **R**esult (with a number)

| # | Theme | Your story (fill in) |
|---|---|---|
| 1 | Technical challenge | e.g. LLM sometimes returned invalid categories → added schema mode + Zod + retry + eval set → accuracy __% → __% |
| 2 | Performance | e.g. transactions list janked with 2k rows → FlashList + SQL aggregation + memo → __fps → 60fps |
| 3 | Failure / bug | e.g. app killed during parse lost the expense → outbox pattern → zero lost entries |
| 4 | Shipping under constraints | e.g. App Store rejection for __ → fix → approved in __ days |
| 4b | Native debugging | e.g. release build crashed on Android but not debug → R8 stripped a class → added a keep rule; or a Pods/Xcode build failure after an RN upgrade |
| 5 | Trade-off decision | e.g. on-device STT vs Whisper: cost/latency vs accuracy → hybrid |

---

## 4. Questions & answers by topic

### A. Project & product
**Q: Why voice-first?**
Logging friction is why people quit expense trackers. Speaking takes about 3 seconds compared with about 15 to type. Voice is also a good reason to use an LLM, because natural language is messy, and it lets me show off native and audio work.

**Q: What was the hardest part?**
Pick one: making LLM output trustworthy (schema + validation + human confirmation), or offline-first correctness (outbox, idempotency, app-kill recovery).

**Q: How would you scale this to 1M users?**
The device does most of the work, so the backend is only the AI proxy, and Workers scale horizontally on their own. The main concerns are LLM cost and rate limits. My answers: cache common phrases, try the local parser first and only call the LLM when confidence is low, batch requests, move to the paid tier or a cheaper model, add on-device models. For sync: Postgres with row-level security and a per-user change feed, then partition by user id.

**Q: What would you do differently?**
Have an honest answer ready, for example: "I'd set up the eval set before writing the prompt, not after", or "I'd use UUID v7 from day one."

### B. React Native fundamentals
**Q: How does React Native work? What is the New Architecture?**
JS runs on the Hermes engine. In the old architecture, JS and native talked over an async JSON **bridge** (serialisation cost, batching). The New Architecture uses **JSI** (a C++ interface that lets JS hold direct references to native objects and call them synchronously), **Fabric** (a new renderer with a C++ shadow tree that supports concurrent React features), **TurboModules** (native modules loaded lazily and called through JSI), and **Codegen** (type-safe bindings generated from TS specs).

**Q: What is Hermes and why use it?**
A JS engine built for RN that compiles to bytecode ahead of time. That gives faster startup, lower memory use and smaller bundles.

**Q: Why the React Native CLI and not Expo?**
"I wanted to own the native layer: Xcode, Gradle, CocoaPods, signing, and writing my own Turbo Module, because the voice feature sits right on top of platform speech APIs. The trade-off is that I do upgrades by hand with the Upgrade Helper, set up signing and Fastlane myself, and have no built-in OTA. For a team shipping fast I'd consider Expo, since the RN team now recommends a framework for new apps, and Expo still allows custom native code."
Know both sides: Expo = Continuous Native Generation (`prebuild`), config plugins, EAS Build/Submit/Update, dev builds.

**Q: What is autolinking?**
The CLI reads each dependency's `package.json` / `react-native.config.js` and wires its native code in for you: CocoaPods on iOS, Gradle on Android. That's why you only run `pod install` after adding a library, instead of editing native projects by hand.

**Q: How do you upgrade React Native in a CLI project?**
Use the React Native Upgrade Helper to see the diff of every template file between versions, apply it by hand, bump the libraries, `pod install`, clean builds, and test both platforms. Do it one minor version at a time.

**Q: What does `pod install` actually do?**
It reads the `Podfile`, resolves the iOS native dependencies (including React Native itself and each library's podspec), downloads them and generates the `.xcworkspace`. That's why you open the workspace, not the `.xcodeproj`.

**Q: Debug vs release build: what's different?**
Debug loads JS from Metro (hot reload, dev menu, slower). Release bundles the JS (Hermes bytecode) into the app, turns on optimisations and R8 minification on Android, and removes dev tools. Bugs that only show up in release builds usually come from minification or env config.

**Q: How do animations stay at 60fps?**
Reanimated runs animation logic as **worklets on the UI thread**, so a busy JS thread doesn't cause dropped frames. Skia draws charts on the GPU. I avoid re-renders during gestures and keep heavy work off the JS thread.

**Q: How did you optimise long lists?**
FlashList recycles views instead of mounting and unmounting them. I give it an estimated item size, memoise rows with `React.memo`, keep `keyExtractor` stable, use `getItemType` for headers vs rows, and avoid inline styles and closures in rows. Aggregations happen in SQL, not in JS.

**Q: How do you find performance problems?**
The Perf Monitor overlay (JS fps vs UI fps), React DevTools profiler (why did this render?), Hermes sampling profiler, Sentry performance traces. Measure first, then fix.

**Q: State management: why Zustand plus a DB and not Redux?**
There are three kinds of state. **Persistent data** lives in SQLite with live queries, so SQLite is the source of truth. **Server/async state** is handled by TanStack Query (retries, offline pause). **UI state** is in Zustand, which is tiny and selector-based so it avoids needless re-renders. Redux would duplicate data that already lives in the DB.

**Q: How do JS and native communicate for permissions/mic?**
Through native modules called over JSI (Turbo Modules). My speech module wraps iOS `SFSpeechRecognizer` and Android `SpeechRecognizer`. JS calls `start()`/`stop()`, and partial results come back as events. I wrote the module myself (Codegen spec → Swift behind an ObjC++ wrapper, and Kotlin), including permissions, with the purpose strings in Info.plist and AndroidManifest. The spec makes JS/native drift a compile error on both platforms.

**Q: Have you written native code? Walk me through it.**
"I replaced a speech library with my own Turbo Module. Steps: (1) wrote a TypeScript spec (`NativeSpendwiseSpeech.ts`) describing the methods and events; (2) **Codegen** generated the C++/Obj-C++/Java glue at build time; (3) implemented it in Swift (AVAudioEngine + SFSpeechRecognizer) and Kotlin (SpeechRecognizer + RecognitionListener); (4) emitted partial results as events; (5) handled audio-session interruptions, permission denial and the iOS ~1-minute recognition limit. Result: ___ (e.g. on-device recognition, vocabulary hints for Indian merchant names, no third-party dependency)."

**Q: Why was the old bridge slow and how does a Turbo Module fix it?**
The bridge serialised every call to JSON and sent it asynchronously in batches. Turbo Modules are C++ host objects exposed through JSI. JS calls them directly (synchronously when needed), they're type-checked through Codegen, and they're loaded lazily when first used.

### C. Data & offline-first
**Q: Why SQLite instead of AsyncStorage or MMKV?**
The data is relational and needs aggregation (`SUM` by category and month) and indexed queries. Key-value stores would force loading everything into JS. MMKV is still used for small, synchronous settings.

**Q: Why store money as integers?**
Binary floating point can't represent 0.1 exactly, so totals drift. I store **minor units** (paise) as integers and format only for display with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.

**Q: Explain your offline strategy.**
Local-first: every write commits to SQLite straight away. Work that needs the network goes into an **outbox** table. A runner drains it on app start, on foreground and on network reconnect, with exponential backoff plus jitter. Each job carries an **idempotency key** so retries don't create duplicates. If the LLM can't be reached, a local rule-based parser keeps the user moving.

**Q: What is exponential backoff with jitter and why use jitter?**
The delay doubles on each retry, up to a cap. Jitter randomises the delay so thousands of clients reconnecting together don't hit the server at the same moment (the thundering herd problem).

**Q: What is idempotency?**
Doing an operation twice has the same effect as doing it once. The client sends a unique key, and the server remembers results by key.

**Q: How would you resolve sync conflicts?**
Last-write-wins per row using `updated_at`, with soft-delete tombstones so deletions sync too. It's fine for single-user data. Beyond that: field-level merges, vector clocks, or CRDTs for collaborative data.

**Q: How do you handle DB schema changes in a shipped app?**
Versioned migrations generated by Drizzle and run at startup. Never edit a migration once it's shipped; add new ones. Test upgrading from the previous version's DB.

**Q: Timezones?**
Store UTC plus the user's timezone and group by local day. "Yesterday" is resolved against the device's `now` and `tz`, which are sent to the LLM.

### D. AI / LLM
**Q: Walk me through voice → structured data.**
On-device speech-to-text gives a transcript. The transcript goes to my Worker, which calls Gemini with a system prompt, the category enum, the current date and timezone, few-shot examples and a **JSON schema** (structured output mode). The result is validated with **Zod**. If it's invalid I retry once with the error appended, and if it still fails I use the local parser. The user confirms everything.

**Q: How do you deal with hallucinations?**
(1) Limit the output: enum categories, JSON-schema mode, a plain date instead of a timestamp, minimal thinking (temperature stays at Gemini 3's default, as Google recommends). (2) Validate with Zod plus business rules (amount > 0, no future dates). (3) Keep a human in the loop: the user always confirms. (4) Measure: an eval set of 58 utterances (Hinglish included) that I run with `pnpm eval` whenever the prompt or model changes: 98% of sentences fully correct on the first run (amount and category 98% each).

**Q: What is prompt injection and does it matter here?**
It's user input that tries to override the instructions. The transcript is placed inside delimiters and marked as data. The output can only be a fixed schema, the model has no tools or other users' data, and the worst case is one wrong expense the user can see and edit. Defence in depth: validate the output, never execute it.

**Q: Why not call Gemini directly from the app?**
Any key shipped in an app can be pulled out of the APK/IPA. Values from `.env` files (`react-native-config`) are compiled into the binary in plain text. The proxy holds the key, adds auth and rate limiting, lets me swap providers or prompts without an app release, and enforces spending caps.

**Q: How do you control cost and latency?**
A small and fast model (Flash/Flash-Lite), short prompts, a low max output token limit, per-device daily caps, local-parser-first for obvious phrases (stretch), and streaming not needed because the output is tiny. Latency was about 4.3 s at p50 (6.4 s p95) on the first eval, measured while Gemini was under heavy load: the next thing I'd optimise (compare models, region, prompt length).

**Q: On-device vs cloud speech-to-text?**
On-device: free, private, shows live partial text, works offline, but is weaker on Hinglish and noise. Cloud Whisper: more accurate, but costs money, adds latency and needs the network. I used a hybrid with on-device as the default and Whisper as the fallback.

**Q: How do you evaluate a prompt change?**
A fixed dataset of real utterances with expected JSON. A script runs the prompt and reports per-field accuracy (amount, category, date). A change only ships if accuracy doesn't drop. It's a regression test for prompts.

**Q: What about privacy with an LLM?**
Only the transcript is sent, with no identity or history. There is a consent screen before the first AI call, it's disclosed in the privacy policy and store labels, and the AI can be turned off (local parser only).

**Q: What is structured output / function calling?**
The provider constrains generation to a JSON schema, so the response is well-formed. It's still validated, because "well-formed" isn't the same as "correct".

### E. Backend & APIs
**Q: Why Cloudflare Workers?**
Serverless on V8 isolates, so there are effectively no cold starts. It runs at the edge, near the user, and the free tier covers 100k requests a day. The proxy is stateless, so it fits perfectly.

**Q: How do you authenticate an app without user accounts?**
On first launch the device registers and gets a signed token (JWT), which is stored in the Keychain/Keystore via `react-native-keychain`. The Worker checks it and rate-limits per device and per IP. To go further: App Attest / Play Integrity to prove the request comes from a genuine install.

**Q: Describe your API client.**
A single wrapper that handles base URL, auth header, timeout via AbortController, retries only for network errors, 429 and 5xx (never for 4xx), backoff, request id, Zod response validation, and typed error results that the UI maps to messages.

**Q: REST vs GraphQL here?**
REST. There are only three endpoints, the payloads are simple, and it's easier to cache and rate-limit. GraphQL would add complexity for no benefit.

### F. Security
- **Tokens:** `react-native-keychain` (Keychain / Keystore), not AsyncStorage or MMKV.
- **Secrets:** only on the server (`wrangler secret`); nothing sensitive in `.env` / `react-native-config`.
- **Signing keys:** the Android upload keystore and its passwords live outside git (`~/.gradle/gradle.properties`) and are backed up. Google holds the app-signing key (Play App Signing).
- **Release hardening:** R8 minification on Android; no debug logs in release builds.
- **Transport:** HTTPS only (ATS on iOS by default). Certificate pinning is optional and has a rotation risk.
- **At rest:** the OS encrypts the device; optional biometric lock; hide content in the app switcher.
- **Supply chain:** lockfile, `pnpm audit`, Dependabot.

### G. Testing, CI/CD & release
**Q: How did you test it?**
Unit tests for money, dates, the local parser and backoff. Component tests with RNTL. Worker tests with Vitest. A prompt eval set. Maestro end-to-end flows. CI runs lint, typecheck and tests on each PR.

**Q: How do you ship updates?**
Fastlane lanes: bump the version, `gradlew bundleRelease` / Xcode archive, upload to the Play internal track / TestFlight, test, then promote with a staged rollout. Android builds run in GitHub Actions; iOS builds on my Mac.

**Q: How does Android app signing work?**
I sign uploads with my **upload key**. Google re-signs the app with the **app-signing key** it keeps (Play App Signing). If I lose the upload key, Google can reset it. Without Play App Signing, losing the key would mean you can never update the app again.

**Q: How does iOS signing work?**
A **certificate** proves who you are (the developer). A **provisioning profile** ties together the App ID (bundle ID), the certificate, entitlements and (for development) device IDs. Xcode's automatic signing manages them; Fastlane `match` shares them across machines and CI.

**Q: Did you use OTA updates? What can't OTA update?**
Not in v1, because Microsoft's CodePush was shut down in 2025, and store releases were fast enough. OTA (EAS Update or self-hosted hot-updater) can only replace the JS bundle and assets. Native code, new native modules, permissions, the app icon, and anything in Info.plist or AndroidManifest all need a store build.

**Q: Any store-review problems?**
(Fill in your real story, e.g. purpose-string rejection, Play's 12-tester rule, Data safety mismatch.)

### H. System-design follow-ups they may push into
- Add **multi-device sync** → see §C conflicts; Supabase/Postgres + RLS; change feed.
- Add **shared budgets with family** → server becomes the source of truth for shared ledgers; permissions; CRDTs or server-ordered ops.
- Add **bank SMS parsing** → Play's SMS policy restrictions; on-device parsing for privacy; Android only.
- Add **push notifications from the server** → FCM (Android) + APNs (iOS, via FCM or directly), tokens per device, `@react-native-firebase/messaging` + Notifee for display.
- **Analytics without hurting privacy** → aggregated events, no PII, opt-out.

---

## 5. Concepts checklist (study each until you can explain it simply)
- [ ] JS event loop, promises, async/await, microtasks
- [ ] React rendering, reconciliation, memo/useMemo/useCallback, keys
- [ ] RN threads: JS, UI/main, background; the old Bridge vs JSI; Fabric; TurboModules; Hermes
- [ ] Reanimated worklets & shared values; Gesture Handler
- [ ] RN CLI: autolinking, Metro, `pod install` / Podfile, Gradle build types, debug vs release, Upgrade Helper
- [ ] Turbo Modules + Codegen (TS spec → native glue), events from native to JS, Fabric native components
- [ ] iOS: Info.plist, entitlements, certificates & provisioning profiles, Archive, TestFlight, `.xcworkspace`
- [ ] Android: AndroidManifest, runtime permissions, `versionCode`, keystores & Play App Signing, R8/ProGuard, AAB vs APK
- [ ] Fastlane basics (lanes, `supply`, `pilot`, `match`)
- [ ] Expo (to compare): CNG, config plugins, EAS, and why the RN team recommends a framework
- [ ] SQLite: indexes, transactions, migrations, GROUP BY
- [ ] Offline-first: outbox, idempotency, backoff + jitter, LWW, tombstones
- [ ] HTTP: status codes, retries, timeouts, REST design, JWT
- [ ] LLM: tokens, temperature, structured output, few-shot, prompt injection, evals, cost per token
- [ ] Speech: on-device vs cloud STT, audio formats, permissions
- [ ] Mobile security: Keychain/Keystore, why client secrets aren't secret, App Attest / Play Integrity
- [ ] Store processes: signing, provisioning, TestFlight, tracks, review guidelines, privacy labels
- [ ] Testing pyramid; Jest; RNTL; Maestro

---

## 6. Build log (add entries as you go: this is your future answer bank)

| Date | Problem / decision | What I tried | Outcome / metric |
|---|---|---|---|
| 2026-12-24 | pnpm monorepo: Android build couldn't find `@react-native/gradle-plugin` | pnpm `nodeLinker: hoisted` puts every dep in the root `node_modules`, but the RN template hard-codes `../node_modules`. Pointed `settings.gradle` + `reactNativeDir`/`codegenDir`/`cliFile` at the root; Metro `watchFolders` at the repo root | Both platforms build; app imports `@spendwise/shared` |
| 2026-12-24 | Red screen: Zod 4 "Export namespace should be first transformed by @babel/plugin-transform-export-namespace-from" | Zod 4 ships `export * as core` syntax that RN's Babel preset doesn't transform. Added the plugin, restarted Metro with `--reset-cache` | Fixed. Lesson: unit tests (Node/Jest) passed, only the real Metro bundle caught it, so always run the app |
| 2026-12-24 | iOS: SPM vs CocoaPods | RN 0.87+ defaults to Swift Package Manager; chose CocoaPods (`--skip-spm`) for third-party library support | Pods install in ~75s |
| 2026-12-24 | Theme: dark/light without `dark:` on every element | Palette (hex) → CSS variables via NativeWind `vars()` at the root; Tailwind colours are `rgb(var(--color-x) / <alpha-value>)` | `bg-surface`, `text-muted`, `bg-primary/15` all switch with the system theme |
| 2026-12-24 | Drizzle's op-sqlite driver broke against op-sqlite v19 (`executeAsync`, `rows._array` no longer exist) | Read both libraries' source; used drizzle's documented `sqlite-proxy` driver with my own executor (op-sqlite `executeRaw`) instead of downgrading | Works on device; bonus: the same interface runs real SQLite (sql.js/WASM) in Jest, so the repository has 18 real-DB tests |
| 2026-12-24 | Timezones vs SQLite | SQLite has no timezone support, so "this month"/"today" in UTC would be wrong for IST evenings. Stored `local_date` alongside UTC `occurred_at` | Month = indexed string range `local_date >= '2026-12-01' AND < '2027-01-01'` |
| 2026-12-24 | TanStack Query + offline | Its default `networkMode: 'online'` pauses queries when offline, which would freeze a local-first app. Set `networkMode: 'always'` + `staleTime: Infinity` for DB data; mutations invalidate keys | UI never waits on the network |
| 2026-12-24 | Silent failures | Lint flagged `void promise` calls: a failed save would have disappeared silently. Errors now surface in the snackbar | — |
| 2026-12-24 | Android phone showed "500" after the Phase 1 config changes | Read the phone's logs (`adb logcat`): it requested the bundle from a stale Metro on port 8082 (started when 8081 was busy, before the babel/metro config change), so `.sql` imports weren't inlined. Reproduced it with curl against that port; pointed the phone at the fresh Metro with `adb reverse tcp:8082 tcp:8081` | Fixed. Lessons: one Metro only; `--reset-cache` after config changes; debug from the device logs, not guesses |
| 2026-12-24 | Money as integer paise | `toMinor()` uses exponent shifting because `1.005 * 100 = 100.4999…`; `parseAmountInput()` uses string maths | 28 tests incl. float-drift cases |
| 2026-12-24 | LLM contract: what date should the model return? | Models are bad at timezone maths. The Worker computes the user's local "today" from `now` + `tz` and the model returns a plain `YYYY-MM-DD`; the phone adds the time of day | `date: z.iso.date()`; future dates clamped server-side with lower confidence |
| 2026-12-24 | Gemini 3 settings | Read Google's current API reference (docs moved to a new Interactions API; `generateContent` still documented). Used `responseJsonSchema`, `thinkingLevel: MINIMAL`, key in a header; did **not** set temperature 0 (Google warns it can cause looping on Gemini 3) | Behind `LLMProvider`, so an API switch is one file |
| 2026-12-24 | Can the retry logic be trusted? | Mutation check: set `MAX_ATTEMPTS = 1` and confirmed exactly the 3 retry tests fail | Tests guard the behaviour, not just run it |
| 2026-12-24 | Privacy in logs | Transcripts are financial data: logs carry request id, status, latency, attempts only. A test asserts the transcript never reaches `console.log` | — |
| 2026-12-24 | `pod install` failed after adding an app-level Turbo Module | React Native's Codegen ran `find` on the app path **unquoted**; the project folder has a space ("My projects"). Fixed both commands with `pnpm patch` (`patches/react-native@0.89.1.patch`, re-applied on every install) | Pods install; candidate upstream PR |
| 2026-12-24 | Speech library choice | `@react-native-voice/voice` is unmaintained/pre-New-Architecture; wrote `SpendwiseSpeech` (Codegen spec, Swift via ObjC++ wrapper, Kotlin) with typed `EventEmitter` events. Dropped `react-native-permissions` (the module reports/requests mic permission itself) | One fewer native dependency; spec mismatch = compile error |
| 2026-12-24 | iOS: Swift inside a Turbo Module | Turbo Modules must conform to a Codegen ObjC++ protocol, so the `.mm` forwards to a Swift class. The generated `SpendWiseAI-Swift.h` also declares the app's `SceneDelegate`, so its React superclass header must be imported first | BUILD SUCCEEDED, no warnings |
| 2026-12-24 | Real phone: "Speech recognition isn't available for this language" (OnePlus, Android 13) | `EXTRA_PREFER_OFFLINE` + no offline `en-IN` pack fails immediately. Module now retries once online, invisibly | Recognition works |
| 2026-12-24 | Real phone: only the first word was heard ("spend") | Android's recognizer ends at the first pause; iOS waits for `stop()`. The Kotlin module now restarts rounds and joins text until JS stops it; JS stops after 2.5 s of silence (same on both platforms). Tested by having the Mac speak the phrase (`say`) next to the phone | Full sentence → ₹450 · Food · Swiggy card |
| 2026-12-24 | Offline fallback parser read "₹18,000" as 18 | Splitting items on commas also split thousands separators; caught by a unit test. A comma followed by a digit is now part of the number | — |
| 2026-12-24 | First live eval: `gemini-3.5-flash-lite`, prompt `parse-v1`, 57 sentences (Hinglish included) | `pnpm eval` against the real model through the same `parseExpense()` the Worker uses | **56/57 passed (98%)**: amount 98%, category 98%, type/merchant/payment/currency 100%. Latency **p50 4.3 s, p95 6.4 s** (during a Gemini high-demand period) → latency is the next thing to optimise |
| 2026-12-24 | Gemini returned `503 high demand` on 4 of 57 calls | Transient overload on Google's side; all 4 passed on re-run. Confirms the design: provider errors map to `retryable: true`, the app retries with backoff, then falls back to the on-device parser | No user-facing dead end |
| 2026-12-24 | Product decision: is "tomorrow I'll pay 500 for the cab" an expense? | The model said no and my fixture said yes. Decided plans aren't transactions: updated the eval (+ a Hinglish case, "next week rent dena hai") and gave the offline parser the same rule ("kal" stays past tense, since it's ambiguous) | Both live cases pass; app behaves the same online and offline |
| 2026-12-24 | Phase 3: where does "retry when online" live? | **Outbox table.** The expenses and their re-parse job are written in one SQLite transaction, so a crash can't leave one without the other. A runner drains it on start, foreground, reconnect, after a save and at the next due time | Test: a failing insert rolls back both |
| 2026-12-24 | Concurrent transactions on one SQLite connection | `BEGIN` inside an open transaction fails, and two async writers can interleave. `inTransaction()` chains transactions per database through a promise queue | Test: two concurrent `createMany` calls both commit |
| 2026-12-24 | Can the AI overwrite what the user saved offline? | **"AI may refine labels, never silently change money."** AI results are matched to saved expenses by amount + currency; matches get better labels, everything else becomes "Check" for the user. The runner only touches rows still `local`, so a user edit (→ `manual`) always wins | Tests: mismatch → review; edited row untouched |
| 2026-12-24 | Retry policy | Offline/5xx/timeouts back off forever (equal jitter, capped at 30 min: waiting is free); a 4xx or a job older than 7 days goes to review instead. Runner stops early when offline, instead of failing every job | Unit tests on the backoff numbers and early stop |
| 2026-12-24 | Idempotency keys? | Not needed: `/v1/parse` creates nothing on the server. The idempotent part is the client apply transaction (guarded by `parse_status='local'`, deletes the job) | Simpler API, same guarantee |
| 2026-12-24 | Adding the first migration after release | drizzle-kit names migrations randomly; renamed to `0001_outbox` (file + journal + bundle) and added a test that upgrades a Phase 1 database, not just a fresh one | Test passes on both paths |
| 2026-12-24 | Offline parser: "two hundred and fifty", "dhai hazaar", "2 coffees for 300" | Spoken numbers are rewritten as digits first. Hindi small numbers only count right before a scale word ("do sau"), because "do", "saat", "nau" are everyday words. With several numbers, prefer the ₹/rupees-marked one, then the largest | 57 table-driven tests |
| 2026-12-24 | App killed between speaking and saving | Transcript saved to MMKV when speech ends, cleared on save or leaving the screen; Home offers "Finish it / Discard" | Nothing said is lost |
| 2026-12-24 | Whisper fallback deferred | It needs audio recording + upload and a second provider key, and doesn't help with the real gap (no network). On-device speech + local parser + outbox covers offline | Scope cut, explained |
| 2026-12-24 | Phone test: Worker stopped → voice → "AI pending" → Worker started | Found a bug: opening the app only retried jobs whose backoff had expired, so after a few minutes offline the user waited minutes more. Now app start, foreground, reconnect and kicks retry every waiting job at once; only the timer follows the backoff schedule | Re-parsed in 1.4 s, badge cleared, amount unchanged; regression test added |
| 2026-12-25 | Phase 4: Notifee was archived (April 2026) | Checked before installing: last release Dec 2024, legacy-bridge only. Chose `react-native-notify-kit`, the maintained New-Architecture fork with the same API (so docs and answers about Notifee still apply). Lesson: check a library's maintenance status before adopting it | Swap back is a package rename if upstream ever returns |
| 2026-12-25 | Skia moved package | Victory Native 45 depends on `react-native-skia` (unscoped, 2.x line), not `@shopify/react-native-skia`. Read the peer dependencies instead of following old tutorials | Charts render on the phone with real data; iOS + Android build |
| 2026-12-25 | drizzle-kit generated broken SQL for an expression index (`coalesce(category_id, '*')`) | Caught by reading the migration before running it. Replaced with two plain indexes: `UNIQUE(category_id)` (NULLs are distinct in SQLite, so it doesn't cover "overall") + a partial `UNIQUE(period) WHERE category_id IS NULL` | Test: the DB itself refuses a second overall budget |
| 2026-12-25 | Charts: SQL or JS aggregation? | SQL `GROUP BY local_date` / `substr(local_date,1,7)` on the indexed column; JS only fills empty days/months so charts get a continuous series. Query keys under `['expenses', …]`, so one invalidation refreshes every chart | Tests cover gaps, income, deletes, Feb, year boundary |
| 2026-12-25 | Budget alerts: when and how often? | A data-driven watcher (not tied to a screen), so manual, voice, edits and AI re-parses all count. Each threshold fires once per month + budget + limit; a jump past 100% sends one alert, not two. Setting a limit you've already passed doesn't notify you about what you just did | Pure `alertsToSend()` + tests |
| 2026-12-25 | Exact alarms? | No. A daily reminder doesn't need minute precision; `SCHEDULE_EXACT_ALARM` is off by default on Android 14+ and Play restricts it. Removed from the merged manifest with `tools:node="remove"` and scheduled as an inexact alarm | One fewer permission and Play declaration |
| 2026-12-25 | Animated progress ring | Skia path with `end` bound to a Reanimated shared value: the animation runs on the UI thread with no React re-renders | Ring animated on the phone; 80% / over-budget alerts arrived once each |
| 2026-12-25 | Phone: "Migration 0002_budgets failed: table budgets already exists" | Read the phone's DB (copied off with `adb run-as`): it had run the migration under drizzle-kit's random name via Metro hot reload, before I renamed it. The runner tracked migrations by full name, so the rename looked like a new migration. Now matched by index ("0002"), which is what the journal orders by | App self-healed on restart, no data touched; regression test added |
| 2026-12-25 | Android showed "₹3 , 435" | `fontVariant: ['tabular-nums']` (equal-width digits for aligned columns): Roboto's `tnum` also makes the comma digit-wide; San Francisco on iOS doesn't. Found by comparing with a screen that didn't set it. Now a shared `tabularNums` style applied on iOS only | Fixed everywhere amounts appear |
| 2026-12-25 | Theme: light by default, switchable | Preference in the settings store (MMKV), Light / Dark / System. `Appearance.setColorScheme()` tells the OS too, so the keyboard, switches and Android window follow the app, not just our own views | Verified on the phone in both themes |
| 2026-12-25 | Design pass: make it look built, not generated | Replaced the stock indigo accent with one brand colour (deep green, red/amber kept for meaning), category emoji with line icons on tinted tiles, uppercase grey labels with sentence-case headings, coloured glows with plain shadows; quieter currency symbol on hero amounts. Category look lives in code (`categoryVisuals.ts`) so it changes without a DB migration | Screenshots in light and dark on the phone |
| 2026-12-25 | AI consent that's actually true | Onboarding asks before any text goes to the AI. Off means no network parse at all: the on-device parser's result is saved as final (`manual`) and the outbox runner doesn't start. Copy was corrected from "never audio" to "your recording never reaches our server": Android's speech service may itself use Google's servers, which we don't control, so the screen says so | Consent screen + Settings toggle checked on the phone |
| 2026-12-25 | Icon + splash from code | One SVG mark → `scripts/generate-brand.mjs` (sharp) writes every iOS/Android size incl. adaptive + monochrome themed icon; reproducible, no design tool. Splash via `react-native-bootsplash`, hidden when the DB is migrated so there's no blank frame. Its CLI rewrote AndroidManifest and dropped comments: restored from git, re-added only the theme | Built on both platforms |
| 2026-12-25 | Quick actions → one code path | Android static shortcuts are deep-link intents; iOS SceneDelegate writes the action to NSUserDefaults and JS picks it up with RN's core `Settings` API (read on start, `watchKeys` while running). Both become `spendwise://add/voice`, routed by React Navigation `linking` with Tabs underneath so Back works | `adb am start -d spendwise://add/manual` opened Add expense; Back → Home |
| 2026-12-25 | App lock without a biometrics library | A dummy Keychain/Keystore item with `BIOMETRY_ANY_OR_DEVICE_PASSCODE` access control: reading it makes the OS show Face ID / fingerprint / passcode, so a JS bug can't skip the check (it never sees a yes/no it could fake). Enabling asks once to prove it works; relocks after 60 s away | Toggle shown on the phone |
| 2026-12-25 | CSV export failed on Android | `react-native-share` writes data-URL files to `externalCacheDir/Download`, but its FileProvider paths don't include that folder ("Failed to find configured root"). Fixed without patching: an app resource with the same name (`xml/share_download_paths.xml`) overrides the library's | Share sheet opens; file has BOM + 14 rows matching the app |
| 2026-12-25 | "Delete all data" breaks the soft-delete rule on purpose | Soft delete exists so one deletion can be undone. When the user asks for everything to go, it has to really go: rows deleted (incl. old soft-deleted ones), `VACUUM` so pages don't linger, MMKV + Keychain + notifications cleared, back to onboarding | Repository test covers it |
| 2026-12-25 | R8 on for release | `minifyEnabled` + `shrinkResources`. First release build failed before R8 even ran: "Couldn't determine Hermesc location" (the Gradle plugin looks for `hermes-compiler` next to the app; pnpm hoists it to the repo root), fixed with `hermesCommand`. A build passing isn't proof: R8 breaks things at runtime (reflection/JNI), so I installed the release APK and exercised every native library (SQLite, MMKV, Skia, the speech Turbo Module, share, deep links) | No keep rules needed; release APK 49 MB for arm64 incl. Hermes bytecode |
| 2026-12-25 | Error states without per-screen `if (isError)` | One error boundary per screen via React Navigation 7's `screenLayout` (tabs get their own, so the tab bar survives). Queries use `throwOnError: (_, q) => q.state.data === undefined`: with nothing to show they throw into the boundary; with data on screen a failed refetch keeps the data. "Try again" calls TanStack's `QueryErrorResetBoundary.reset()` then re-renders, so failed queries fetch again. The bug it prevents: a failed query looked like "Nothing this month" | Component test (failed query → "Try again" → data); forced a crash on the phone: only that tab replaced, retry recovered |
| 2026-12-25 | No flashing empty states | Home showed "₹0 · Log your first expense" for a moment before data arrived; month switches flashed "Nothing this month". Now: skeletons shaped like the content on first load, `keepPreviousData` on month queries (old month dimmed until the new one is read), empty states only once a query has really returned nothing | Checked on the phone |
| 2026-12-25 | Delete action showing on every row | ReanimatedSwipeable (RNGH 3) draws actions behind the row; our row was transparent, so a red strip showed at the right edge. Row now opaque | Fixed on the phone |
| 2026-12-25 | Contrast as a test, not a vibe | WCAG contrast computed for every text colour on every background, both themes (36 pairs, ≥ 4.5:1). Light theme had three near-misses (amber 3.6, muted grey on muted surface 4.4, green 4.3); darkened each just enough to pass. The test stops a future palette tweak from regressing it | `palette.test.ts` |
| 2026-12-25 | Large text: one-line money, capped display text | At the largest iOS size the Home amount wrapped mid-number ("₹5," / "80") under an overlapping ring: misreadable money. Amounts are now one line (grow to a cap, then shrink to fit), the Home card stacks above 1.3× text, 28 pt titles scale at most 1.5× (Apple's guidance: big text needs less scaling) while body text scales fully. Android 14+ scales non-linearly, so the same setting looks different per platform: test both | Android emulator at 2.0 + iOS simulator at AX5 |
| 2026-12-25 | Screen reader details that are easy to miss | Skia charts are pixels, so each gets a text summary ("Highest on day 24, ₹3,435"); radio buttons need `checked`, not `selected`; placeholders aren't labels. Voice: the live transcript was a live region, so TalkBack read partial text aloud *into the microphone*: now silent while listening, one announcement for the result. Snackbar "Undo" stays ≥ 10 s with a screen reader and honours Android's "time to take action" (WCAG 2.2.1) | `uiautomator dump` audit of 7 screens: 0 unlabelled controls; unit tests for chart text and announcements |
| 2026-12-25 | App lock could lock you out forever | Found while setting up the emulator: with `appLock` on but no keychain item (passcode removed → iOS/Android delete `WHEN_PASSCODE_SET_THIS_DEVICE_ONLY` items; settings restored to a new phone), unlock always failed. `unlock()` now tells "cancelled" from "unavailable"; unavailable turns the lock off. Not a security hole: removing the passcode needs the passcode | Reproduced on the emulator with the phone's settings: opens, lock flag reset |
| 2026-12-25 | The index SQLite never used | Benchmarked every screen query at 10k rows with `EXPLAIN QUERY PLAN`. The app never runs `ANALYZE`, and without statistics SQLite picked the `deleted_at` index for *every* query: `IS NULL` matches ~95% of rows, so it was an index lookup per row. Replaced with a partial index `(local_date, occurred_at, id) WHERE deleted_at IS NULL`: the query's own condition matches, so it's chosen without statistics, and lists come out pre-sorted. Home "recent" 4.4 → 0.2 ms, and it no longer grows with the data | Plan-asserting test; numbers in 07-PERFORMANCE |
| 2026-12-25 | A quarter of the bundle was icons | Decoded the release source map per package: `lucide-react-native` was 2,219 modules / 3.3 MB of 12.7 MB, for 35 icons used (root import + no tree shaking in Metro). One `ui/icons.ts` with per-icon imports + an ESLint rule: JS −25%, APK −1.5 MB | Bundle re-measured |
| 2026-12-25 | Benchmarks lie when you measure batches apart | After the icon change, startup looked 35 ms *slower*; an interleaved A/B (A,B,A,B, 15 runs each) showed 532 vs 526 ms: no difference. The earlier gap was the phone drifting between batches. Unused icons were never executed (Metro `inlineRequires`), only shipped | Interleaved A/B on the phone |
| 2026-12-25 | Startup and frames, measured on a real phone | Release build on a Nord 2 (90 Hz): ~186 ms to first frame, ~0.5 s from process start to Home showing data (logcat `Start proc` → app's `[startup]` line). `gfxinfo`: steady scrolling 0% jank (p99 14 ms). Remaining: a chart-mount hitch and occasional single long frames on tab switch, recorded as a follow-up rather than guessed at | 07-PERFORMANCE |
| 2026-12-25 | iOS: "Failed to initialize recognizer" | The simulator's log showed Apple's local recognizer failing to load the en-IN model ("failed to parse json file" on the asset). We had asked for on-device recognition because `supportsOnDeviceRecognition` was true, but that only means the device *can*, not that the model is installed and loads; a real iPhone with a missing or half-downloaded model fails the same way. Now: if on-device fails before anything is heard, the same session switches to Apple's server recognition, replaying the audio captured so far (copied under a lock on the audio thread, kept only until on-device proves it works), and that locale skips on-device for the rest of the session. A task generation counter drops late callbacks from the failed task | Built on the simulator. Still fails there, for a reason no app can fix: the simulator's speech models (en-IN and en-US) are stored as Cryptex disk images (`…ASR_ASSISTANT_EN_IN…_Cryptex.dmg`) that only a real iPhone mounts, so Apple's recognizer can't load any model. iOS voice must be tested on a device |
