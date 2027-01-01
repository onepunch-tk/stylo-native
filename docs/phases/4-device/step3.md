# Step 3: device-verdicts

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [docs/adr/ADR-004.md](/docs/adr/ADR-004.md)
- [docs/adr/ADR-010.md](/docs/adr/ADR-010.md)
- [apps/benchmark/results/device-verdicts.md](/apps/benchmark/results/device-verdicts.md)
- [apps/benchmark/results/summary.md](/apps/benchmark/results/summary.md)
- [packages/stylo-native/CHANGELOG.md](/packages/stylo-native/CHANGELOG.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Record the remaining verdicts from the physical device results in `apps/benchmark/results/device-verdicts.md`. No code changes. Each line has the format `<key>: <verdict> — regime ios-device-release(-compiler-off), file <name>, evidence <compare tag and verdict>` and uses no numbers (numbers are in summary.md).

Required lines (add below the previous step's `H4:` line):
1. `S3:` — re-confirmed verdict for compiler on gate 1 (S3 d vs b total). If slower outside noise, `blocked` (architecture review is a user decision).
2. `S4:` — re-confirmed verdict for compiler off gate 2 (S4 d vs a total).
3. `H3:` — whether positional overload is needed: if compiler off S4 d vs a is `SLOWER (outside noise)`, write "positional overload review needed → user decision" and mark this step `blocked` (with H3 in the reason); if within noise, "unnecessary (keep object arguments)".
4. `H1:`, `H2:`, `H8:`, `H11:` — physical device verdicts for S3 d vs b (H1), S5 first/second (H2), S3p/S3t d vs b (H8), and H11 micro (holey vs dense), respectively.
5. `H6:`, `H9:`, `H14:` — physical device verdicts for items measured in the simulator phase (the verdict if S10·S11 are in the device file, otherwise `not measured (physical device)`).
6. `1.0.0:` — readiness: if all gates above are within noise and the dedupe verdict is complete, "ready — user manually bumps `version` to 1.0.0 and runs `npm publish` (manual)"; otherwise "on hold — reason". Do not automatically bump the version or publish.

Finally, run `node packages/bench-harness/scripts/collect.mjs summary --dir apps/benchmark/results` to confirm summary.md is up to date, and update the wording of discipline 2 (no numbers) in the root `AGENTS.md` to reflect "physical device result files exist" (numbers remain only under `results/`).

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- Write scenarios absent from the device file as `not measured (physical device)` and do not invent verdicts.
- If H3 is outside noise, record it and hand it to the user as `blocked` (no implementation).
- The `1.0.0:` line only makes a ready/on-hold judgment; do not perform an actual bump or publish.

## Acceptance Criteria

```bash
F=apps/benchmark/results/device-verdicts.md && grep -qE "^H3:" "$F" && grep -qE "^S3:" "$F" && grep -qE "^S4:" "$F" && grep -qE "^1\.0\.0:" "$F" && grep -qE "^H4:" "$F"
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
- Do not implement positional overload, bump the `version`, or run `npm publish`. Reason: all three are user manual decisions (ADR-004·ADR-010).
- Do not change code. Reason: this step only records verdicts.
- Do not break existing tests.
