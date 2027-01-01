# Step 0: s9-static90-scenario

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-009.md](/docs/adr/ADR-009.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [docs/adr/ADR-007.md](/docs/adr/ADR-007.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [apps/benchmark/src/bench/harness.tsx](/apps/benchmark/src/bench/harness.tsx)
- [apps/benchmark/src/bench/types.ts](/apps/benchmark/src/bench/types.ts)
- [apps/benchmark/src/scenarios/bench/s5-theme.tsx](/apps/benchmark/src/scenarios/bench/s5-theme.tsx)
- [apps/benchmark/src/scenarios/bench/index.ts](/apps/benchmark/src/scenarios/bench/index.ts)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: add benchmark scenario S9 (sheet with 90% static keys, dedupe on/off) to `apps/benchmark` for real-device dedupe re-judgment (ADR-009), and collect once on iOS simulator release (compiler on). Use only the `collect.mjs` compare rule (noise rule) for the verdict, and make no numeric claims.

Files: `apps/benchmark/src/scenarios/bench/s9-dedupe90.tsx` (new), `apps/benchmark/src/scenarios/bench/index.ts` (register). Follow the existing `s5-theme.tsx` (same first/second measurement method, `__setDedupe` toggle in the `dn` impl) and the `BenchScenario`/`Impl` interfaces of `bench/harness.tsx` as-is.

Scenario definition:
- `scenario: 'S9'`, `title: 'S9 dedupe static-90'`, `unit: 'ms'`, `primary: 'second'`, `lowerIsBetter: true`, config same as S5 (warmup 2, rounds 10).
- sheet: same scale as S5 (N items, K distinct themed sheets), but 90% of keys in each sheet are static values that do not read theme (including nested object `shadowOffset: { width, height }` and array `transform: [{ translateX }]`), and only 10% are themed values (`t.colors.*`). Key count is below the sheet keys policy value 64.
- 2 impls: `d-on` (dedupe on, default) / `d-off` (dedupe off). At the start of each run call `stylo-native/core`'s `__setDedupe(true|false)` before build, then after `__resetForTests()` create run-specific `defineThemes({ light, dark }, 'light')` and K new themed sheets (def) (the cache must be empty so dedupe participates in build). Render within the run with its own `<ThemeProvider store={runStore}>`.
- measurement: like S5, `first` = 1st switch (light→dark, cold slots), `second` = 3rd switch (→dark, warm), per-switch values in the `steps` array, `alloc` is the delta of `HermesInternal.getInstrumentedStats()` before/after the run (null if absent). `check` is true/false based on whether the rendered background color matches the expected theme value.
- `compare`: `[{ target: 'd-on', baseline: 'd-off', metric: 'second', tag: 'H4/90' }, { target: 'd-on', baseline: 'd-off', metric: 'first', tag: 'H4/90 first' }]`.

Collection procedure (iOS simulator release, compiler on = confirm `expo.experiments.reactCompiler: true` in `app.json`):
```bash
corepack yarn workspace stylo-native build
cd apps/benchmark
node scripts/collect.mjs serve --platform ios --device-kind simulator --regime release --exit-on-done &
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_ONLY=S9 EXPO_PUBLIC_BENCH_HOST=$(ipconfig getifaddr en0):8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios --configuration Release
```
Results are merged per scenario into the same-date `results/ios-simulator-release-<yyyymmdd>.json` (if the filename is the same, it overwrites per scenario). After collection, update `summary.md` with `node scripts/collect.mjs summary`. Add one line for S9 (what it measures) to the measurement definitions in `results/README.md`.

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- Since `__resetForTests()` initializes global slots (including store and class slots), make S9 self-contained (its own defineThemes·def·Provider) so other scenarios run later in the same session (module-scope def, app global store using S5, etc.) do not break, and after S9 run S5 to confirm `check` is true. If broken, put S9 at the end of the scenario list and leave the reason in a comment.
- Static values must include nested objects·arrays so that dedupe's depth ≤ 2 comparison actually operates.
- `check` judges by the actual rendered color after the switch (must be identical for both dedupe on/off).
- Follow the existing `BenchScenario` contract so the harness handles waiting after unmount between runs (existing harness rule) and impl order rotation (A/B interleave).

## Acceptance Criteria

```bash
corepack yarn workspace benchmark tsc --noEmit && node -e "const fs=require('fs');const d='apps/benchmark/results';const f=fs.readdirSync(d).filter(x=>/^ios-simulator-release-[0-9]{8}\.json$/.test(x)).sort().pop();if(!f){console.error('no ios-simulator-release file');process.exit(1)}const j=JSON.parse(fs.readFileSync(d+'/'+f,'utf8'));const s=j.scenarios&&j.scenarios.S9;if(!s||!s.impls||!s.impls['d-on']||!s.impls['d-off']){console.error('S9 with impls d-on/d-off missing in '+f);process.exit(1)}console.log('S9 ok: '+f)"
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
- Do not change the library (`packages/stylo-native/src`). Reason: this phase only measures, and library changes invalidate the baseline of existing result files.
- Do not put values collected in dev builds (Metro) into release files. Reason: mixing regimes invalidates the verdict (ADR-013).
- Do not break existing tests.
