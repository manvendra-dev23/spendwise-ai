# CLAUDE.md — SpendWise AI

Voice-first expense tracker. The full plan is in `docs/` (start with docs/01-ARCHITECTURE.md and docs/02-ROADMAP.md).

## Stack
React Native **CLI** (no Expo; latest stable RN, New Architecture, Hermes) · TypeScript strict · React Navigation 7 · NativeWind · Reanimated · op-sqlite + Drizzle (reads via TanStack Query; writes invalidate keys) · MMKV · react-native-keychain · react-native-permissions · react-native-config · Zustand · Zod · Victory Native XL (Skia) · FlashList · Notifee · Fastlane. Native modules are Turbo Modules (TS spec + Codegen), never old bridge `RCTBridgeModule`. Backend: Cloudflare Worker + Hono in `apps/api`. Shared Zod schemas in `packages/shared`. pnpm workspaces.

## Layout & commands
- App ID: `com.spendwiseai.app` (both platforms). RN 0.89, React Navigation 7 classic API with typed param lists in `src/navigation/types.ts`.
- pnpm `nodeLinker: hoisted`: all deps live in the ROOT `node_modules`; Android Gradle paths point there (`android/settings.gradle`, `android/app/build.gradle`).
- From the repo root: `pnpm start | ios | android | pods | lint | typecheck | test`.
- Styling: NativeWind classNames with colour tokens (`bg-background`, `text-muted`, `bg-primary`…) from `src/ui/theme/palette.ts`; use `useTheme().palette` where a JS colour is needed (icons, navigation).
- Tests: Jest in `apps/mobile`, Vitest in `packages/shared`. Repository tests use `createTestDatabase()` (sql.js, real SQLite, migrated + seeded).
- DB: schema in `src/db/schema.ts` → `pnpm --filter @spendwise/mobile db:generate` → commit the new migration in `src/db/migrations/`. Drizzle talks to op-sqlite via `sqlite-proxy` (`src/db/createDatabase.ts`); don't switch to `drizzle-orm/op-sqlite` (incompatible with op-sqlite v19).
- Month/day queries filter on `local_date` (YYYY-MM-DD, user's local day), not `occurred_at`.
- Data access in components goes through the TanStack Query hooks in `src/features/expenses/hooks.ts`.

## Conventions
- Money is always an integer in minor units (`amount_minor`); never floats. Format only at display time via `src/lib/money.ts`.
- Dates are stored as ISO UTC + `tz`; use `src/lib/dates.ts`.
- IDs: UUID v7 generated on the device.
- Only repositories (`src/features/*/repository.ts`) touch the DB; only `src/services/api` touches the network.
- Screens in `src/screens/` stay thin; logic lives in `src/features/*`; navigation in `src/navigation/`.
- Validate every network response and every LLM output with the Zod schemas from `packages/shared`.
- Never put provider API keys in the mobile app or in `.env` files (react-native-config values ship in the binary).
- Never commit keystores, `gradle.properties` with passwords, or `.env.production` secrets.
- After adding a library with native code: `pnpm pods` (runs `pod install`; CocoaPods comes from Homebrew, not the Gemfile/system Ruby), and rebuild both platforms. Edit Info.plist / AndroidManifest directly for permissions. iOS uses CocoaPods, not Swift Package Manager.
- Changing `babel.config.js` or `metro.config.js` needs `pnpm start --reset-cache`.
- Soft delete (`deleted_at`), never hard delete expenses.
- Prefer small, reviewable changes; add or adjust tests with every logic change.
- The user is preparing to explain this project in interviews: explain non-obvious decisions briefly and record significant ones in docs/04-INTERVIEW-PREP.md §6 (build log) when asked.
