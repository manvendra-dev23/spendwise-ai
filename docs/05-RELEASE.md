# SpendWise AI — Releasing to Google Play & the App Store

> Store rules change often. Before each submission, re-check the official Google Play Policy Center and Apple's App Review Guidelines.

---

## 1. Accounts & one-time setup

| | Google Play | Apple App Store |
|---|---|---|
| Account | Play Console developer account | Apple Developer Program |
| Cost | **$25 one-time** | **$99 / year** |
| Verification | Government ID (personal) or D-U-N-S number (organisation); can take a few days | Apple ID with 2FA; individual enrolment usually takes 1–2 days |
| Machine | Any OS | **A Mac with Xcode** is required to build iOS with the CLI (you have one) |
| Build | `cd android && ./gradlew bundleRelease` → `app-release.aab` | Xcode → Product → **Archive** (scheme set to Release) → `.ipa` (needs your Mac) |
| Upload | Play Console web upload, or Fastlane `supply` (needs a Google service-account JSON key) | Xcode Organizer → Distribute App, or Fastlane `pilot`/`deliver` (App Store Connect API key) |
| Signing | **You create the upload keystore** with `keytool`; Google holds the real app-signing key (Play App Signing). **Back up the keystore + passwords**: losing them means a key-reset request to Google | Xcode "Automatically manage signing" creates certificates and profiles. Later, Fastlane `match` can keep them in a private git repo |
| Beta testing | Internal → Closed → Open testing tracks | TestFlight (internal: instant; external: short beta review) |

**Personal account rule on Play:** accounts created after Nov 2023 must run a **closed test with ≥ 12 opted-in testers for ≥ 14 consecutive days** before applying for production. Recruit testers early (friends, college groups, LinkedIn, Reddit r/AndroidClosedTesting-style communities), and ask them to actually open the app on several days.

---

## 2. Things you must prepare

### Both stores
- [ ] App name (check that it isn't already taken or trademarked; "SpendWise" may exist, so consider a unique name like "SpendWise AI – Voice Expense")
- [ ] App icon 1024×1024 (no transparency on iOS), splash screen
- [x] **Privacy policy URL**: `site/privacy.html` → https://manvendra-dev23.github.io/spendwise-ai/privacy.html (support page: `site/index.html`). Covers the microphone, speech recognition, transcripts sent to Gemini (with Google's free-tier data use), Sentry, local storage, deletion and contact. In-app: Settings → About
- [ ] **Developer name in the policy:** `site/privacy.html` ("Who we are") says "an independent developer". Once the Play Console developer name is chosen, put the same name there (Play checks that the policy names the developer in the listing)
- [ ] **Gemini free tier and regions:** Google's Gemini API terms allow only *paid* services for apps offered in the **EEA, Switzerland and the UK**. While on the free key, exclude those countries in Play Console (Production → Countries/regions) and App Store Connect (Pricing and Availability), or move the Worker to a paid Gemini key first (then update `site/privacy.html` §3 and the onboarding consent text, which describe free-tier data use)
- [ ] Support URL: https://manvendra-dev23.github.io/spendwise-ai/ (live once the contact email is filled in)
- [ ] Screenshots (see below), short + long description, keywords, category = **Finance**
- [ ] Content/age rating questionnaire
- [ ] Demo video (optional, recommended)
- [ ] If you have accounts: **in-app account deletion** (required by both stores) and a demo login for reviewers

### Google Play specifics
- [ ] **Data safety form:** declare audio/voice data (processed, sent to a third party for transcription/parsing, not stored long-term), financial info (stored on device), crash logs, encryption in transit = yes, deletion = yes
- [ ] **Financial features declaration** (App content section): declare it's a personal budgeting tool and doesn't offer loans, banking or crypto
- [ ] Target API level: `targetSdkVersion` in `android/build.gradle` must meet Play's current minimum (staying on a recent RN version handles this)
- [ ] 16 KB memory page support (required for apps targeting Android 15+): recent RN versions and libraries support it, but check any native libraries you add
- [ ] Feature graphic 1024×500; phone screenshots (min 2; 1080×1920 or similar)
- [ ] Ads declaration (No), government app (No), news app (No)
- [ ] Don't request permissions you don't use. Libraries can merge extra permissions into the final manifest: check Android Studio's "Merged Manifest" tab and remove extras with `<uses-permission android:name="..." tools:node="remove" />`

### Apple specifics
- [ ] Bundle ID, app record in App Store Connect
- [ ] **Usage descriptions** in `ios/SpendWiseAI/Info.plist`:
  - `NSMicrophoneUsageDescription`: "SpendWise uses the microphone so you can add expenses by speaking."
  - `NSSpeechRecognitionUsageDescription`: "Your speech is converted to text to create the expense you describe."
  - `NSFaceIDUsageDescription` (if using biometric lock)
- [ ] **Privacy nutrition labels** (App Privacy section) matching what the privacy policy says
- [ ] **Privacy manifest** (`ios/SpendWiseAI/PrivacyInfo.xcprivacy`, included in the RN template): add required-reason API entries for anything your code or libraries use (UserDefaults, file timestamps, etc.). Libraries ship their own, but check that each one does
- [ ] `ITSAppUsesNonExemptEncryption` = `NO` in Info.plist (only standard HTTPS), so you skip the export-compliance question each build
- [ ] Screenshots: 6.9" iPhone set required (6.5" optional). In Xcode, set Supported Destinations to **iPhone only** unless you design for iPad, otherwise iPad screenshots become required
- [ ] **AI disclosure:** Apple's guidelines (5.1.2) require clearly telling users and getting permission before sharing personal data with third-party AI. Your consent screen covers this; mention it in the review notes
- [ ] App Review notes: explain the voice feature and that it needs a real device + microphone; give example phrases

