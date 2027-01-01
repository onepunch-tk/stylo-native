# Step 0: example-app-scaffold

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-002.md](/docs/adr/ADR-002.md)
- [docs/adr/ADR-011.md](/docs/adr/ADR-011.md)
- [docs/adr/ADR-010.md](/docs/adr/ADR-010.md)
- [docs/adr/ADR-015.md](/docs/adr/ADR-015.md)
- [packages/stylo-native/README.md](/packages/stylo-native/README.md)
- [apps/benchmark/src/theme.ts](/apps/benchmark/src/theme.ts)
- [apps/benchmark/package.json](/apps/benchmark/package.json)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Create the Expo Router-based example app `apps/example` with the stylo-native theme skeleton (augmentation, `defineThemes`, root `ThemeProvider`, Appearance tracking), a screen shell, and Jest setup. The screen bodies are filled in the next step.

1. Create: `npx create-expo-app@latest apps/example` (default template = Expo Router; verify SDK 57 in `package.json`). `package.json`: `name: "example"`, `private: true`, dependency `"stylo-native": "workspace:*"`, scripts `tsc: "tsc"`, `test: "jest"`. `corepack yarn install`. The library reads `lib/`, so first run `corepack yarn workspace stylo-native build`.
2. Theme: `apps/example/src/theme.ts` — `interface AppTheme { colors: { bg, card, text, accent, ... }; space: {...}; radius: {...} }`, `declare module 'stylo-native' { interface StyloTheme extends AppTheme {} }`, `export const light: AppTheme`, `export const dark: AppTheme`, `export const { handles, store } = defineThemes({ light, dark }, 'light')` (once per app, module scope).
3. Root layout `app/_layout.tsx`: wrap everything in `<ThemeProvider store={store}>`, and in `useEffect` call `Appearance.addChangeListener(({ colorScheme }) => store.set(colorScheme === 'dark' ? 'dark' : 'light'))` (remove in cleanup). Also call `store.set` once for the initial value using `Appearance.getColorScheme()` (inside the effect, not during render).
4. Screen shell: on a tab or list screen, list links to the following 8 routes (each route file is a placeholder with only a title): `static`, `themed`, `variants`, `theme-switch`, `user-theme`, `dynamic-color`, `class-component`, `migration`; and `modal-check` (for verifying theme switching over an overlay screen). One idiom per screen principle.
5. Test setup: `jest-expo` preset + `@testing-library/react-native` (`npx expo install jest jest-expo @testing-library/react-native @types/jest --dev` or yarn add -D), set `preset: 'jest-expo'` in `jest.config.js`, and ensure `stylo-native` is excluded from transformation in `transformIgnorePatterns` (the library's `lib/` is already transformed JS). One sample test (root layout renders and `store.initial` is light).
6. Verify: `npx expo-doctor`, `npx expo export --platform ios --platform web` (release bundle), then `dist/` must contain no `[stylo]` string (dev messages are removed from the release bundle). `dist/` is already in `.gitignore`.
7. Add a line for `apps/example/` to the root `AGENTS.md` layout and a line for running the example app (`cd apps/example && npx expo start`) to the command table.

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- Verify that Metro resolves the workspace `stylo-native` (symlink, `exports`'s `react-native` condition → `lib/module`).
- The `expo export` web bundle goes through the Metro path where `__DEV__` is defined, so no define configuration is needed — but remaining dev messages mean DCE failed, so verify with a `dist/` grep.
- Register and unregister the Appearance listener in an effect, and do the initial sync inside the effect too.
- Verify in jest-expo that `stylo-native` resolves to `lib/commonjs` (require condition) and that `__DEV__` is defined by the preset.

## Acceptance Criteria

```bash
corepack yarn install && corepack yarn workspace example tsc --noEmit && cd apps/example && npx expo-doctor && npx expo export --platform ios --platform web && ! grep -rl "\[stylo\]" dist/
```

## Verification Procedure

1. Run the AC command above.
2. Update this step's status in `index.json` yourself according to the result:
   - AC passes → `"status": "completed"`, and in `"summary"` write a concise summary of the artifacts the next step needs to continue (key files/modules created or modified, main interfaces/signatures exposed, design decisions/constraints the next step must follow). Focus on artifacts, not a narrative of the process.
   - Still failing after 3 fix attempts → `"status": "error"`, with the specific error in `"error_message"`
   - User intervention needed (API key, auth, manual setup, etc.) → record `"status": "blocked"` and `"blocked_reason"`, then stop immediately

Note: status/summary/error_message/blocked_reason are recorded by the work session. Timestamps (started_at/completed_at/failed_at/blocked_at) are recorded by the runner, so do not add them yourself.

## Prohibitions

- Do not add computation or allocation to the hot path (themed `useStyles` entry, `resolveStyles`, variant calls). Reason: priority 1 runtime perf / 2 allocation and ADR-007's release hot path computation budget.
- Do not write performance numbers (ms/ns/bytes/multiples) in docs, comments, README, or commit messages. Reason: ADR-013's numeric prohibition discipline. Numbers go only in the JSON·summary.md under `apps/benchmark/results/` together with the regime tag.
- Do not relitigate or change decisions D1~D83 or ADR-001~ADR-016. Reason: decisions are frozen. If a new decision is needed, leave this step's status as `blocked` and write the question in `blocked_reason` for the user.
- Do not change the library (`packages/stylo-native/src`). Reason: the example app must use only the public API to preserve the user perspective; report needed changes as blocked.
- Do not call `store.set` during render, and do not call `useStyles` at module scope. Reason: the allowed call context rules (ADR-002·ADR-003).
- Do not break existing tests.
