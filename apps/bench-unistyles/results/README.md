# Unistyles bench results (`apps/bench-unistyles/results/*.json`)

Only S2/S3/S4/S5 are measured with the same harness (`packages/bench-harness`) as `apps/benchmark`. The schema·measurement definitions·noise rule are the same as `apps/benchmark/results/README.md`, and this file records only the differences for this app.

File name: `<platform>-<deviceKind>-<regime>-unistyles-<yyyymmdd>.json` (e.g. `ios-simulator-release-unistyles-20260914.json`, `android-emulator-release-unistyles-20260914.json`). It is the tag attached by `--lib unistyles`, and the top level of the document contains a `lib: "unistyles"` field. Numbers without a regime tag are not used, and absolute values are not compared across regimes.

## Comparison rule: only against this app's baseline `a`

- There are only two impls. `a` = plain `StyleSheet.create` (ported as-is from `apps/benchmark`'s `a`), `unistyles` = Unistyles 3 idiom (`StyleSheet.create((theme) => …)`, variants + `useVariants`, `UnistylesRuntime.setTheme`). stylo-native is not installed.
- All `compare` entries are `unistyles` vs `a` (`tag: competitor…`). **Do not compare absolute values with other apps (`apps/benchmark`'s `a`/`b`/`d`, `apps/bench-nativewind`).**
- The Unistyles babel plugin (`root: 'src'`) replaces `react-native` View/Text imports in **all** files under `src/` with the Unistyles wrapper (registers shadow nodes via ref), regardless of whether unistyles is imported (confirmed from transform output). Therefore `a`'s components·sheets are placed in `baseline/` (outside the plugin root, no unistyles import) and are plain `StyleSheet` + `react-native` View/Text that do not pass through the plugin. The `unistyles` impl and scenario definitions are in `src/scenarios/`.
- Write verdicts only as the noise rule result in `summary.md` (within noise / faster / SLOWER), and do not move numbers·multipliers outside the JSON·summary.md.

## Implementation definitions for this app

- The scale is the same as `apps/benchmark`: S2 N=2000, S3 N=1000 ×50 ticks, S4 N=1000 ×20 flips, S5 N=1000 ×20 switches. 2 warm-up + 10 measurement rounds, rotating the impl order each round.
- All of `unistyles`'s sheets are themed (`StyleSheet.create((theme) => …)`, `src/scenarios/sheets.ts`), and their keys·values are the same as `a`'s `makeStyles` (for the theme-dependent keys card/text/title, the plugin injects the dependency). Themes are registered with the same light/dark values as `apps/benchmark` via `StyleSheet.configure({ themes: { light, dark }, settings: { initialTheme: 'light' } })` in `src/unistyles.ts`.
- S4 `unistyles`: declare `variants: { on: { true: { backgroundColor: accent } } }` on `button` and call `sv.useVariants({ on })` in the component (the plugin transforms it into a new block-scoped sheet). `check` compares the `backgroundColor` of the `sv.button` rendered by item 0 (the number Unistyles converts with processColor) to the expected color. With React Compiler on (Expo default), the plugin moves the `useVariants` call inside the block, so the compiler skips this component (confirmed from transform output). `a`'s ItemA is compiled.
- S5 `a`: create the two light/dark `StyleSheet.create` sheets at module scope and select by Context value (harness `step` commit, synchronous). S5 `unistyles`: `UnistylesRuntime.setTheme('dark'|'light')` → the C++ core recomputes dependent styles with a JS thread task and notifies JS listeners, then directly updates the props of registered shadow nodes (no item re-render). Because it happens outside the harness `step`, **the window = the `setTheme` call (t0) → the `SchemeProbe` (`useUnistyles` subscription, last child of Root) layout effect of the commit where the theme changed**, and it includes the shadow tree update (recorded in the sample `note`). The `first`/`second`/`perSwitch` indices are the same as `apps/benchmark` S5. `check` = whether the `su.card.backgroundColor` read by item 0 (the only item that re-renders on the theme commit due to its `useUnistyles` subscription) in that layout effect alternated dark/light after mount (light), plus whether all transitions committed within 2 seconds.
- `env.compilerOn`: null for the session's first scenario (S2) (before detection), then the detected value.

## Running (from `apps/bench-unistyles`)

Unistyles 3 is exclusive to Nitro Modules + New Architecture, so it cannot run in Expo Go (only `expo run:*`).

```
node ../../packages/bench-harness/scripts/collect.mjs serve --platform ios --device-kind simulator --regime release --lib unistyles --dir results --exit-on-done
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=$(ipconfig getifaddr en0):8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios --configuration Release
node ../../packages/bench-harness/scripts/collect.mjs serve --platform android --device-kind emulator --regime release --lib unistyles --dir results --exit-on-done
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=10.0.2.2:8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:android --variant release
node ../../packages/bench-harness/scripts/collect.mjs summary --dir results
```

The Android emulator accesses the host at `10.0.2.2` (alternative: `adb reverse tcp:8765 tcp:8765` then `localhost:8765`). Partial run: `EXPO_PUBLIC_BENCH_ONLY=S4,S5`. `expo run:ios` remains as a log listener after collection ends, so terminate it with `pkill -f 'expo run:ios'`. If pod installation or the Android build fails, run `npx expo prebuild --clean` and retry.
