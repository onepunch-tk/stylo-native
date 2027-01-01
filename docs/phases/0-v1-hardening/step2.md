# Step 2: dev-finalize

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-008.md](/docs/adr/ADR-008.md)
- [docs/adr/ADR-002.md](/docs/adr/ADR-002.md)
- [packages/stylo-native/src/core/dev.ts](/packages/stylo-native/src/core/dev.ts)
- [packages/stylo-native/src/react/ThemeProvider.ts](/packages/stylo-native/src/react/ThemeProvider.ts)
- [packages/stylo-native/src/core/index.ts](/packages/stylo-native/src/core/index.ts)
- [packages/stylo-native/src/__tests__/dev-messages.test.tsx](/packages/stylo-native/src/__tests__/dev-messages.test.tsx)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: two dev finalization items. (a) add dev message W26, (b) remove `__devInfo` from the public surface.

(a) W26 — when both `store` and `theme` are passed to `ThemeProvider`, emit a dev-only `console.error` once (non-throwing, no release check).
- The type is already a discriminated union that blocks specifying both at compile time (ADR-002), but add a runtime dev warning for JS users and `as any` paths. Keep runtime precedence exactly as in the current code (if the `theme` prop is present, use it) — only add the warning.
- Add a catalog function to `packages/stylo-native/src/core/dev.ts`: `export function w26StoreAndTheme(instance: object): void` — once per Provider instance (`onceFor(instance, 'W26')` pattern), message format like existing W messages: `[stylo] W26: <what happened> → <what to do>` (e.g., `ThemeProvider received both \`store\` and \`theme\`; \`theme\` is used and the store is ignored → pass only one of them`). No throwing (throws are only the 7 kinds W10·W11·W12·W21·W23·W24·W25).
- `packages/stylo-native/src/react/ThemeProvider.ts`: call in the form `if (__DEV__ && store !== undefined && theme !== undefined) dev.w26StoreAndTheme(instance.current)`. Keep the direct `__DEV__` branch (ADR-008), no check on the release path.
- Add a test in `packages/stylo-native/src/__tests__/dev-messages.test.tsx`: render with both `store`·`theme` via `// @ts-expect-error` → `console.error` is called exactly once with the W26 wording and no throw, no additional call on re-render of the same instance, and the rendered result follows the `theme` handle.
- Update the catalog comment at the top of `dev.ts` and the `W1~W25` notation in root `AGENTS.md` to `W1~W26` (the package README will be fully rewritten in the next step, so do not touch it here).

(b) Remove `__devInfo`.
- In `packages/stylo-native/src/core/index.ts`, remove the `__devInfo` export and imports used only by it (those among `hasModuleHot`, `G`, `VERSION` not used elsewhere). Keep `__resetForTests`·`prewarm`·`__setDedupe` exports.
- In `apps/benchmark/src/scenarios/smoke/SmokeScreen.tsx`, delete `__devInfo`-dependent code (`DevInfo` type, `core.__devInfo` access, rows/logs showing that value). Keep the other PASS/FAIL checks in the smoke screen.
- `grep -rn "__devInfo" packages/stylo-native/src apps/benchmark/src` must be 0 hits.

Finally run `corepack yarn workspace stylo-native build`, then verify `lib/typescript` has no `__devInfo`.

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- W26 must not appear twice on re-render of the same Provider instance (once per instance).
- Existing paths with only `store`, only `theme`, or neither (nested inheritance) must work as before, and existing W22·W23 tests must pass.
- `dev.ts` must be accessed only via the lazy load `__DEV__ ? require('./dev') : null` — do not break the structure where dev code is removed from the release bundle.
- If removing `__devInfo` makes `hasModuleHot`·`VERSION` imports unused, remove them too (keep if used by other modules).

## Acceptance Criteria

```bash
corepack yarn workspace stylo-native build && corepack yarn workspace stylo-native tsc --noEmit && corepack yarn workspace stylo-native test && corepack yarn workspace benchmark tsc --noEmit && ! grep -rn "__devInfo" packages/stylo-native/lib/typescript apps/benchmark/src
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
- Do not make W26 a throw or add checks to the release path. Reason: throws are fixed at 7 kinds (ADR-008), and release must have no dev checks to maintain DCE and the hot path budget.
- Do not remove `__resetForTests`·`prewarm`·`__setDedupe` from `/core`. Reason: tests, benchmarks, and the real-device dedupe judgment step depend on them.
- Do not break existing tests.
