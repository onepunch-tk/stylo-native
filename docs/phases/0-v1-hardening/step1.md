# Step 1: h13-type-simplification

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-012.md](/docs/adr/ADR-012.md)
- [docs/adr/ADR-011.md](/docs/adr/ADR-011.md)
- [docs/adr/ADR-003.md](/docs/adr/ADR-003.md)
- [docs/adr/ADR-004.md](/docs/adr/ADR-004.md)
- [packages/stylo-native/src/__typetests__/api.test-d.tsx](/packages/stylo-native/src/__typetests__/api.test-d.tsx)
- [apps/benchmark/scripts/h13-tsc.mjs](/apps/benchmark/scripts/h13-tsc.mjs)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: via type-only changes, lower tsc check time to within 1.5x compared with a `StyleSheet.create` project (policy baseline, ADR-012). Keeping all type tests such as typo detection is the priority; if it cannot get within 1.5x, record the attained multiplier and hotspots and set status to `blocked`. No runtime JS or hot path changes.

Change scope: `packages/stylo-native/src/core/types.ts`, overload signatures in `packages/stylo-native/src/core/sheet.ts` (type-only), `apps/benchmark/scripts/h13-tsc.mjs`.

Procedure:
1. Run `corepack yarn workspace stylo-native build` to bring `lib/` up to date, and save hashes of runtime artifacts before the change: `find packages/stylo-native/lib/module -name '*.js' -exec md5 -q {} + | sort > /tmp/h13-before.txt` (macOS `md5`; on Linux use `md5sum`).
2. Add a `--max-ratio <n>` option to `apps/benchmark/scripts/h13-tsc.mjs`. Signature: `node scripts/h13-tsc.mjs [runs] [--max-ratio <n>]`. Behavior: as before, measure the two synthetic projects (`a` = StyleSheet.create, `d` = stylo-native) `runs` times with `tsc --extendedDiagnostics` and print the result JSON to stdout (keep existing output format). With `--max-ratio`, compute `ratio = median(d.checkTime) / median(a.checkTime)`, add `ratio`·`maxRatio` fields to the JSON, and if `ratio > n`, write a one-line reason to stderr and exit 1. Without the option, behave exactly as before (exit 0).
3. First measure the current state to establish a baseline: `cd apps/benchmark && node scripts/h13-tsc.mjs 5 --max-ratio 1.5; echo exit=$?`.
4. Find hotspots: run `node_modules/.bin/tsc -p apps/benchmark/.h13/d/tsconfig.json --generateTrace /tmp/h13-trace` in `.h13/d` and use `@typescript/analyze-trace` (npx) or the top `checkTypes`·`instantiateType` entries in the trace JSON to see which types are expensive.
5. Simplification order (stop when the earlier one is sufficient): (a) reduce the 4-type union of `FactorySheetInput`, (b) apply `ValidSheet`/`ValidStyle` only to the factory overload and keep the static overload as `S & SheetInput`, (c) simplify the mapped/conditional types of `Resolve<S>`/`VariantFnOf<D>`. After each step, `corepack yarn workspace stylo-native tsc --noEmit` must pass `src/__typetests__/api.test-d.tsx` (typo detection `@ts-expect-error`, spread downgrade, mutual assignability blocking of `ThemedSheet<A>`↔`ThemedSheet<B>`, `Args<A>` inference, Pressable misuse TS2322 — if any breaks, revert that step).
6. Rebuild and compare artifact hashes: `find packages/stylo-native/lib/module -name '*.js' -exec md5 -q {} + | sort > /tmp/h13-after.txt && diff /tmp/h13-before.txt /tmp/h13-after.txt` (must be no difference). Check with `grep -rn "@internal" packages/stylo-native/lib/typescript` that no declarations marked `@internal` remain in `lib/typescript/**/*.d.ts` (keep `stripInternal`).
7. Re-measure 5 times (AC command). If within 1.5x, complete. Otherwise write "attained ratio X.XX, hotspots: …, attempted steps: …" in `blocked_reason` and set status `blocked` (do not pass at the cost of typo detection).

Save the result JSON as `apps/benchmark/results/h13-tsc-<yyyymmdd>.json` (regime `host`). Do not write multiplier numbers in README or comments.

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- Hashes of `lib/module/**/*.js` before and after the change must be identical (type-only verification).
- Emitted `.d.ts` must continue to strip `@internal` declarations (stripInternal).
- Mutual assignability blocking of `ThemedSheet<A>`↔`ThemedSheet<B>` (phantom `__r`) must remain after simplification.
- If 1.5x is not reached, do not sacrifice typo detection; record status `blocked` + attained multiplier and hotspots.
- `h13-tsc.mjs` must preserve existing behavior (exit 0, same JSON) when `--max-ratio` is absent.

## Acceptance Criteria

```bash
corepack yarn workspace stylo-native build && corepack yarn workspace stylo-native tsc --noEmit && corepack yarn workspace stylo-native test && cd apps/benchmark && node scripts/h13-tsc.mjs 5 --max-ratio 1.5 > results/h13-tsc-$(date +%Y%m%d).json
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
- Do not delete or weaken assertions in `src/__typetests__/api.test-d.tsx`. Reason: keeping typo detection takes priority over the tsc budget (ADR-012). If the budget is not met, blocked is the correct result.
- Do not make changes that alter runtime JS (`lib/module/**/*.js`). Reason: this step is type-only, and runtime changes invalidate the benchmark baseline.
- Do not break existing tests.