---

## 2b. Crash reporting (Sentry): what it collects

Code: `apps/mobile/src/services/crashReporting.ts`. Release builds only; Settings → Privacy → "Send crash reports" (on by default) starts/stops the SDK.

| Sent | Not sent |
|---|---|
| Error type, message and stack trace (JS and native) | Expenses, amounts, merchants, notes, transcripts |
| Device model, OS version, app version/build, free memory/storage | Name, email, account (there are no accounts) |
| Anonymous install ID + session start/end (crash-free rate) | IP address (see project setting below), screenshots, view hierarchy |
| Breadcrumbs: app lifecycle (foreground/background), system events (connectivity, battery), network requests (URL without query string) | Console logs, taps, performance traces, session replay |

**Sentry project settings** (Settings → Security & Privacy): turn on **Prevent Storing of IP Addresses**; keep **Data Scrubber** and **Use Default Scrubbers** on.

For the store forms this is: *Crash logs* and *Diagnostics* (Play), *Crash Data* and *Other Diagnostic Data* (Apple); collected, not linked to the user, not used for tracking, user can opt out.

**Readable stack traces (build-time uploads).** Release builds upload what Sentry needs to turn minified/obfuscated frames back into file + line:

| Platform | Uploaded | By |
|---|---|---|
| Both | JS source map (matched by debug ID, added by `withSentryConfig` in `metro.config.js`) | Android: `sentry.gradle`; iOS: `ios/scripts/bundle-react-native.sh` |
| Android | R8 mapping (`mapping.txt`) | Sentry Android Gradle Plugin (`android/app/build.gradle`) |
| iOS | dSYMs | Xcode phase "Upload Debug Symbols to Sentry" |

They run only when the build machine has a Sentry auth token; otherwise the build succeeds and prints that it skipped them. Debug builds never upload. One-time setup on your Mac:

