# Step 1: device-release-measurement

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-013.md](/docs/adr/ADR-013.md)
- [docs/adr/ADR-007.md](/docs/adr/ADR-007.md)
- [apps/benchmark/results/README.md](/apps/benchmark/results/README.md)
- [packages/bench-harness/scripts/collect.mjs](/packages/bench-harness/scripts/collect.mjs)
- [packages/bench-harness/scripts/check-gates.mjs](/packages/bench-harness/scripts/check-gates.mjs)
- [apps/benchmark/app.json](/apps/benchmark/app.json)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Collect all scenarios in the iPhone physical device release regime (`ios-device-release`), recollect S3/S4/S5/S9 with compiler off, then check gates with check-gates (ADR-013; re-confirm S3 compiler on and S4 compiler off first). If a gate is slower outside noise, architecture review is needed, so set status `blocked`.

Prerequisite: `corepack yarn workspace stylo-native build`, and verify `expo.experiments.reactCompiler` in `apps/benchmark/app.json` is `true`. The device and host must be on the same Wi-Fi (host IP: `ipconfig getifaddr en0`); allow local network permission when running the app.

1. Compiler on full collection:
```bash
cd apps/benchmark
node ../../packages/bench-harness/scripts/collect.mjs serve --platform ios --device-kind device --regime release --dir results --exit-on-done &
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=$(ipconfig getifaddr en0):8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios --device --configuration Release
```
(If `--device` shows multiple devices, specify the name.) All scenarios (S1, S8, S2, S3, S3p, S3t, S4, S5, S7, S9, S10, S11, H7, H10, H11, H12) must go into `results/ios-device-release-<yyyymmdd>.json`. If the device locks or the app goes to the background, measurements are contaminated, so keep the screen on.
2. Compiler off: change `expo.experiments.reactCompiler` in `app.json` to `false`, rebuild and collect with `EXPO_PUBLIC_BENCH_ONLY=S3,S4,S5,S9` (`collect.mjs serve ... --compiler off`) → `results/ios-device-release-compiler-off-<yyyymmdd>.json`. When finished, be sure to restore `app.json` to `true` (verify with diff).
3. `node ../../packages/bench-harness/scripts/collect.mjs summary --dir results`.
4. Gates: `node ../../packages/bench-harness/scripts/check-gates.mjs results/ios-device-release-<date>.json` (S3 on first) and `... results/ios-device-release-compiler-off-<date>.json` (S4 off first). If either is `SLOWER (outside noise)`, set status `blocked` and record which gate and which file in `blocked_reason` (without numbers).
5. Add a one-line device regime definition to `results/README.md` (the device name and iOS version are in the JSON `env`).

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- The AC verifies restoration of the compiler setting in `app.json` (`"reactCompiler": true`).
- Device lock, background, and low power mode contaminate measurements, so keep the screen on during collection and turn off low power mode.
- If HTTP collection fails, save the Xcode console/`os_log` to a file and fall back to `ingest --platform ios --device-kind device --regime release`.
- The compiler off file must also contain S3/S4/S5 so check-gates judges without `missing`.

## Acceptance Criteria

```bash
ON=$(ls -t apps/benchmark/results/ios-device-release-[0-9]*.json | head -1) && OFF=$(ls -t apps/benchmark/results/ios-device-release-compiler-off-*.json | head -1) && test -s "$ON" && test -s "$OFF" && node packages/bench-harness/scripts/check-gates.mjs "$ON" && node packages/bench-harness/scripts/check-gates.mjs "$OFF" && node -e "const j=require(process.argv[1]);if(j.deviceKind!=='device'||!(j.scenarios&&j.scenarios.S9)){console.error('device file must have deviceKind=device and S9');process.exit(1)}" "$PWD/$ON" && grep -q '"reactCompiler": true' apps/benchmark/app.json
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
- Do not change library or scenario code. Reason: physical device results must be compared against the same code as existing simulator results.
- If a gate is outside noise, do not keep re-measuring to try to pass it. Reason: if one remeasurement reproduces it, it becomes an architecture review subject and a user decision (blocked).
- Do not break existing tests.
