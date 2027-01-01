# Bench result file schema (`apps/benchmark/results/*.json`)

This JSON is the baseline for later regression tests. Collection: `packages/bench-harness/scripts/collect.mjs` (serve = receive HTTP POST, ingest = extract `STYLO_BENCH` lines from a log file; the default for `--dir <results dir>` is `results/` in the current working directory). Summary: `node ../../packages/bench-harness/scripts/collect.mjs summary --dir results` → `summary.md`.

File name: `<platform>-<deviceKind>-<regime>[-compiler-off][-<lib>]-<yyyymmdd>.json` (e.g. `ios-simulator-release-20260914.json`, `ios-device-release-20260914.json`, `android-emulator-release-20260914.json`, `ios-simulator-dev-20260914.json`). `<lib>` is the tag that competitor library apps attach via `--lib <tag>`, and this app (stylo) has no tag. If the name is the same, it is overwritten per scenario (`receivedAt`).

`h13-tsc-<yyyymmdd>.json` is the output of `scripts/h13-tsc.mjs` (tsc type-check time·instantiations comparison), has a separate schema different from the one below, and is excluded from `summary` aggregation.

```jsonc
{
  "schemaVersion": 1,
  "platform": "ios", "deviceKind": "simulator", "regime": "release", "compiler": "on", "date": "20260914",
  "commit": "<git short hash at collection>", "collectedAt": "ISO",
  "env": {                       // collected by the app at runtime (STYLO_BENCH_START / each scenario line)
    "platform": "ios", "os": { "systemName": "iOS", "osVersion": "26.5", "interfaceIdiom": "phone" }, // Android: Model, Brand, Release
    "deviceName": "…", "executionEnvironment": "bare|storeClient",
    "rn": "0.86.3", "react": "19.2.3", "expo": "57.0.22",
    "hermes": { "OSS Release Version": "…", "Build": "…", "Bytecode Version": 0, "Static Hermes": "…" }, // HermesInternal.getRuntimeProperties()
    "newArch": true, "dev": false, "compilerOn": true, "commit": "<EXPO_PUBLIC_BENCH_COMMIT at bundle time>",
    "statsKeys": ["js_totalAllocatedBytes", …]   // HermesInternal.getInstrumentedStats() keys (null if absent)
  },
  "scenarios": {
    "S2": {
      "v": 1, "scenario": "S2", "title": "…", "unit": "ms|ns|bytes", "primary": "render", "lowerIsBetter": true,
      "config": { "warmup": 2, "rounds": 10 },
      "compare": [{ "target": "d", "baseline": "b", "metric": "render", "tag": "parity" }],
      "impls": {
        "a": { "label": "StyleSheet.create", "samples": [
          { "round": 0, "metrics": { "render": 12.3, "mount": 20.1 }, "steps": [/* step-based only */], "alloc": { "js_totalAllocatedBytes": 0, … } | null, "check": true, "note": "…" }
        ] }
      },
      "env": { … }, "startedAt": "ISO", "durationMs": 0, "receivedAt": "ISO"
    }
  }
}
```

## Measurement definitions

