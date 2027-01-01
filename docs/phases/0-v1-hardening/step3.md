# Step 3: package-readme

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-016.md](/docs/adr/ADR-016.md)
- [docs/adr/ADR-010.md](/docs/adr/ADR-010.md)
- [docs/adr/ADR-011.md](/docs/adr/ADR-011.md)
- [docs/adr/ADR-008.md](/docs/adr/ADR-008.md)
- [docs/adr/ADR-015.md](/docs/adr/ADR-015.md)
- [docs/adr/ADR-005.md](/docs/adr/ADR-005.md)
- [docs/adr/ADR-006.md](/docs/adr/ADR-006.md)
- [docs/adr/ADR-004.md](/docs/adr/ADR-004.md)
- [packages/stylo-native/src/index.ts](/packages/stylo-native/src/index.ts)
- [packages/stylo-native/src/core/index.ts](/packages/stylo-native/src/core/index.ts)
- [packages/stylo-native/src/core/dev.ts](/packages/stylo-native/src/core/dev.ts)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: fully rewrite `packages/stylo-native/README.md` (English) and `packages/stylo-native/README.ko.md` (Korean) as **user documentation** (ADR-016). The two files have the same structure and link to each other at the top. Do not write specific code lines, file paths, design document names, or performance numbers.

Structure (fixed order):
1. One-line intro: a pure-JS React Native style library that adds theme + declarative variants + caching + TypeScript on top of the same mental model as `StyleSheet.create` (module scope declarations, plain `View`/`Text`). Baseline is `StyleSheet.create`.
2. Install: `npx expo install stylo-native`, `npm i`, `yarn add`, `pnpm add`, `bun add`.
3. Requirements: New Architecture only, `react-native >= 0.82`, `react` is a peer (`*`), pure JS (no native code, works in Expo Go), outside Metro (webpack/Vite/Next.js etc. with react-native-web) you must define `__DEV__` via bundler define (otherwise `ReferenceError` at module load).
4. Quick start: theme type augmentation (`declare module 'stylo-native' { interface StyloTheme extends AppTheme {} }`) → `defineThemes({ light, dark }, 'light')` (exactly once in the app, module scope, returns `{ handles, store }`) → root `<ThemeProvider store={store}>` → `createStyleSheet((t) => ({...}))` → in components `const s = useStyles(styles)`.
5. static sheet: `createStyleSheet({...})` is the same object (identity) as `StyleSheet.create`. It may or may not be passed to `useStyles`.
6. themed sheet: the factory must be pure and must return a new object each time. The per-theme sheet is lazily built on first selection and then cached (always the same object for the same theme). Reading `styles.card` directly on a themed sheet is a compile error (in dev, warning then `undefined`).
7. variants: declare `variants({ base?, axes, defaults? })`, call with an object argument `s.button({ tone: 'primary', disabled: true })`; application order base → axis declaration order; boolean axis (only `true`/`false` keys) automatically synthesizes the `false` branch and defaults to false; enum default is the first declared value; undeclared values fall back to the default (dev warning); no compound variants (alternatives: combined axes, array composition, escape hatch).
8. Global theme switching: `store.set('dark')` or `store.set(handle)`; following the system scheme is app code `Appearance.addChangeListener` → `store.set`. Do not call `store.set` during render (use events/effects). In tests, inside `act()`.
9. Per-user dynamic themes: `createTheme({ ...handles.light.theme, colors: {...} }, name?)` → handle, `releaseTheme(handle)`; initial/current handle cannot be released (returns `false`); rendering with a released handle builds every time without caching (dev warning). Call `createTheme` after `defineThemes`, in handlers/effects.
10. `DynamicColorIOS`/`PlatformColor` tokens: put as static sheet color values to follow the system scheme on iOS without JS (iOS colors only; state explicitly that Android `PlatformColor` and `Text` are unverified).
11. class component: `ThemeContext` (contextType) + `resolveStyles(def, handle)` from `stylo-native/core`.
12. escape hatch: if a sheet value is a function, it passes through as-is (no library caching, runs every render, must be pure, React Compiler may memoize the call site).
13. web·SSR: works on react-native-web but is not optimized. For SSR, per request use only `<ThemeProvider theme={handle}>` and do not call `store.set`.
14. dev message overview and release differences: dev-only diagnostics prefixed `[stylo]` (W1~W26), mostly `console.error` once; only the 7 programmer errors throw; release has no dev Proxy·freeze·checks. Summarize 5~8 representative messages as situation → action in a table (no need to list all catalog numbers).
15. Cautions: do not benchmark in dev builds (different from release due to dev Proxy·freeze); using one theme sheet is more natural than alternating reads across per-theme sheets; Reanimated worklets should capture primitive values rather than the whole sheet and put `s` in deps; do not call `useStyles` at module scope (rules-of-hooks); for FlatList rows call `useStyles` inside the row component or pass the switch via `extraData`.
16. Migrating from `StyleSheet.create`: static is a one-line import swap; themed is wrapped in a factory and add `const s = useStyles(styles)` per component (remaining `styles.x` references are compile errors and serve as a checklist); class components are as in 11 above.
17. API reference: main (`stylo-native`) — `createStyleSheet`, `variants`, `defineThemes`, `createTheme`, `releaseTheme`, `useStyles`, `useTheme`, `ThemeProvider`, `ThemeContext`, types `StyloTheme`·`Style`·`Args`·`VariantDecl`·`VariantFn`·`VariantFnOf`·`Resolve`·`SheetInput`·`ValidSheet`·`ThemedSheet`·`StylesOf`·`ThemeHandle`·`ThemeStore`·`ThemeProviderProps`; `/core` (`stylo-native/core`, no React import) — the non-React functions above + `resolveStyles`, `prewarm(handle, defs?)` (recommended to call when idle after first paint, does not populate variant entries). One line stating that `__`-prefixed functions are test-only. Each entry is one signature line + one sentence description. Verify the actual export list matches `packages/stylo-native/src/index.ts`·`src/core/index.ts`.
18. License: MIT.