1. Sentry → **Settings → Developer Settings → Organization Tokens** → *Create New Token* (name it e.g. `spendwise-builds`). Copy it once: Sentry won't show it again.
2. Save it **outside the repo**, readable only by you:
   ```bash
   printf '[auth]\ntoken=%s\n' "$(pbpaste)" > ~/.sentryclirc && chmod 600 ~/.sentryclirc
   ```
   (Xcode builds started from the Xcode app don't see shell variables, so `~/.sentryclirc` is the reliable place; `SENTRY_AUTH_TOKEN` works for terminal/CI builds.)
3. Org and project slugs are in `android/sentry.properties` and `ios/sentry.properties` (not secret).
4. Check: `cd apps/mobile/android && ./gradlew assembleRelease`, then in Sentry → Project Settings → **Source Maps** (and **Debug Files** for the R8 mapping / dSYMs) a new upload appears.

## 3. Build & release flow (React Native CLI)

### Android, one-time setup
```bash
# 1. Create the upload keystore OUTSIDE the repo (keytool asks for a password,
#    your name, etc.; use one password for both store and key)
mkdir -p ~/keys && keytool -genkeypair -v -storetype PKCS12 \
  -keystore ~/keys/spendwise-upload.keystore \
  -alias spendwise-upload -keyalg RSA -keysize 2048 -validity 10000

# 2. Add these lines to ~/.gradle/gradle.properties (your home folder, NOT the repo's android/gradle.properties):
#    SPENDWISE_UPLOAD_STORE_FILE=/Users/<you>/keys/spendwise-upload.keystore
#    SPENDWISE_UPLOAD_KEY_ALIAS=spendwise-upload
#    SPENDWISE_UPLOAD_STORE_PASSWORD=...
#    SPENDWISE_UPLOAD_KEY_PASSWORD=...
chmod 600 ~/.gradle/gradle.properties

# 3. Back up the .keystore file AND both passwords in a password manager now.

# 4. Check: the certificate in the bundle must be yours, not "Android Debug"
cd apps/mobile/android && ./gradlew bundleRelease
keytool -printcert -jarfile app/build/outputs/bundle/release/app-release.aab | grep Owner
```
`android/app/build.gradle` already has the `release` signing config: it uses the upload key when all four properties are set. Without them, `assembleRelease` / `run-android --mode release` fall back to the debug key (fine for testing on your phone), and `bundleRelease` stops with an error that names the missing properties, because Play rejects debug-signed bundles.

On the first upload, keep **Play App Signing** on (the default): Google keeps the key that signs what users install, and your upload key can be reset through support if it is lost.

**Permissions in the final manifest** (checked in the release merged manifest; all expected): `RECORD_AUDIO` (voice), `INTERNET` + `ACCESS_NETWORK_STATE` + `ACCESS_WIFI_STATE` (API, NetInfo for the outbox), `POST_NOTIFICATIONS` + `RECEIVE_BOOT_COMPLETED` + `WAKE_LOCK` + `FOREGROUND_SERVICE` (notify-kit / WorkManager: reminder survives reboots), `USE_BIOMETRIC` + `USE_FINGERPRINT` (app lock), `VIBRATE` (haptics). No typed `FOREGROUND_SERVICE_*` permission, so Play's foreground-service declaration doesn't apply. Re-check after adding a native library: `app/build/outputs/logs/manifest-merger-release-report.txt` says which library added what.

### Android, every release
```bash
cd apps/mobile/android
./gradlew bundleRelease           # → app/build/outputs/bundle/release/app-release.aab
./gradlew assembleRelease         # → APK for GitHub Releases / sideloading / testing
# test the release build on a real phone before uploading:
npx react-native run-android --mode release
```

### iOS, every release
1. Bump the version and build number (below).
2. Xcode → select "Any iOS Device (arm64)" → Product → **Archive**.
3. Organizer → **Distribute App** → App Store Connect → upload → it appears in TestFlight after processing.
4. App Store Connect → choose the build → fill in the listing → **Submit for Review**.

### Fastlane (set up in Phase 6)
Lanes live in `apps/mobile/fastlane/Fastfile`; run them from the repo root with `pnpm fastlane …`.

| Command | What it does |
|---|---|
| `pnpm bump patch` (or `minor`, `major`, `build`, `1.4.0`) | Sets the version in `build.gradle`, the Xcode project and `config.ts` at once; the build number goes up on every bump |
| `pnpm bump` | Shows the current version; fails if the three files disagree (a unit test checks that too) |
| `pnpm fastlane android build` | Signed release AAB (upload key), nothing uploaded |
| `pnpm fastlane android beta` | Refuses uncommitted changes and a versionCode Play has already seen, builds, uploads to **internal testing** |
| `pnpm fastlane android beta track:alpha` | Same, straight to closed testing (`alpha`); `beta` = open testing |
| `pnpm fastlane android promote to:alpha` | Moves the newest internal build to closed testing without rebuilding |
| `pnpm fastlane ios beta` | Archive + TestFlight upload (written, not run yet: needs the Apple account) |

Production is deliberately not a lane: promote to production in Play Console, where the staged rollout percentage is set. Release builds upload Sentry source maps / R8 mapping / dSYMs on their own (see §2b); `SENTRY_DISABLE_AUTO_UPLOAD=true` skips that for a test build.

**One-time setup**
```bash
cd apps/mobile && bundle install     # Fastlane 2.243 into apps/mobile/vendor/bundle (gitignored)
```
- **Play service account** (after the developer account and the app exist in Play Console):
  1. Google Cloud console → new project (e.g. `spendwise-release`) → enable the **Google Play Android Developer API**.
  2. IAM & Admin → Service accounts → create one (no Cloud roles needed) → Keys → **Add key → JSON**.
  3. Save it as `~/keys/spendwise-play-service-account.json`, then `chmod 600` it. It's a password: never in the repo (`.gitignore` also blocks `google-play-service-account*.json`). Another path: `SPENDWISE_PLAY_JSON_KEY=/path/key.json`.
  4. Play Console → Users and permissions → **Invite new users** → the service account's email → app permissions for SpendWise AI: *Release apps to testing tracks* (add *Release to production* only if you ever want the API to do it).
  5. Check it: `cd apps/mobile && bundle exec fastlane run validate_play_store_json_key`.
- **First upload by hand:** Play's API can't create an app or its first release. Create the app in Play Console, upload the first AAB from `pnpm fastlane android build` to Internal testing in the browser, and finish the app setup there. Until the app has passed its first review it's a *draft app* and the API only accepts draft releases: use `pnpm fastlane android beta status:draft` and press **Roll out** in Play Console.
- **App Store Connect API key** (once the Apple account exists): Users and Access → Integrations → App Store Connect API → generate a key with the *App Manager* role → download the `.p8` (only possible once) to `~/keys/`, then export `SPENDWISE_ASC_KEY_ID`, `SPENDWISE_ASC_ISSUER_ID` and `SPENDWISE_ASC_KEY_PATH` (e.g. in `~/.zshrc`). Expect to adjust the signing settings on the first run.

**A release, step by step**
1. `pnpm bump patch` (or `minor` / `build`) → commit the three files → `git tag v1.0.1`.
2. `pnpm fastlane android build`, then install that version on a real phone (`pnpm e2e` covers the emulator side).
3. `pnpm fastlane android beta` → internal testers get it in minutes; `promote to:alpha` when it's good.

**Versioning:**
- Android: `versionName` (user-facing, e.g. 1.2.0) and `versionCode` (integer that **must increase** with every upload) in `android/app/build.gradle`.
- iOS: `MARKETING_VERSION` (1.2.0) and `CURRENT_PROJECT_VERSION` (build number, must increase) in Xcode build settings.
- Both, plus `appVersion` / `appBuild` in `src/config.ts` (Settings → About shows "SpendWise AI 1.0 (1)"), are set together by `pnpm bump`. One build number for both stores keeps a Sentry release (`com.spendwiseai.app@1.0+1`) the same build everywhere.

**OTA updates:** none in v1. Every fix goes through a store build (Play reviews usually take hours to a day; Apple ~1 day). If you add OTA later (self-hosted hot-updater, or EAS Update, which also works in CLI apps), remember: it can only change JS and assets, never native code or permissions, and it must not change the app's core purpose.

---

## 3b. Low-cost path (until you're ready to pay)
- **Android, free:** release APK on **GitHub Releases**; Samsung Galaxy Store (free seller account). Pay Google's $25 around Week 9 to leave time for the 14-day closed test.
- **iOS, free:** Simulator + your own iPhone via Xcode Personal Team (7-day expiry). Pay Apple's $99 only when the app is finished; it's billed yearly. TestFlight and the App Store both need the paid account.

---

## 4. Common problems & how to avoid them

| Problem | Why it happens | Fix |
|---|---|---|
| Can't publish on Play after finishing the app | 12-testers × 14-days rule | Start the closed test in Phase 6, not at the end |
| Apple rejection **5.1.1**: vague purpose strings | "Needs microphone" is too vague | Specific, user-benefit wording (see above) |
| Apple rejection **4.2**: minimum functionality | App looks like a thin wrapper | Polished UI, offline mode, charts, budgets: real utility |
| Apple rejection **2.1**: crashes / can't test | Reviewer has no network or denies the mic | Graceful denied-permission state, manual entry always works, review notes |
| Apple rejection **5.1.2**: AI data sharing not disclosed | Transcript goes to Gemini | Consent screen + privacy policy + nutrition labels |
| Play **Data safety mismatch** | Form doesn't match the SDKs' real behaviour (Sentry etc.) | Audit every SDK's data collection |
| Play rejects for permissions | Unused permissions in the manifest | `blockedPermissions`, review the merged manifest |
| iOS build fails after adding a native lib | Pods out of date, or the `.xcodeproj` was opened instead of `.xcworkspace` | `cd ios && bundle exec pod install`; if still broken: `pod deintegrate && pod install`, clean the build folder, delete DerivedData |
| Android build fails after adding a lib | Gradle/JDK version mismatch, stale cache | Use JDK 17, `./gradlew clean`, check the library's minimum RN version |
| Release build crashes but debug works | R8/ProGuard stripped classes, or a missing JS bundle | Add the library's keep rules; always test `--mode release` builds on a device before uploading |
| Archive greyed out / signing errors | No team selected, wrong bundle ID, simulator selected as destination | Choose "Any iOS Device", set your team, match the bundle ID in App Store Connect |
| "Keystore lost" | Upload key not backed up | Keep it in a password manager; Play App Signing allows an upload-key reset through support |
| Secrets leaked in the repo | keystore or `gradle.properties` committed | `.gitignore` them; keep passwords in `~/.gradle/gradle.properties` |
| Reviewers in the US can't parse "rupees" | Locale defaults | Currency picker; examples in review notes |
| Free-tier AI quota exhausted on launch day | Spike in usage | Per-device caps, local fallback, alerting; switch to a paid tier if needed |
| Name taken / trademark complaint | Generic names | Search both stores + a trademark database first |

---

## 5. Launch-day checklist
- [ ] Production Worker deployed, secrets set, rate limits on, provider budget alerts on
- [ ] Sentry release + JS source maps + iOS dSYMs / Android mapping file uploaded (the Sentry wizard adds the build steps)
- [ ] Staged rollout on Play (20% → 50% → 100%); phased release on iOS
- [ ] Crash-free rate monitored for 48h
- [ ] Store links + demo GIF added to the README, resume, LinkedIn and portfolio
