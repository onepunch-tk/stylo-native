# Step 1: bench-nativewind

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-014.md](/docs/adr/ADR-014.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [apps/benchmark/app.json](/apps/benchmark/app.json)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [packages/bench-harness/src/index.ts](/packages/bench-harness/src/index.ts)
- [packages/bench-harness/scripts/collect.mjs](/packages/bench-harness/scripts/collect.mjs)
- [apps/benchmark/src/scenarios/bench/s2-mount.tsx](/apps/benchmark/src/scenarios/bench/s2-mount.tsx)
- [apps/benchmark/src/scenarios/bench/s3-rerender.tsx](/apps/benchmark/src/scenarios/bench/s3-rerender.tsx)
- [apps/benchmark/src/scenarios/bench/s4-variant.tsx](/apps/benchmark/src/scenarios/bench/s4-variant.tsx)
- [apps/benchmark/src/scenarios/bench/s5-theme.tsx](/apps/benchmark/src/scenarios/bench/s5-theme.tsx)
- [apps/benchmark/src/scenarios/bench/BenchScreen.tsx](/apps/benchmark/src/scenarios/bench/BenchScreen.tsx)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Create a NativeWind-only benchmark app `apps/bench-nativewind` and implement S2/S3/S4/S5 with NativeWind idioms, then collect on iOS simulator release and Android emulator release. Compare only relative verdicts against the baseline `a` (StyleSheet.create) within this app (ADR-014).

1. Create the app: `npx create-expo-app@latest apps/bench-nativewind --template blank-typescript` (verify SDK 57; otherwise `npx expo install expo@^57`). `package.json` `name: "bench-nativewind"`, `private: true`, `scripts.tsc: "tsc"`, and add `"bench-harness": "workspace:*"` to dependencies. Copy the settings of `apps/benchmark/app.json` into `app.json` (iOS `NSAppTransportSecurity`·`NSLocalNetworkUsageDescription`, Android `expo-build-properties` `usesCleartextTraffic`, `web.output`, `experiments.reactCompiler: true`) and change only slug/bundleIdentifier/package to `bench-nativewind`. `corepack yarn install`.
2. Install NativeWind: `cd apps/bench-nativewind && npx expo install nativewind tailwindcss` (expo picks the latest SDK 57-compatible versions). Follow the official setup procedure for the installed NativeWind major (v4: `tailwind.config.js` content paths, `global.css`, `nativewind/babel` preset in `babel.config.js`, `withNativeWind` in `metro.config.js`; for v5 follow that version's docs). It applies only within this app (it is an app-wide transform, which is why it is a separate app).
3. Scenarios (`src/scenarios/{s2,s3,s4,s5}.tsx`): use the `BenchScenario` contract from `bench-harness` as-is. For each scenario, impl `a` (StyleSheet.create, moving the `a` implementation from `apps/benchmark` as-is) and `nativewind` (NativeWind idiom: style via `className`, theme switching via `dark:` variant + `useColorScheme().setColorScheme('dark'|'light')` (the hook NativeWind provides), variants via conditional className composition). Scale (N=1000, K, rounds) matches the same scenario in `apps/benchmark`. `check` judges whether rendered values (background color, etc.) match the expected value and must be `true`. `compare`: `[{ target: 'nativewind', baseline: 'a', metric: <primary>, tag: 'competitor' }]`.
4. Screen: like `apps/benchmark`'s `BenchScreen`, read `EXPO_PUBLIC_BENCH_AUTORUN`/`EXPO_PUBLIC_BENCH_ONLY`/`EXPO_PUBLIC_BENCH_HOST` to auto-run and emit `STYLO_BENCH` lines (using the harness report module).
5. Collect: results directory `apps/bench-nativewind/results/`.
```bash
cd apps/bench-nativewind
node ../../packages/bench-harness/scripts/collect.mjs serve --platform ios --device-kind simulator --regime release --lib nativewind --dir results --exit-on-done &
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=$(ipconfig getifaddr en0):8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios --configuration Release
node ../../packages/bench-harness/scripts/collect.mjs serve --platform android --device-kind emulator --regime release --lib nativewind --dir results --exit-on-done &
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=10.0.2.2:8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:android --variant release
```
After collecting, run `node ../../packages/bench-harness/scripts/collect.mjs summary --dir results`. Write the filename convention, regime, and a "compare only against this app's baseline a" statement in `apps/bench-nativewind/results/README.md` (no numbers).

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- Check from the installed version's docs whether NativeWind's dark mode switching is `useColorScheme().setColorScheme` or another API in that version, and have `check` judge whether the switch actually committed.
- S4 variants: NativeWind has no declarative variants, so build the same visual result with conditional className composition and judge correctness by rendered values.
- On the Android emulator, reach the host via `10.0.2.2` (or `adb reverse tcp:8765 tcp:8765`).
- Do not install `stylo-native` in this app — only baseline `a` and `nativewind`.
- If the NativeWind babel preset conflicts with React Compiler on, adjust plugin order but keep `experiments.reactCompiler` the same as the benchmark app.

## Acceptance Criteria

```bash
corepack yarn workspace bench-nativewind tsc --noEmit && node -e "const fs=require('fs');const d='apps/bench-nativewind/results';const files=fs.readdirSync(d).filter(x=>/^(ios-simulator|android-emulator)-release-nativewind-[0-9]{8}\.json$/.test(x));const byKind={};for(const f of files.sort()){byKind[f.split('-release-')[0]]=f}const kinds=Object.keys(byKind);if(!kinds.includes('ios-simulator')||!kinds.includes('android-emulator')){console.error('need ios-simulator and android-emulator nativewind files');process.exit(1)}for(const f of Object.values(byKind)){const j=JSON.parse(fs.readFileSync(d+'/'+f,'utf8'));for(const id of ['S2','S3','S4','S5']){const s=j.scenarios&&j.scenarios[id];if(!s||!s.impls||!s.impls.a||!s.impls.nativewind){console.error(f+': '+id+' missing impls a/nativewind');process.exit(1)}for(const [k,im] of Object.entries(s.impls)){for(const smp of im.samples){if(smp.check!==true){console.error(f+': '+id+'/'+k+' round '+smp.round+' check!=true');process.exit(1)}}}}console.log('ok '+f)}"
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
- Do not write performance numbers (ms/ns/bytes/multiples) in docs, comments, README, or commit messages. Reason: ADR-013's numeric prohibition discipline. Numbers go only in each app's `results/` JSON·summary.md together with the regime tag.
- Do not relitigate or change decisions D1~D83 or ADR-001~ADR-016. Reason: decisions are frozen. If a new decision is needed, leave this step's status as `blocked` and write the question in `blocked_reason` for the user.
- Do not install NativeWind in `apps/benchmark`. Reason: app-wide Babel/Metro transforms contaminate the baseline and stylo measurements (ADR-014).
- Do not write text comparing absolute values across apps (e.g. bench-nativewind's `nativewind` vs benchmark's `d`). Reason: bundles and transforms differ per app, so cross-app absolute comparison is invalid (ADR-014).
- Do not break existing tests.
