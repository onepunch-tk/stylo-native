# Step 1: example-basic-screens

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-003.md](/docs/adr/ADR-003.md)
- [docs/adr/ADR-004.md](/docs/adr/ADR-004.md)
- [docs/adr/ADR-002.md](/docs/adr/ADR-002.md)
- [docs/adr/ADR-011.md](/docs/adr/ADR-011.md)
- [packages/stylo-native/README.md](/packages/stylo-native/README.md)
- [apps/example/src/theme.ts](/apps/example/src/theme.ts)
- [apps/example/app/_layout.tsx](/apps/example/app/_layout.tsx)
- [apps/benchmark/src/scenarios/smoke/SmokeScreen.tsx](/apps/benchmark/src/scenarios/smoke/SmokeScreen.tsx)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Fill in the 4 basic idiom screens and have each screen verify expected/actual itself and display `PASS`/`FAIL` text. Assert PASS for each screen with Jest (jest-expo + testing-library).

Screens (routes are the placeholder files from the previous step):
1. `static` — `createStyleSheet({...})` static sheet. Verify: `useStyles(styles)` returns the same object (identity) and the background color applied to `View` equals the declared value.
2. `themed` — `createStyleSheet((t) => ({...}))` + `const s = useStyles(styles)`. Verify: the rendered background color equals the current theme's (`useTheme()`'s handle.theme) color; on re-render with the same theme, `s` is the same object (keep the previous value in a ref).
3. `variants` — themed sheet with `variants({ base, axes: { tone: { primary, secondary }, size: { sm, md } , disabled: { true: {...} } }, defaults: { tone: 'primary' } })`. Toggleable state (useState) for the enum axis and boolean axis, and `s.button({ tone, size, disabled })` calls. Verify: the expected style per combination (background color·padding·opacity) matches rendered values; `s.button()` (no args) is the same object as the defaults combination.
4. `theme-switch` — switching with `store.set('dark')`/`store.set('light')` and display of the system-scheme tracking state (`Appearance.getColorScheme()`). Verify: after switching, `useTheme().name` and rendered background color match expectations.

Verification display rule: each screen computes `expected`/`actual` and renders `PASS` if they match, otherwise `FAIL: <item>`, in `testID="result"` (smoke screen style). Do not read rendered style values in `onLayout` or `useLayoutEffect`; compare the style object used for rendering (`s.card.backgroundColor`) with the theme value (reading sheet values is normal even under the dev Proxy).

Jest: 4 files `apps/example/__tests__/<screen>.test.tsx` — render the screen component inside `<ThemeProvider store={store}>` and `await screen.findByText('PASS')`. The `theme-switch` test re-checks PASS after `act(() => store.set('dark'))`. Prevent store state leaking between tests by resetting with `act(() => store.set('light'))` in `afterEach`.

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- variants screen: do not put undeclared values (e.g. `tone: 'tertiary'`) in the UI (subject to dev warning W15) — expose only declared values in the UI.
- themed screen: in dev, reading the themed sheet object (`styles.card`) directly warns and returns undefined, so read only through the `useStyles` result.
- theme-switch: `store.set` only in event handlers/effects; in tests inside `act()`.
- Isolate store state between screens in Jest (return to light in `afterEach`).

## Acceptance Criteria

```bash
corepack yarn install && corepack yarn workspace example tsc --noEmit && corepack yarn workspace example test && cd apps/example && npx expo-doctor && npx expo export --platform ios --platform web && ! grep -rl "\[stylo\]" dist/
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
- Do not change the library (`packages/stylo-native/src`). Reason: the example uses only the public API.
- Do not mix multiple idioms in one screen. Reason: one idiom per screen is a requirement of the learning example (PRD example-app).
- Do not break existing tests.
