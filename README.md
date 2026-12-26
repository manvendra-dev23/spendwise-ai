# SpendWise AI 🎙️💸

**Voice-first expense & finance tracker.** Tap the mic, say *"Spent 450 rupees on lunch at Swiggy"*, and SpendWise turns it into text, uses AI to categorise it, saves it on your phone and updates your spending charts, even when you're offline.

> Status: 🎙️ Phase 2 done: offline expense tracking + voice capture with AI parsing. See the [roadmap](docs/02-ROADMAP.md).

## Getting started

Requirements: Node ≥ 22, pnpm, Xcode + CocoaPods (`brew install cocoapods`), Android Studio + JDK 17.

```bash
pnpm install       # installs every workspace (deps are hoisted to ./node_modules)
pnpm pods          # iOS native dependencies
pnpm start         # Metro bundler — keep it running
pnpm ios           # iPhone simulator (or open apps/mobile/ios/SpendWiseAI.xcworkspace)
pnpm android       # Android emulator / USB device

pnpm lint && pnpm typecheck && pnpm test
```

### End-to-end tests (Maestro)

Five flows in `apps/mobile/.maestro/` cover the critical paths: onboarding + AI consent, add/edit/delete/undo by typing (and that data survives a restart), budgets, CSV export + Delete all data, and refusing the microphone.

```bash
brew install mobile-dev-inc/tap/maestro         # once
emulator -avd <your AVD> &                      # an Android emulator, not your phone
pnpm e2e                                        # release build → install → all flows (~3.5 min)
E2E_SKIP_BUILD=1 pnpm e2e .maestro/budgets.yaml # one flow, reuse the last build
```

Every flow wipes the app's data first, so `pnpm e2e` refuses physical phones. Failures leave screenshots and the view hierarchy in `~/.maestro/tests/`.

### AI backend (Cloudflare Worker, `apps/api`)

The app never holds an LLM key: it calls our Worker, which calls Gemini.

```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars   # then fill in:
#   GEMINI_API_KEY  free key from https://aistudio.google.com/apikey
#   JWT_SECRET      e.g. `openssl rand -base64 48`
pnpm api:dev        # Worker on http://localhost:8787 (dev builds of the app call this)
pnpm api:reverse    # physical Android phone only: forwards the phone's :8787 to your Mac
pnpm eval           # accuracy + latency on 58 test sentences (reads the key from .dev.vars)

# Deploy (free Workers plan):
cd apps/api && npx wrangler login
npx wrangler secret put GEMINI_API_KEY && npx wrangler secret put JWT_SECRET
pnpm api:deploy     # then put the printed URL in apps/mobile/src/config.ts (PROD_API_URL)
```

Without the Worker (or offline) voice still works: a simple on-device parser fills the review card and flags it for checking.

### Troubleshooting

- **Red screen / "500" / "Unable to resolve module …"**: Metro is serving stale config. Run only **one** Metro, and restart it with `pnpm start --reset-cache` after any change to `babel.config.js` or `metro.config.js`. If `pnpm android` ever offers port 8082 because 8081 is busy, say no: stop the old Metro instead (`lsof -ti tcp:8081,tcp:8082 | xargs kill`).
- **Physical Android phone can't reach Metro**: `adb reverse tcp:8081 tcp:8081` (the CLI normally does this for you).
- **iOS build fails after adding a library**: `pnpm pods`, then rebuild.
- **Voice says "Couldn't understand…" on a phone**: is `pnpm api:dev` running, and (Android) did you run `pnpm api:reverse`?
- **Native code changed** (anything in `ios/`, `android/`, or `src/specs/`): `pnpm pods`, then `pnpm ios` / `pnpm android` again; a Metro reload isn't enough.

| Workspace | What |
|---|---|
| `apps/mobile` | React Native CLI app (`com.spendwiseai.app`) |
| `packages/shared` | Zod schemas + categories shared by the app and the API |
| `apps/api` | Cloudflare Worker (Hono) AI proxy: device tokens, rate limits, Gemini parsing, eval |

## Tech stack
React Native CLI (TypeScript, New Architecture) · React Navigation · on-device speech recognition (custom Turbo Module) + Whisper fallback · Gemini structured JSON output · SQLite (op-sqlite + Drizzle) + MMKV · TanStack Query · Zustand · Victory Native XL / Skia · Reanimated · NativeWind · Cloudflare Workers (Hono) · Zod · Sentry · Fastlane

## Planning docs
| Doc | What's inside |
|---|---|
| [01 – Architecture](docs/01-ARCHITECTURE.md) | Tech decisions, diagrams, data model, offline-first, API & LLM design, native OS integration, costs |
| [02 – Roadmap](docs/02-ROADMAP.md) | Phase-by-phase build plan with checklists |
| [03 – UI/UX](docs/03-UI-UX.md) | Design direction, screens, voice interaction states, accessibility |
| [04 – Interview Prep](docs/04-INTERVIEW-PREP.md) | Pitch, STAR stories, Q&A by topic, concepts checklist, build log |
| [05 – Release](docs/05-RELEASE.md) | Play Store & App Store requirements, signing, Gradle/Xcode/Fastlane release flow, common rejections |
| [06 – AI Tools](docs/06-AI-TOOLS.md) | How AI tools are used during development + usage log |
| [07 – Performance](docs/07-PERFORMANCE.md) | Measured startup, query, frame and size numbers (release build, real phone) + method |
