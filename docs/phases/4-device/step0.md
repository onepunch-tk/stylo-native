# Step 0: device-precheck

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Check whether iPhone physical device measurement (ADR-013) can begin. This phase proceeds only when there is a connected and trusted iPhone.

Procedure:
1. Run `xcrun xctrace list devices` and check whether an iPhone appears in the `== Devices ==` section (excluding the Offline and Simulators sections).
2. If present, also check pairing/trust status with `xcrun devicectl list devices`, and record the device name and iOS version in the step summary (not numbers). If developer mode is off, mark `blocked` on the grounds that the user needs to enable it.
3. If not present, leave code unchanged, record this step's status as `blocked` with `blocked_reason: "iPhone offline — connect and trust the device, then rerun this phase"`, and finish (subsequent steps do not run).

No code or doc changes.

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- If the device appears only in the Offline section, mark blocked (reason: iPhone offline).
- If the device is present but not trusted or developer mode is off, mark blocked (state the reason).

## Acceptance Criteria

```bash
xcrun xctrace list devices | awk '/== Devices ==/{f=1} /== Devices Offline ==|== Simulators ==/{f=0} f' | grep -q iPhone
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
- Do not use a simulator in place of a physical device. Reason: this phase's only regime is `ios-device-release` (ADR-013).
- Do not break existing tests.
