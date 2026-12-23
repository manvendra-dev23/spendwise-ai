# SpendWise AI 🎙️💸

**Voice-first expense & finance tracker.** Tap the mic, say *"Spent 450 rupees on lunch at Swiggy"*, and SpendWise turns it into text, uses AI to categorise it, saves it on your phone and updates your spending charts, even when you're offline.

> Status: 🏗️ Phase 0 done (project foundations). See the roadmap.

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

### Troubleshooting

- **Red screen / "500" / "Unable to resolve module …"**: Metro is serving stale config. Run only **one** Metro, and restart it with `pnpm start --reset-cache` after any change to `babel.config.js` or `metro.config.js`. If `pnpm android` ever offers port 8082 because 8081 is busy, say no: stop the old Metro instead (`lsof -ti tcp:8081,tcp:8082 | xargs kill`).
- **Physical Android phone can't reach Metro**: `adb reverse tcp:8081 tcp:8081` (the CLI normally does this for you).
- **iOS build fails after adding a library**: `pnpm pods`, then rebuild.

| Workspace | What |
|---|---|
| `apps/mobile` | React Native CLI app (`com.spendwiseai.app`) |
| `packages/shared` | Zod schemas + categories shared by the app and (later) the API |
| `apps/api` | Cloudflare Worker AI proxy — Phase 2 |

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
