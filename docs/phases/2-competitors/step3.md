# Step 3: competitor-summary

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-014.md](/docs/adr/ADR-014.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [packages/bench-harness/scripts/collect.mjs](/packages/bench-harness/scripts/collect.mjs)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [apps/bench-nativewind/results/README.md](/apps/bench-nativewind/results/README.md)
- [apps/bench-unistyles/results/README.md](/apps/bench-unistyles/results/README.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Summarize the results of the three benchmark apps into one document `apps/benchmark/results/competitors.md`. Include only relative verdicts of "that app's library impl vs that app's baseline `a`" per app, with no cross-app absolute value comparisons (ADR-014).

Add a `competitors` command to `packages/bench-harness/scripts/collect.mjs`. Signature: `node packages/bench-harness/scripts/collect.mjs competitors --apps <dir1,dir2,...> [--out <file>]` (default `--out` is `results/competitors.md` in the first app directory). Behavior:
1. In each app directory's `results/`, pick the latest file per (platform, deviceKind, regime, compiler) combination (compiler-off files can be excluded; if included, put them in a separate table).
2. Library impl id per app: `apps/benchmark` → `d`, `apps/bench-nativewind` → `nativewind`, `apps/bench-unistyles` → `unistyles` (pick the key in the file's `impls` that is not `a`, `b`, or `c`, preferring the id above).
3. For S2/S3/S4/S5, judge "lib vs a" (primary metric) with the existing `compare(target, baseline)` to build a table: columns = app(library) / scenario / metric / verdict (`within noise` | `faster (outside noise)` | `SLOWER (outside noise)`) / sign consistency (same/n). Since median·p95 numbers live under `results/`, they may go in the table together with the regime tag, but do not place them side by side in the same row across apps (separate table per app).
4. Fixed text at the top of the document: each table's regime (`ios-simulator-release`, `android-emulator-release`), date·commit, and the text "Each row is a relative verdict against the baseline a within that app. Bundles and Babel/Metro transforms differ across apps, so cross-app absolute value comparison is invalid and this document does not include such comparisons." plus the noise rule definition (sign consistency ≥ 9/10 AND |Δ| > max(p95−median)).
5. Mark missing files (when an app lacks results for a regime) as `missing` in the table and exit 0 (the document is still generated).

Run: `node packages/bench-harness/scripts/collect.mjs competitors --apps apps/benchmark,apps/bench-nativewind,apps/bench-unistyles` → `apps/benchmark/results/competitors.md`. Add a line to the root `AGENTS.md` command table.

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- When multiple dates exist for the same regime file, use only the latest and write the filename in the table.
- If library impl id detection fails, mark that app as `missing` and continue.
- Use the `compare` verdict string as-is (do not redefine it).

## Acceptance Criteria

```bash
node packages/bench-harness/scripts/collect.mjs competitors --apps apps/benchmark,apps/bench-nativewind,apps/bench-unistyles && test -s apps/benchmark/results/competitors.md && grep -q "baseline a" apps/benchmark/results/competitors.md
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
- Do not write performance numbers (ms/ns/bytes/multiples) in docs, comments, README, or commit messages. Reason: ADR-013's numeric prohibition discipline. Numbers go only in the JSON·summary.md·competitors.md under `results/` together with the regime tag.
- Do not relitigate or change decisions D1~D83 or ADR-001~ADR-016. Reason: decisions are frozen. If a new decision is needed, leave this step's status as `blocked` and write the question in `blocked_reason` for the user.
- Do not place cross-app absolute values side by side in the same table or row, and do not rank them. Reason: transforms differ per app, so absolute comparison is invalid (ADR-014).
- Do not move the verdicts of `competitors.md` into package READMEs or root docs. Reason: numbers·verdicts stay only under `results/` (ADR-013).
- Do not break existing tests.
