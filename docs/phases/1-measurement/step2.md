# Step 2: h9-reanimated

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-014.md](/docs/adr/ADR-014.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [docs/adr/ADR-008.md](/docs/adr/ADR-008.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [apps/benchmark/scripts/collect.mjs](/apps/benchmark/scripts/collect.mjs)
- [apps/benchmark/src/scenarios/bench/s5-theme.tsx](/apps/benchmark/src/scenarios/bench/s5-theme.tsx)
- [apps/benchmark/src/scenarios/bench/s9-dedupe90.tsx](/apps/benchmark/src/scenarios/bench/s9-dedupe90.tsx)
- [apps/benchmark/src/scenarios/bench/index.ts](/apps/benchmark/src/scenarios/bench/index.ts)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: install Reanimated in `apps/benchmark`, add and collect worklet capture scenario S10, then recollect S3/S4/S5 on the same simulator and use the new script `check-gates.mjs` to confirm that the Reanimated/worklets babel plugin did not contaminate the gate verdicts for baseline (a/b) and stylo (d) (ADR-014).

1. Install: `cd apps/benchmark && npx expo install react-native-reanimated react-native-worklets` (expo picks SDK 57 compatible versions). Add `'react-native-worklets/plugin'` at the end of plugins in `babel.config.js` (required by Reanimated 4). Confirm `npx expo-doctor` passes. On iOS, `npx expo run:ios` reinstalls pods.

2. S10 — `apps/benchmark/src/scenarios/bench/s10-reanimated.tsx`: `scenario: 'S10'`, `title: 'S10 reanimated worklet capture'`, `unit: 'ms'`, `primary: 'switch'`. 100 animated cards (`Animated.View` + `useAnimatedStyle`; one shared value per card drives opacity/translate). 2 impls × 2 sheet sizes = 4 impls: `whole-sheet-s`/`whole-sheet-l` (the worklet captures the entire `useStyles` result `s` and reads `s.card.backgroundColor` etc. inside) / `primitives-s`/`primitives-l` (extract a primitive like `const bg = s.card.backgroundColor` during render so the worklet captures only that value, and list `[s]` explicitly in `useAnimatedStyle` deps). Sheet sizes: `s` = small sheet (around 8 keys), `l` = large sheet (around 48 keys, below the sheet keys policy value 64). Measurement: `mount` (t0 → last onLayout) and `switch` (`store.set` → last `useLayoutEffect` of that commit; same method as S5, 2nd switch value). `check` is whether the card background color matches the expected theme value after the switch. `compare`: `[{ target: 'whole-sheet-s', baseline: 'primitives-s', metric: 'switch', tag: 'H9 small' }, { target: 'whole-sheet-l', baseline: 'primitives-l', metric: 'switch', tag: 'H9 large' }, { target: 'whole-sheet-l', baseline: 'whole-sheet-s', metric: 'switch', tag: 'H9 size scaling' }]`. Register in `index.ts`.

3. Write `apps/benchmark/scripts/check-gates.mjs`. Signature: `node scripts/check-gates.mjs <results.json>`. Behavior: read the file and judge three gates with the `compare` (exported) rule of `collect.mjs` — gate1 = S3 `d` vs `b` metric `total`, gate2 = S4 `d` vs `a` metric `total`, gate3 = S5 `d` vs `b` metric `second`. For each gate print one line `gateN <scenario> <target> vs <baseline> <metric>: <verdict>`; if any verdict is `SLOWER (outside noise)`, exit 1; if a scenario·impl is missing in the file, print that gate as `missing` and exit 1. Wrap the CLI entry of `collect.mjs` in a main-module guard (`import.meta.url === pathToFileURL(process.argv[1]).href`) so the CLI branch does not run when importing `collect.mjs` (existing CLI behavior unchanged).

4. Collection (iOS simulator release, compiler on): S10 → then recollect S3,S4,S5 (merge into the same date file). The command is the same as the previous step with `EXPO_PUBLIC_BENCH_ONLY=S10,S3,S4,S5`. After collection, run `node scripts/collect.mjs summary` and `node scripts/check-gates.mjs results/ios-simulator-release-<date>.json`.

5. Add one line for S10 and one line for check-gates usage to the measurement definitions in `results/README.md`. If a gate becomes slower outside noise, plugin contamination is possible, so status `blocked` (state which gate in the reason).

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- If Reanimated's dev freeze (`freezeObjectInDev`) conflicts with the library's dev container freeze and produces warnings, record them as-is (no effect on release measurement).
- Check whether serialization warnings appear when a worklet captures a frozen sheet container, and judge correctness with `check`.
- If the build fails due to ordering issues with React Compiler (`expo.experiments.reactCompiler`) after adding the babel plugin, adjust plugin order (worklets plugin last).
- `check-gates.mjs` must not silently pass when a scenario or impl is missing; it must print `missing` and exit 1.

## Acceptance Criteria

```bash
corepack yarn workspace benchmark tsc --noEmit && cd apps/benchmark && F=$(ls -t results/ios-simulator-release-[0-9]*.json | head -1) && node scripts/check-gates.mjs "$F" && node -e "const j=require(process.argv[1]);const s=j.scenarios&&j.scenarios.S10;if(!s||!s.impls||!s.impls['whole-sheet-s']||!s.impls['primitives-s']||!s.impls['whole-sheet-l']||!s.impls['primitives-l']){console.error('S10 impls missing');process.exit(1)}console.log('S10 ok')" "$PWD/$F"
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
- Do not remove the plugin and re-measure to pass when a gate becomes slower outside noise. Reason: the contamination itself is a finding and is subject to user decision (blocked).
- Do not change the library (`packages/stylo-native/src`). Reason: this phase only measures.
- Do not break existing tests.
