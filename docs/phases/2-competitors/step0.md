# Step 0: bench-harness-package

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-014.md](/docs/adr/ADR-014.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [apps/benchmark/scripts/collect.mjs](/apps/benchmark/scripts/collect.mjs)
- [apps/benchmark/scripts/check-gates.mjs](/apps/benchmark/scripts/check-gates.mjs)
- [apps/benchmark/src/bench/harness.tsx](/apps/benchmark/src/bench/harness.tsx)
- [apps/benchmark/src/scenarios/bench/index.ts](/apps/benchmark/src/scenarios/bench/index.ts)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Extract the benchmark harness into the private workspace package `packages/bench-harness` so that competitor library apps share the same harness and collector (ADR-014). No library source changes.

1. `packages/bench-harness/package.json`: `{ "name": "bench-harness", "version": "0.0.0", "private": true, "main": "src/index.ts", "types": "src/index.ts", "peerDependencies": { "react": "*", "react-native": "*" } }`. No build — Metro reads the TS source directly (Metro `sourceExts` includes ts/tsx, yarn workspaces symlink resolution). In devDependencies, only `typescript` and `@types/react` (same versions as apps/benchmark).
2. Move: `apps/benchmark/src/bench/{env.ts,harness.tsx,report.ts,stats.ts,types.ts}` → `packages/bench-harness/src/`, and re-export everything from `packages/bench-harness/src/index.ts`. `apps/benchmark/scripts/collect.mjs` and `check-gates.mjs` → `packages/bench-harness/scripts/`. `h13-tsc.mjs` and `gen-s8.mjs` are app-specific, so leave them in `apps/benchmark/scripts`.
3. `apps/benchmark`: add `"bench-harness": "workspace:*"` to `package.json`, replace all `../../bench/...` imports with `bench-harness`, update the `bench:collect` script to `node ../../packages/bench-harness/scripts/collect.mjs`. `corepack yarn install`.
4. Add `collect.mjs` options: `--dir <results dir>` (common to serve/ingest/summary; defaults to `results/` in the current working directory) and `--lib <tag>` (serve/ingest). Filename convention: `<platform>-<deviceKind>-<regime>[-compiler-off][-<lib>]-<yyyymmdd>.json` — the default (stylo) has no tag. `summary` reads all result files in `--dir` and writes `summary.md` in that directory. `check-gates.mjs <results.json>` stays as-is.
5. Verify equivalence after the move: recollect on iOS simulator release (compiler on) with `EXPO_PUBLIC_BENCH_ONLY=S3,S4,S5` (`node ../../packages/bench-harness/scripts/collect.mjs serve --platform ios --device-kind simulator --regime release --dir results --exit-on-done`) → the scenario list and impl list are the same as before the move, and check-gates passes.
6. Update the execution procedure paths in `apps/benchmark/results/README.md` to the new location, and add a line for `packages/bench-harness/` to the root `AGENTS.md` layout.

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- If Metro cannot resolve the TS `main` of a workspace symlink package, expand `watchFolders`/`resolver.nodeModulesPaths` in `metro.config.js` to the monorepo root (first check whether the Expo SDK 57 defaults support workspaces).
- `bench-harness` declares only peers so that `react`/`react-native` are not installed twice; the app owns the actual dependencies.
- `summary` reads both the existing `collect.mjs` filenames (no tag) and `--lib` tagged filenames, even when mixed.
- Confirm that the rule text at the top of `results/summary.md` is regenerated identically after the move.

## Acceptance Criteria

```bash
corepack yarn install && corepack yarn workspace benchmark tsc --noEmit && node packages/bench-harness/scripts/collect.mjs summary --dir apps/benchmark/results && node packages/bench-harness/scripts/check-gates.mjs "$(ls -t apps/benchmark/results/ios-simulator-release-[0-9]*.json | head -1)"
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
- Do not change the harness measurement method (t0, layout effect, round rotation, noise rule). Reason: existing result files are the regression baseline and the move is only a location change.
- Do not make `bench-harness` npm-publishable (removing private, adding a build). Reason: it is an internal repo tool.
- Do not break existing tests.
