# Step 3: h14-nav-stack

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-014.md](/docs/adr/ADR-014.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [docs/adr/ADR-002.md](/docs/adr/ADR-002.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [apps/benchmark/scripts/check-gates.mjs](/apps/benchmark/scripts/check-gates.mjs)
- [apps/benchmark/src/scenarios/bench/s10-reanimated.tsx](/apps/benchmark/src/scenarios/bench/s10-reanimated.tsx)
- [apps/benchmark/src/scenarios/bench/index.ts](/apps/benchmark/src/scenarios/bench/index.ts)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: add and collect navigation stack scenario S11 (hypothesis H14: switch cost is proportional to the number of consumers in mounted non-frozen screens) and recheck the gates.

1. Install: `cd apps/benchmark && npx expo install @react-navigation/native @react-navigation/native-stack react-native-screens react-native-safe-area-context`. Confirm `npx expo-doctor` passes.

2. S11 — `apps/benchmark/src/scenarios/bench/s11-nav-stack.tsx`: `scenario: 'S11'`, `title: 'S11 nav stack theme switch'`, `unit: 'ms'`, `primary: 'switch'`. Each run mounts a new `NavigationContainer` + native stack (`createNativeStackNavigator`) and programmatically pushes to depth 5 (screens Screen1→Screen5). Each screen has N themed consumers (`useStyles` + `View`, N around 200), and each consumer increments a global counter in `useLayoutEffect` (measures rerendered consumer count). After reaching depth 5, `store.set('dark')` → `switch` = t0 → last `useLayoutEffect` of that commit, `rerendered` = number of consumers whose layout effect ran due to the switch (reset the counter to 0 just before the switch). 2 impls: `freeze-off` (`enableFreeze(false)`) / `freeze-on` (`enableFreeze(true)`; call react-native-screens' `enableFreeze` before the run starts, before container mount). `check` is whether the depth 5 screen's background color matches the dark theme value. `compare`: `[{ target: 'freeze-on', baseline: 'freeze-off', metric: 'switch', tag: 'H14 freeze' }, { target: 'freeze-on', baseline: 'freeze-off', metric: 'rerendered', tag: 'H14 rerendered consumers' }]`. Register in `index.ts`.

3. Collection (iOS simulator release, compiler on): with `EXPO_PUBLIC_BENCH_ONLY=S11,S3,S4,S5` recollect S11 and the gate scenarios → `node scripts/collect.mjs summary` → `node scripts/check-gates.mjs results/ios-simulator-release-<date>.json`.

4. Add one line for S11 (`switch`·`rerendered` definitions) to the measurement definitions in `results/README.md`.

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- `enableFreeze` is a global setting, so restore the original value after the run ends and set it again before the next impl's container mounts.
- In freeze-on, unfocused screen consumers may miss switches — `rerendered` is a metric recording that fact, and `check` judges only the focused depth 5 screen.
- Start the switch after all 5 programmatic pushes have committed (last screen onLayout).
- Confirm via recollection that installing react-native-screens does not change other scenarios' `check`·gates.

## Acceptance Criteria

```bash
corepack yarn workspace benchmark tsc --noEmit && cd apps/benchmark && F=$(ls -t results/ios-simulator-release-[0-9]*.json | head -1) && node scripts/check-gates.mjs "$F" && node -e "const j=require(process.argv[1]);const s=j.scenarios&&j.scenarios.S11;if(!s||!s.impls||!s.impls['freeze-on']||!s.impls['freeze-off']){console.error('S11 impls missing');process.exit(1)}console.log('S11 ok')" "$PWD/$F"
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
- Do not change the library (`packages/stylo-native/src`). Reason: this phase only measures.
- Do not move other benchmark app scenarios inside NavigationContainer. Reason: maintain comparability with existing result files.
- Do not break existing tests.
