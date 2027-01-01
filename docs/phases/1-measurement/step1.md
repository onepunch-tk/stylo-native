# Step 1: h6-dev-regime

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [docs/adr/ADR-008.md](/docs/adr/ADR-008.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [apps/benchmark/scripts/collect.mjs](/apps/benchmark/scripts/collect.mjs)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: run the same benchmark app in dev (Metro dev bundle, including dev Proxy·freeze·HMR stash) on the iOS simulator to collect S2/S3/S4/S5 and create `results/ios-simulator-dev-<yyyymmdd>.json` (dev regime for hypothesis H6). Record only the compare result for "d vs b in dev regime" (within noise/outside noise) as the verdict, and make no numeric claims. Do not compare dev numbers with release.

Procedure:
```bash
corepack yarn workspace stylo-native build
cd apps/benchmark
node scripts/collect.mjs serve --platform ios --device-kind simulator --regime dev --exit-on-done &
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_ONLY=S2,S3,S4,S5 EXPO_PUBLIC_BENCH_HOST=$(ipconfig getifaddr en0):8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios   # Debug configuration (default) = dev bundle
```
(The default configuration of `expo run:ios` is Debug and attaches to the Metro dev server. `EXPO_PUBLIC_BENCH_ONLY` supports a comma list.) If HTTP collection does not work, save Metro logs to a file and fall back to `node scripts/collect.mjs ingest --file <log> --platform ios --device-kind simulator --regime dev`.

After collection:
1. Update `summary.md` with `node scripts/collect.mjs summary`.
2. Add the dev regime definition to `results/README.md`: `ios-simulator-dev` = Metro dev bundle (`__DEV__` true), includes dev Proxy·sheet freeze·HMR stash·dev checks, Hermes unoptimized bytecode; do not numerically compare with release files; uses are the basis for "do not benchmark in dev" and checking whether the dev/release difference is explained by dev Proxy·freeze (H6).
3. In the same section, add one verdict line: `H6(ios-simulator-dev): S3 d vs b = <within noise|outside noise>, S5 second d vs b = <…>` (copy the verdict string from summary.md verbatim, no numbers).

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- In the dev bundle the dev Proxy wraps themed sheets, so verify `check` passes (value reads are not outside the allowlist).
- Confirm from the result JSON that `env.dev` is true and `compilerOn` matches the app.json setting.
- If HTTP collection fails, fall back to the `ingest` path while keeping the filename rule (`ios-simulator-dev-<date>.json`).

## Acceptance Criteria

```bash
F=$(ls -t apps/benchmark/results/ios-simulator-dev-*.json | head -1) && test -s "$F" && node -e "const j=require(process.argv[1]);if(!(j.scenarios&&j.scenarios.S3&&j.scenarios.S5)){console.error('S3/S5 missing');process.exit(1)}if(j.regime!=='dev'){console.error('regime!=dev');process.exit(1)}console.log('dev regime ok')" "$PWD/$F" && cd apps/benchmark && node scripts/collect.mjs summary && grep -q "ios-simulator-dev" results/README.md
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
- Do not compare dev regime results with release results or claim library performance from dev numbers. Reason: if regimes differ, the comparison itself is invalid (ADR-013).
- Do not change library or scenario code. Reason: this step only runs and collects (S9 was added in the previous step).
- Do not break existing tests.
