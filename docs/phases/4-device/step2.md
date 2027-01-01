# Step 2: dedupe-verdict

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-009.md](/docs/adr/ADR-009.md)
- [docs/adr/ADR-007.md](/docs/adr/ADR-007.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [packages/stylo-native/src/core/dedupe.ts](/packages/stylo-native/src/core/dedupe.ts)
- [packages/stylo-native/src/core/sheet.ts](/packages/stylo-native/src/core/sheet.ts)
- [apps/benchmark/src/scenarios/bench/s9-dedupe90.tsx](/apps/benchmark/src/scenarios/bench/s9-dedupe90.tsx)
- [apps/benchmark/results/summary.md](/apps/benchmark/results/summary.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Decide whether to keep or delete dedupe from the physical device S9 (`d-on` vs `d-off`, `first`/`second`) results and execute the decision (ADR-009). Use only the compare rule: if `d-on` is `faster (outside noise)` than `d-off`, "has effect"; otherwise (`within noise` or `SLOWER`), "no effect".

Checking the verdict: after `node packages/bench-harness/scripts/collect.mjs summary --dir apps/benchmark/results`, read the S9 `H4/90` (second) and `H4/90 first` verdicts for the device file in `summary.md`. If either metric is `faster (outside noise)`, it has an effect.

No effect → delete code (cold path only, hot path unchanged):
- Remove the canonical comparison and `shallowEq2` and the `__setDedupe` switch from `packages/stylo-native/src/core/dedupe.ts` (delete the module if it becomes empty), and remove the `__setDedupe` export from `src/core/index.ts`.
- Remove the `canonical` slot field of `ThemedSheet` and the branches referring to canonical in `buildSheet`/`fillEntry` (also remove the rule that builds the initial slot first if it was canonical-only). Confirm with diff that the hot path (`useStyles`/variant calls) changes nothing since it reads only `def.slots[h.i]`·`entries[idx]`.
- Delete related Jest (`dedupe` tests and uses of `__setDedupe`) and the S5 `dn` impl and S9 `d-off` impl (and their compare entries) in `apps/benchmark`. S9 may keep only `d-on` and rename it to `d`.
- Add an item "remove dedupe (no effect per physical device static-90 re-verdict)" to `packages/stylo-native/CHANGELOG.md` (no numbers).

Has effect → keep the code, and add "keep dedupe (physical device static-90 re-verdict)" to CHANGELOG.

Either way, create `apps/benchmark/results/device-verdicts.md` and write one line in the first-line block: `H4: <has effect|no effect> — regime ios-device-release, file <name>, second=<verdict>, first=<verdict>, action=<delete code|keep>` (no numbers).

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- After deletion, the initial theme sheet must still be assembled with a single `StyleSheet.create` and key order must match across themes (preserve rules other than dedupe).
- Also clean up benchmark scenarios that imported `__setDedupe` (S5 `dn`, S9 `d-off`) so that `benchmark tsc` passes.
- Confirm in the deletion diff that hot path files (`useStyles`·variant call paths) did not change.
- If the device file has no S9 (missed in the previous step), the verdict cannot be made → blocked.

## Acceptance Criteria

```bash
corepack yarn workspace stylo-native build && corepack yarn workspace stylo-native tsc --noEmit && corepack yarn workspace stylo-native test && corepack yarn workspace benchmark tsc --noEmit && grep -q "^H4:" apps/benchmark/results/device-verdicts.md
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
- Do not leave dedupe as a "default off" switch. Reason: if it has no effect, deleting the code is the confirmed decision (ADR-009).
- Do not decide from simulator S9 results. Reason: the only verdict regime is `ios-device-release`.
- Do not break existing tests.