Prohibited: specific code line numbers, file paths (`src/...`), design document names, `docs/`, Phase/§/D·H·V numbers, performance numbers (ms/ns/multipliers), external vendor benchmark numbers. Example code in backtick code fences.

Finally, add `README.ko.md` to `packages/stylo-native/package.json` `files` (`README.md`·`LICENSE`·`package.json` are automatically included by npm). Verify with `npm pack --dry-run` that `README.ko.md` is included in the tarball.

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- The export list in the API reference must exactly match the actual `src/index.ts`·`src/core/index.ts` (`__devInfo` was removed in the previous step).
- Keep the requirement that an undefined `__DEV__` causes `ReferenceError` and the define examples (webpack DefinePlugin, Vite define).
- Clarify that `store` is not a library export but a return value of `defineThemes`.
- State that `prewarm` is exported only from `/core`.
- The AC regex matches `[0-9]+ ?ms`, so do not write phrases like `150ms`; version notation `0.82` is allowed.

## Acceptance Criteria

```bash
test -s packages/stylo-native/README.md && test -s packages/stylo-native/README.ko.md && ! grep -nE "docs/|\.tsx?:[0-9]|Phase [0-9]|§|\bD[0-9]{1,2}\b|\bH[0-9]{1,2}\b|\bV[0-9]{1,2}\b|[0-9]+(\.[0-9]+)? ?(ms|ns)\b" packages/stylo-native/README.md packages/stylo-native/README.ko.md && cd packages/stylo-native && npm pack --dry-run 2>&1 | grep -q README.ko.md
```

## Verification Procedure

1. Run the AC commands above.
2. Based on the result, directly update this step's status in `index.json`:
   - AC passes → `"status": "completed"`, and in `"summary"` record an artifact summary needed for the next step (key files/modules created or modified, main interfaces/signatures exposed, design decisions/constraints the next step must follow). Keep it concise and artifact-focused, omitting process narration.
   - Still fails after 3 fix attempts → `"status": "error"`, with a concrete error in `"error_message"`.
   - User intervention needed (API key, auth, manual setup, etc.) → `"status": "blocked"`, record `"blocked_reason"` and stop immediately.

Note: status/summary/error_message/blocked_reason are recorded by the work session. Timestamps (started_at/completed_at/failed_at/blocked_at) are recorded by the runner, so do not set them yourself.

## Prohibitions

- Do not add operations or allocations to the hot path (themed `useStyles` entry, `resolveStyles`, variant calls). Reason: priority 1 runtime perf and 2 allocation, plus the release hot path operation budget in ADR-007.
- Do not put performance numbers (ms/ns/bytes/multipliers) in docs, comments, README, or commit messages. Reason: the no-numbers discipline in ADR-013. Numbers go only in `apps/benchmark/results/` JSON and summary.md together with a regime tag.
- Do not re-discuss or change decisions D1~D83 / ADR-001~ADR-016. Reason: decisions that must not change. If a new decision is needed, set this step's status to `blocked`, write the question in `blocked_reason`, and hand it to the user.
- Do not write file paths, code lines, or design document names in the README. Reason: the README is user documentation and must not retain references to internal structure that go stale (ADR-016).
- Do not change library source (except adding to `files` in `package.json`). Reason: this step is a documentation step.
- Do not break existing tests.
