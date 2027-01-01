# Step 2: bench-unistyles

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-014.md](/docs/adr/ADR-014.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [apps/bench-nativewind/app.json](/apps/bench-nativewind/app.json)
- [apps/bench-nativewind/results/README.md](/apps/bench-nativewind/results/README.md)
- [packages/bench-harness/src/index.ts](/packages/bench-harness/src/index.ts)
- [packages/bench-harness/scripts/collect.mjs](/packages/bench-harness/scripts/collect.mjs)
- [apps/benchmark/src/scenarios/bench/s4-variant.tsx](/apps/benchmark/src/scenarios/bench/s4-variant.tsx)
- [apps/benchmark/src/scenarios/bench/s5-theme.tsx](/apps/benchmark/src/scenarios/bench/s5-theme.tsx)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Create a Unistyles 3-only benchmark app `apps/bench-unistyles` the same way as the previous step (`apps/bench-nativewind`) and implement S2/S3/S4/S5 with Unistyles idioms, then collect on iOS simulator release and Android emulator release (ADR-014).

1. Create the app: copy the `apps/bench-nativewind` skeleton (app.json settings, BenchScreen, `bench-harness` dependency, scripts) into `apps/bench-unistyles` (name `bench-unistyles`, change slug/bundleIdentifier/package) and remove NativeWind-related setup.
2. Install: `cd apps/bench-unistyles && npx expo install react-native-unistyles react-native-nitro-modules react-native-edge-to-edge` (required dependencies of Unistyles 3; expo picks SDK 57-compatible versions). Add `['react-native-unistyles/plugin', { root: 'src' }]` to `babel.config.js`. It is New Architecture-only and does not work in Expo Go → use `expo run:ios`/`run:android` (collection already works this way).
3. Unistyles setup: in `src/unistyles.ts`, call `StyleSheet.configure({ themes: { light, dark }, settings: { initialTheme: 'light' } })` (`StyleSheet` from react-native-unistyles) and add the type augmentation (`UnistylesThemes`). Import it first in the app entry.
4. Scenarios: impl `a` (StyleSheet.create, the RN one) and `unistyles` (react-native-unistyles' `StyleSheet.create((theme) => ({...}))`; theme switching via `UnistylesRuntime.setTheme('dark')`; variants via the Unistyles variants API (`variants: { tone: {...}, disabled: { true: {...} } }` + `styles.useVariants({...})`)). Scale matches `apps/benchmark`. `check` must be true. `compare`: `[{ target: 'unistyles', baseline: 'a', metric: <primary>, tag: 'competitor' }]`.
5. Collect: use the same commands as the previous step with `--lib unistyles --dir results`, with results in `apps/bench-unistyles/results/`. Run `summary --dir results`. Write the rule text in `results/README.md` (compare only against this app's baseline a).

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- Components placed outside the Unistyles babel plugin's `root` do not auto-update — put scenario files under `src`.
- Unistyles' baseline `a` is also measured in the same app (with the plugin applied), so check whether the plugin touches the `a` code (the plugin only transforms files that import `react-native-unistyles`), and do not put unistyles imports in `a` files.
- Nitro modules make pod installation and Android build times long; on failure run `npx expo prebuild --clean` and retry.
- `check` judges from the actual rendered colors after switching.

## Acceptance Criteria

```bash
corepack yarn workspace bench-unistyles tsc --noEmit && node -e "const fs=require('fs');const d='apps/bench-unistyles/results';const files=fs.readdirSync(d).filter(x=>/^(ios-simulator|android-emulator)-release-unistyles-[0-9]{8}\.json$/.test(x));const byKind={};for(const f of files.sort()){byKind[f.split('-release-')[0]]=f}const kinds=Object.keys(byKind);if(!kinds.includes('ios-simulator')||!kinds.includes('android-emulator')){console.error('need ios-simulator and android-emulator unistyles files');process.exit(1)}for(const f of Object.values(byKind)){const j=JSON.parse(fs.readFileSync(d+'/'+f,'utf8'));for(const id of ['S2','S3','S4','S5']){const s=j.scenarios&&j.scenarios[id];if(!s||!s.impls||!s.impls.a||!s.impls.unistyles){console.error(f+': '+id+' missing impls a/unistyles');process.exit(1)}for(const [k,im] of Object.entries(s.impls)){for(const smp of im.samples){if(smp.check!==true){console.error(f+': '+id+'/'+k+' round '+smp.round+' check!=true');process.exit(1)}}}}console.log('ok '+f)}"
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
- Do not install Unistyles in `apps/benchmark` or `apps/bench-nativewind`. Reason: its required babel plugin is an app-wide transform and contaminates other measurements (ADR-014).
- Do not write cross-app absolute comparison text. Reason: ADR-014.
- Do not break existing tests.