- `render` (S2) / step values (S3·S4·S5 `steps`): `performance.now()` immediately before setState (t0) → the last `useLayoutEffect` of that commit. Includes JS render + Fabric shadow tree commit + Yoga layout, excludes native mount (main thread). release is `ReactFabric-prod`, so there is no `Profiler.onRender`.
- `mount` (S2): t0 → the last `onLayout` (container + last item, 2 events). Up to delivery of the layout event.
- S3 `total` = sum of 50 ticks, `perTick` = median. S4 `total` = sum of 20 flips. S5 `first` = 1st transition (light→dark, cold: a new handle via `createTheme` each run), `second` = 3rd transition (→dark, warm), `perSwitch` = median of the 2nd–20th.
- S9 `first`/`second` = the same transition measurements as S5 (1st·3rd →dark), but 90% of sheet keys are static values that do not read the theme (including nested objects·arrays), and each run starts with an empty cache after `__resetForTests()` with run-specific `defineThemes`·defs (one impl `d`, no compare). The dedupe on (`d-on`) vs off (`d-off`) comparison results from the H4 on-device re-verdict remain in `ios-device-release-20260914.json`·`device-verdicts.md`, and after the verdict (no effect) the dedupe code and `__setDedupe` were deleted.
- S10 `mount` = t0→last `onLayout` (container + last card), 100 animated cards (Reanimated `Animated.View` + `useAnimatedStyle`, one shared value per card) × 50 defs, light↔dark transitions ×4 (`createTheme(dark)` each run). `first`/`switch` = t0→commit of the 1st (→dark cold)·2nd (→light warm) transition (same window as S5 `steps`). `settleFirst`/`settle` = t0→the microtask after the passive effect of the same transition (the microtask after the one where serialization of the worklet capture object occurs in release, so it includes capture cost). impl: `whole-sheet-*` = the worklet captures the whole `useStyles` result `s`, `primitives-*` = captures only the `s.card.backgroundColor` string extracted during render (deps `[s]`); `-s` = 8 keys, `-l` = 48 keys (all read theme colors, so no dedupe sharing). `check` = whether the captured value read by card 0's `useAnimatedReaction` on the UI runtime equals the card color of the expected theme (H9). Because the worklets' serializable cache is based on object identity, warm transitions are cache hits thanks to stylo's stable identity, and only cold (`settleFirst`) scales with sheet size.
- S11 `switch` = t0→last `useLayoutEffect` of one commit that calls the app root `ThemeProvider`'s `store.set('dark')` in the same tick as the harness step (same window as S5 `steps`), `rerendered` = the number of themed consumers (`useStyles` + `View`) whose layout effect ran in that commit (reset to 0 just before the transition). Each run mounts a fresh `NavigationContainer` + native stack (`@react-navigation/native-stack`, no header·animation none) and pushes from Screen1 (initial) to Screen5 (each push after that screen's `onLayout`) for a 5-deep stack, with 200 consumers per screen. impl `freeze-off`/`freeze-on` = set `react-native-screens` `enableFreeze(false|true)` before mounting the container and restore the original value after the run. `check` = whether the background color recorded by the focused Screen5 in the transition commit equals the dark theme's `bg` (unfocused screens are not checked). With freeze-on, unfocused screen consumers are hidden by react-freeze (Suspense) and do not receive the transition, and `rerendered` records that fact — in Fabric, native-stack does not freeze the screen directly below the focused one (Screen4) (confirmed in source), so freeze-on's `rerendered` is for 2 screens' worth (H14).
- S1 `ms` = creating 500 sheets. S8 `ms` = module `require` of 200 sheets (3 copies = 3 samples). S7 = Hermes stats delta (bytes, no forced GC → approximate after churn). H7/H10/H11/H12 `ns` = ns/op (1e6 repetitions).
- `alloc`: numeric key delta of `HermesInternal.getInstrumentedStats()` before and after the run (S6).
- `check`: correctness (S4/S5 record the rendered value in a layout effect and verify it; used for compiler on/off comparison).

## Procedure

2 warm-up rounds + 10 measurement rounds (S8 is 0+3, S7 is 0+1). In each round, rotate the impl order (A/B/A/B interleave). Between runs, unmount and wait 150ms (no forced GC possible). median·p95 (linear interpolation)·noise rule verdict are computed by `collect.mjs` (rules at the top of `summary.md`).

## dev regime (`ios-simulator-dev`)

- `ios-simulator-dev` = Metro dev bundle (`__DEV__` true), includes dev Proxy·sheet freeze·HMR stash·dev checks, Hermes unoptimized bytecode. Do not compare numbers with release files (`ios-simulator-release-*`). Its purpose is the rationale for "do not benchmark in dev" and confirmation that the dev/release difference is explained by dev Proxy·freeze (H6); verdicts record only d vs b compare results within the dev regime (S2/S3/S4/S5, `expo run:ios` Debug configuration).
- `H6(ios-simulator-dev): S3 d vs b = within noise, S5 second d vs b = within noise`.

## device regime (`ios-device-release`)

- `ios-device-release` = the main measurement regime on a physical iPhone release build (`expo run:ios --device --configuration Release`, embedded bundle, `collect.mjs serve --device-kind device`). The device name·iOS version·Hermes information are in the JSON `env`. All scenarios are in the compiler on file (`ios-device-release-<date>.json`); the compiler off re-check (`ios-device-release-compiler-off-<date>.json`, `EXPO_PUBLIC_BENCH_ONLY=S3,S4,S5,S9`) contains only S3·S4·S5·S9. The `-post-dedupe` suffix files are remeasurements to confirm no regression for UC-10 5a after deleting the dedupe code (same device·same regime, named via `--out`), and the pre-deletion files are preserved as the basis for the H4 verdict. Do not compare absolute values with simulator·emulator files (only within the same regime·same device).

## Running

```
# collector (run from apps/benchmark; check host LAN IP: ipconfig getifaddr en0)
node ../../packages/bench-harness/scripts/collect.mjs serve --platform ios --device-kind simulator --regime release --dir results --exit-on-done
# app (environment variables at bundle time)
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=<ip>:8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios --configuration Release
# partial run (e.g. compiler off S4): EXPO_PUBLIC_BENCH_ONLY=S4
# dev regime (H6): serve --regime dev + EXPO_PUBLIC_BENCH_ONLY=S2,S3,S4,S5 npx expo run:ios (default Debug configuration = Metro dev bundle)
# collect from logs (dev/Metro, logcat, os_log): node ../../packages/bench-harness/scripts/collect.mjs ingest --file log.txt --platform … --device-kind … --regime … --dir results
# verdict on the 3 gates (S3 d vs b total, S4 d vs a total, S5 d vs b second; exit 1 if SLOWER (outside noise) or a scenario·impl is absent (missing)): node ../../packages/bench-harness/scripts/check-gates.mjs results/<file>.json
```
