# SpendWise AI — Using AI Tools (in the product *and* while building it)

There are two separate topics here. Keep them apart in interviews:
1. **AI inside the product:** speech-to-text plus LLM parsing (see [01-ARCHITECTURE.md §9](01-ARCHITECTURE.md#9-llm-integration)).
2. **AI tools in your workflow:** Claude Code, Copilot, Cursor, design tools. That's what this file covers.

---

## 1. Where AI tools help most on this project

| Task | Tool usage | You still own |
|---|---|---|
| Scaffolding (RN CLI setup, navigation, Worker, Drizzle schema) | Let the assistant generate the boilerplate | Read every file; be able to explain the config |
| Writing tests | Generate table-driven cases for the local parser and money utils | Choose the edge cases; check that the tests actually fail when they should |
| Test data | Generate 100 varied utterances (Hinglish, typos, multiple items) for the eval set | Label the expected outputs **yourself** and spot-check them |
| Prompt engineering | Iterate on the parsing prompt against the eval set | Decide the trade-offs; record accuracy per version |
| Debugging native build errors | Paste Gradle/Xcode logs for diagnosis | Understand the root cause before applying the fix |
| Code review | Ask for a review of a diff (bugs, performance, security) | Accept or reject each suggestion |
| UI drafts | Figma AI / v0 / Stitch for first layouts; AI for colour palettes | Final design decisions and consistency |
| Store copy & privacy policy draft | Draft the descriptions and the policy | Make sure the policy matches what the app **really** does |
| Docs | This planning set, README, ADRs | Keep them accurate |

## 2. Rules for using AI tools well
1. **Never commit code you can't explain.** Interviewers will ask "why did you do it this way?" about any line.
2. **Small steps.** Ask for one feature or file at a time and run it before moving on.
3. **Give context.** Keep a `CLAUDE.md` at the repo root (conventions, stack, folder rules) so suggestions fit the architecture.
4. **Check APIs against the docs.** React Native's native templates, Reanimated and Victory Native change fast, and AI often suggests old-architecture native module code (`RCTBridgeModule`) instead of Turbo Modules, so AI may suggest outdated APIs. Cross-check with the official docs.
5. **Tests are the safety net.** Have the AI write tests, and read them as carefully as the code.
6. **Never paste secrets** (API keys, keystores) into any AI tool.
7. **Log it.** Keep the table below. It becomes a great interview answer.

## 3. How to talk about it in interviews
Companies now *expect* you to use AI tools well. Present it as a skill, not something you hide:

> "I used Claude Code for scaffolding, test generation and debugging native build errors, which roughly __× sped up the boring parts. I made the architecture decisions myself, labelled the eval dataset by hand, and reviewed every change. For example, the assistant suggested storing amounts as floats, and I rejected that because of floating-point rounding. I store integer paise instead."

Have **one concrete example** each of: AI saving you time, AI being wrong and you catching it, and you using AI to learn a concept faster.

## 4. AI usage log

| Date | Task | Tool | What worked | What I had to fix / learned |
|---|---|---|---|---|
| | | | | |
