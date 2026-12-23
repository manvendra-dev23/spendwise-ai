# SpendWise AI 🎙️💸

**Voice-first expense & finance tracker.** Tap the mic, say *"Spent 450 rupees on lunch at Swiggy"*, and SpendWise turns it into text, uses AI to categorise it, saves it on your phone and updates your spending charts, even when you're offline.

> Status: 🧭 Planning. See the roadmap.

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
