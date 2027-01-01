# AGENTS.md — stylo-native repository working rules

This file is the body of the project rules. `CLAUDE.md` keeps only a single line referencing this file.
The design sources of truth are `docs/PRD.md` (requirements, data model, glossary), `docs/adr/ADR-001~016.md` (fixed decisions, must not be changed — new decisions go through user questions), `docs/ARCHITECTURE.md` (directories, layers), and `docs/phases/` (build plan, executed by `harness:executing`). The previous design document set was deleted, and its original text is in git history (commit 18dc754).

## Layout

```
packages/stylo-native/      library (pure JS, react-native-builder-bob: CJS + ESM + .d.ts)
  src/core/                 React-free core (registry · ThemedSheet · build/fill · dev Proxy · HMR · types). dev messages are W1~W26 (dev message catalog rules in ADR-008)
  src/react/                adapter (ThemeProvider bridge, useStyles, useTheme, ThemeContext)
  src/index.ts              main entry `stylo-native` = core re-export (except resolveStyles · __resetForTests · prewarm) + adapter
  src/core/index.ts         `stylo-native/core` entry (no React import; only react-native's StyleSheet is isolated in the single module src/core/rn.ts)
  src/__tests__/            Jest (native project = @react-native/jest-preset, web project = react-native-web SSR, node environment)
  src/__typetests__/        tsc-only type tests (@ts-expect-error)
packages/bench-harness/     private bench harness (no build; Metro reads TS sources directly; peer react/react-native). src/ = BenchHost·runScenario·env·report·stats·types, scripts/ = collect.mjs (serve|ingest|summary|competitors, --dir·--lib·--apps)·check-gates.mjs
apps/benchmark/             Expo SDK 57 app (Hermes, New Architecture). smoke screen + bench scenario registration points (src/scenarios/), results (results/), app-only scripts (scripts/ h13-tsc·gen-s8)
apps/bench-nativewind/      NativeWind-only bench app (Expo SDK 57, NativeWind v4 babel/metro transforms). Measures S2/S3/S4/S5 only with impl a (StyleSheet.create)·nativewind; results (results/, --lib nativewind tag) are relative comparisons only against this app's a
apps/bench-unistyles/       Unistyles 3-only bench app (Expo SDK 57, Nitro + required babel plugin root src/). Measures S2/S3/S4/S5 only with impl a (baseline/, StyleSheet.create outside the plugin root)·unistyles (src/scenarios/); results (results/, --lib unistyles tag) are relative comparisons only against this app's a
apps/example/               example app (Expo SDK 57, Expo Router). app/ = root layout (ThemeProvider + Appearance tracking) + 9 idiom screen routes, src/theme.ts = augmentation·defineThemes once, __tests__/ = jest-expo (library resolves to lib/commonjs)
  app/*.tsx                 nine screens (each self-verifies PASS/FAIL on testID="result"): static(createStyleSheet(object)) · themed(factory + useStyles) · variants(axes/defaults) · theme-switch(store.set + Appearance) · user-theme(createTheme/releaseTheme + scoped Provider) · dynamic-color(DynamicColorIOS/PlatformColor tokens, Platform.OS branching; Jest both iOS·Android presets) · class-component(ThemeContext + resolveStyles) · migration(StyleSheet.create+useContext+useMemo vs createStyleSheet+useStyles side by side) · modal-check(transition tracking of a useStyles consumer inside a Modal)
fixtures/jest-rn/           packed tarball verification (@react-native/jest-preset, latest RN) — installed separately via npm
fixtures/jest-expo/         packed tarball verification (jest-expo) — installed separately via npm
docs/PRD.md                 product requirements (§7 data model·§7.4 glossary is the single source of truth for domain terms)
docs/adr/                   ADR-001~016 (append-only; body edits forbidden, deprecation by supersede)
docs/ARCHITECTURE.md        directory·layer·relationship diagrams (planned packages marked "(planned, phase N)")
docs/phases/                phase ledger (index.json) and step briefs (0-v1-hardening → 1-measurement → 2-competitors → 3-example → 4-device)
docs/conventions/           framework behavior conventions read by step execution sessions (expo·react·typescript, vendored from the plugin)
docs/.harness/              renderer inputs (only prd-input.json is committed, the remaining *-input.json are one-time use)
```

## Commands (repository root, yarn 4 workspaces)

This repository uses yarn 4 (`.yarn/releases/yarn-4.18.0.cjs`). If the global `yarn` is 1.x, run `corepack enable` and then use `yarn`, or run with `corepack yarn`.

