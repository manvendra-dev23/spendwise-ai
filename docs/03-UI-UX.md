# SpendWise AI — UI/UX Strategy

The goal is that it feels **fast, calm and a little magical**. The magic moment is speaking and watching a neat card appear. Everything else should stay out of the way.

---

## 1. Design principles
1. **One-tap capture.** The mic is always one tap away: a large floating button in the centre of the tab bar.
2. **Show, then confirm.** AI proposes, the user approves with one tap. Every field is editable as a chip.
3. **Never block.** No spinners that freeze the screen. Offline is a normal state, not an error.
4. **Numbers first.** Big, legible amounts in tabular (monospaced) digits; colour carries meaning (category colours, red only for over-budget).
5. **Motion with purpose.** Animations explain what changed (a new expense slides in, chart segments grow). Keep them 150–300ms.

## 2. Visual direction
- **Light by default**, with Dark and "System" in Settings (stored in MMKV; `Appearance.setColorScheme` keeps native pieces such as the keyboard and switches in step).
- Palette "Ledger" (`src/ui/theme/palette.ts`): warm paper background `#F6F5F1`, white surfaces, ink text `#1A1C1A`, one deep money-green accent `#1E6B4E` (`#4FB58A` on dark `#121412`). Amber only for warnings, red only for over-budget/destructive. Avoid the default "AI app" look: no indigo/purple accent, no glows or gradients, no emoji in the interface, sentence-case headings instead of uppercase labels.
- 12–15 **category colours** chosen to be distinguishable in a donut chart (check contrast and colour-blind safety).
- Type: **Inter** or **Plus Jakarta Sans**, bundled as asset files (`react-native.config.js` assets + `npx react-native-asset`); amounts with `fontVariant: ['tabular-nums']`.
- Rounded cards (radius 16–20), soft elevation, generous spacing (4/8pt grid).
- Icons: `lucide-react-native` line icons everywhere, including categories (`src/features/expenses/categoryVisuals.ts`: icon + a hue per theme, on a soft tint).
- Inspiration (study, don't copy): Cleo, Copilot Money, Spendee, CRED's polish, Apple Wallet.

**Tip:** sketch the 5 key screens in **Figma** (free) before coding. Use the community "iOS 18 / Material 3" kits. Optionally use AI design tools (v0, Figma AI, Galileo/Stitch) for first drafts, then refine them yourself.

## 3. Screens

| Screen | Key elements |
|---|---|
| **Onboarding** (3 slides) | Value prop → "Just say it" demo animation (Lottie) → currency + reminder time |
| **Mic permission priming** | Why we need the mic, what is sent to AI (only the transcript), "Allow" → OS dialog |
| **Home** | Greeting + month total (big), budget ring, mini donut of top categories, "Today" list, floating mic |
| **Voice capture (modal sheet)** | Hold-to-talk button with pulsing rings + live waveform (Skia), live transcript text, "Release to save" hint |
| **Confirmation card** | Amount (large), chips: category · merchant · date · payment; ✓ Save / ✎ Edit; multiple cards if several expenses |
| **Transactions** | Search, month switcher, filter chips by category, day-grouped FlashList, swipe actions |
| **Insights** | Donut by category, daily bars, month-over-month trend, "biggest spends", AI insight cards (stretch) |
| **Budgets** | Per-category progress bars, colour shifts at 80% / 100% |
| **Settings** | Currency, reminders, biometric lock, AI consent toggle, export CSV, delete data, privacy policy, version |

## 4. The voice interaction states (design every one)

```
idle → (press) → listening [pulsing + live text]
     → (release) → processing [shimmer card skeleton, < 1.5s target]
     → success   [card slides up + haptic]  → saved [toast + undo]
     → no speech / not an expense [gentle shake + "Try: 'Spent 200 on groceries'"]
     → permission denied [inline explainer + Open Settings]
     → offline [card from local parser + "AI will refine when online" badge]
```

## 5. Libraries for the UI
- `nativewind` (styling), `react-native-reanimated`, `react-native-gesture-handler`
- `@gorhom/bottom-sheet` (voice sheet, filters)
- `@shopify/flash-list` (lists), `victory-native` + `react-native-skia` 2.x (charts, progress ring, waveform)
- `lottie-react-native` (onboarding illustrations), `react-native-haptic-feedback`, `@react-native-community/blur`
- `sonner-native` or a custom toast for snackbars; `react-native-safe-area-context`, `react-native-screens`
- `react-native-svg` + `lucide-react-native` for icons

## 6. Accessibility (also a store-review and interview point)
- Every icon button has an `accessibilityLabel`; the mic has `accessibilityHint`.
- Manual entry is always available (voice must never be the *only* way in).
- Support font scaling; test at the largest Dynamic Type size.
- Contrast ≥ 4.5:1 for text; don't rely on colour alone (add icons and labels on charts).
- Respect "Reduce Motion" (`AccessibilityInfo.isReduceMotionEnabled` / Reanimated `useReducedMotion`).

## 7. Store screenshots = marketing
Plan 5–6 screenshots that tell a story with captions: **"Just say it" → "AI sorts it" → "See where money goes" → "Works offline" → "Private by default"**. Tools: Figma templates, `screenshots.pro`, or AppMockUp (free tiers).
