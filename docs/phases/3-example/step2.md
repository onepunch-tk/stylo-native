# Step 2: example-advanced-screens

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-006.md](/docs/adr/ADR-006.md)
- [docs/adr/ADR-015.md](/docs/adr/ADR-015.md)
- [docs/adr/ADR-002.md](/docs/adr/ADR-002.md)
- [docs/adr/ADR-003.md](/docs/adr/ADR-003.md)
- [packages/stylo-native/README.md](/packages/stylo-native/README.md)
- [apps/example/src/theme.ts](/apps/example/src/theme.ts)
- [apps/example/app/_layout.tsx](/apps/example/app/_layout.tsx)
- [apps/example/__tests__](/apps/example/__tests__)
- [docs/conventions/expo.md](/docs/conventions/expo.md)
- [docs/conventions/react.md](/docs/conventions/react.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in the previous step carefully, understand the design intent, then work.

## Task

Goal: Fill in the 4 advanced idiom screens and the overlay (modal) check screen, and assert PASS with Jest. The verification display rule (`testID="result"` with `PASS`/`FAIL: ...`) is the same as the previous step.

1. `user-theme` — per-user dynamic theme: call `createTheme({ ...handles.light.theme, colors: { ...handles.light.theme.colors, accent: <user-selected color> } }, 'user-1')` in an event handler and keep the handle in state → `store.set(handle)` → also show scoped application of part of the screen with `<ThemeProvider theme={handle}>` → after `releaseTheme(handle)`, `store.set('light')`. Verify: while applied, background/accent match the user colors; after release, `handle.released === true`; `releaseTheme(handles.light)` (initial) returns `false`.
2. `dynamic-color` — idiom for putting a `DynamicColorIOS({ light, dark })` token (iOS) and `PlatformColor` (Android) colors into a static sheet. Verify: on iOS, whether the token is in the sheet value as-is (object identity); on Android, whether the `PlatformColor` value is present; mark actual color changes on system scheme change as a manual verification item in the screen guidance text (not automated verification). At the bottom of the screen, show the text "iOS colors only; Android `PlatformColor` and behavior on `Text` are not verified".
3. `class-component` — in a class component, use `static contextType = ThemeContext` and select the sheet with `resolveStyles(styles, this.context)` from `stylo-native/core`. Verify: the rendered background color matches the current theme value and updates after `store.set` (the Provider passes Context down, so the class component re-renders too).
4. `migration` — before/after juxtaposition: on the left, the `StyleSheet.create` + `useContext(AppThemeContext)` + `useMemo` pattern (an app-created Context); on the right, `createStyleSheet(factory)` + `useStyles`. Verify that the same input produces the same style values (same background color on both sides). Briefly show the code text on screen.
5. `modal-check` — render a themed consumer over RN `Modal` and verify that while the modal is open, the consumer inside the modal updates after a `store.set` switch (corresponds to manual check item V21; also attempt automatic PASS/FAIL judgment within the screen: lift the rendered value of the consumer inside the modal up into state for comparison).

Jest: 5 per-screen tests (`modal-check` asserts PASS to the extent that `Modal` renders in jest-expo; if not possible, that test asserts only consumer updates without the modal and records the reason in summary). `dynamic-color` checks the branch per `Platform.OS` (jest-expo defaults to iOS).

Add the list of example app screens as one line in the root `AGENTS.md`.

## Required Edges to Handle

The implementation must handle the edge/failure modes below, and the Acceptance Criteria must verify them:

- Continuing to render a released handle produces a detached build + dev warning, so right after release call `store.set('light')` and clear the handle state to null.
- Calling `createTheme` twice with the same name throws in dev (W24), so release the existing handle before creating a new one.
- `DynamicColorIOS` is a value accepted by `StyleSheet.create`, but branch to `PlatformColor`/plain color on web/Android (`Platform.select`).
- If the consumer inside the modal misses the switch, display FAIL and record it in summary (library changes go through blocked).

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
- Do not call `createTheme` during render. Reason: allowed call contexts are handler/effect (ADR-006).
- Do not break existing tests.