| Purpose | Command |
|---|---|
| Install | `corepack yarn install` |
| Library build (lib/) | `corepack yarn workspace stylo-native build` |
| Type check (strict) | `corepack yarn workspace stylo-native tsc --noEmit` |
| Jest (native + web projects) | `corepack yarn workspace stylo-native test` |
| React Compiler snapshot only | `corepack yarn workspace stylo-native test --selectProjects native -t compiler` |
| tarball verification (both Jest presets) | `corepack yarn workspace stylo-native pack --out ../../fixtures/stylo-native.tgz` then, in `fixtures/*`, `npm uninstall stylo-native && npm install ../stylo-native.tgz && npm test` (npm cache reuses a tarball of the same version, so uninstall is required) |
| tarball PM compatibility verification (npm required, bun·pnpm if available) | `node scripts/verify-install.mjs [--keep]` — yarn pack → install into a temporary project with npm/bun/pnpm, then verify resolution of `stylo-native`·`stylo-native/core` (require → CJS, `--conditions=react-native` → ESM) |
| Bench app | `cd apps/benchmark && npx expo-doctor && npx expo start` (iOS: `i`, web: `w`). If you change library source, the app reads `lib/`, so `build` first |
| Example app | `cd apps/example && npx expo start` (iOS: `i`, web: `w`). tsc: `corepack yarn workspace example tsc --noEmit`, Jest: `corepack yarn workspace example test`. If you change library source, the app reads `lib/`, so `build` first |
| Bench collection·summary | the procedure in `apps/benchmark/results/README.md` (from the app directory, `node ../../packages/bench-harness/scripts/collect.mjs serve|ingest|summary --dir results`, regime tag required) |
| Competitor bench summary | `node packages/bench-harness/scripts/collect.mjs competitors --apps apps/benchmark,apps/bench-nativewind,apps/bench-unistyles` → `apps/benchmark/results/competitors.md` (for each app, only the verdict of the library impl vs that app's baseline a; no absolute comparison across apps; missing file is `missing`) |
| React Compiler on/off | `apps/benchmark/app.json` → `expo.experiments.reactCompiler` |
| Run next phase | `harness:executing` (first pending phase in `docs/phases/index.json`) |

## Discipline (must not be changed; rationale is in the ADRs)

1. **Separate fact / hypothesis.** Only what is verified from source is [fact]. All unmeasured numbers and performance claims are hypotheses + measurement method (ADR-013).
2. **No unmeasured numbers.** On-device release measurement files exist (`apps/benchmark/results/ios-device-release-*.json`, verdicts in `device-verdicts.md` in the same directory). Even so, performance numbers still go only in the JSON·summary.md under `apps/benchmark/results/`, and documents·PRs·comments·reports·READMEs use only the verdict (pass/fail/within noise) together with the regime tag. Unmeasured numbers and performance claims are not written as facts. External vendor numbers only as "vendor measurements" with their source (ADR-013).
3. **`CLAUDE.md` is only one line referencing `AGENTS.md`.**
4. **pure JS · `npx expo install` compatible.** No native code, `peerDependencies: { react: '*', 'react-native': '>=0.82' }`, no react-native deep import (only public `StyleSheet`, in the single module `src/core/rn.ts`) (ADR-010).
5. **Fixed priority**: 1 runtime perf, 2 allocation, 3 RN compatibility, 4 predictability, 5 types, 6 DX, 7 feature count (PRD §1.4, ADR-007).
6. **Do not re-litigate fixed decisions (ADR-001~ADR-016, consolidated original text D1~D83).** If a new decision is needed, raise it as a user question (during step execution, status `blocked`). Do not edit ADR bodies; supersede with a new ADR.
7. **Correctness with compiler both on and off.** Same behavior in the two regimes, Expo (compiler on) and RN CLI (off, inlineRequires) (ADR-013 correctness gate, ADR-008).
8. **Separate dev/release tests.** dev Proxy·HMR stash·freeze are absent in release, so test the two paths separately (`__DEV__` direct branching, ADR-008).
9. **Policy values are written as policy values** (sweep 64, defConstructions 500, variant size 256, sheet keys 64, live themes 64) (ADR-007).
10. **No shortcuts on the hot path.** `useStyles`/`resolveStyles`/variant calls are exactly the release hot path operation list in ADR-007 (Proxy·getter·Map·Symbol keys·computed string (except variant axes)·no allocation).
11. **Code comments do not reference documents.** Comments describe the content, and only documents reference each other. dev message numbers (W1~W26) are maintained because they are the code's dev message catalog (ADR-016).
