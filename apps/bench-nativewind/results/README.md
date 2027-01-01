# NativeWind bench results (`apps/bench-nativewind/results/*.json`)

Only S2/S3/S4/S5 are measured with the same harness (`packages/bench-harness`) as `apps/benchmark`. The schema·measurement definitions·noise rule are the same as `apps/benchmark/results/README.md`, and this file records only the differences for this app.

File name: `<platform>-<deviceKind>-<regime>-nativewind-<yyyymmdd>.json` (e.g. `ios-simulator-release-nativewind-20260914.json`, `android-emulator-release-nativewind-20260914.json`). It is the tag attached by `--lib nativewind`, and the top level of the document contains a `lib: "nativewind"` field. Numbers without a regime tag are not used, and absolute values are not compared across regimes.

## Comparison rule: only against this app's baseline `a`

- There are only two impls. `a` = plain `StyleSheet.create` (ported as-is from `apps/benchmark`'s `a`), `nativewind` = NativeWind idiom (`className`, `dark:` variant, conditional className combination). stylo-native is not installed.
- All `compare` entries are `nativewind` vs `a` (`tag: competitor…`). **Do not compare absolute values with other apps (`apps/benchmark`'s `a`/`b`/`d`, `apps/bench-unistyles`).** The NativeWind JSX runtime wraps every `View`/`Text` in this app with an interop wrapper regardless of className, so this app's `a` is a `StyleSheet` that passed through that wrapper and differs from `apps/benchmark`'s `a`.
- Write verdicts only as the noise rule result in `summary.md` (within noise / faster / SLOWER), and do not move numbers·multipliers outside the JSON·summary.md.

## Implementation definitions for this app

- The scale is the same as `apps/benchmark`: S2 N=2000, S3 N=1000 ×50 ticks, S4 N=1000 ×20 flips, S5 N=1000 ×20 switches. 2 warm-up + 10 measurement rounds, rotating the impl order each round.
- All of `nativewind`'s color classes include a `dark:` variant (assuming themed use). Tokens (`bg/fg/accent/card`, `spacing sm/md/lg`, `borderRadius sm/md`) are defined in `tailwind.config.js` with the same light/dark values as `apps/benchmark`, and `darkMode: 'class'` (`useColorScheme().setColorScheme` throws under `media`).
- S4 `nativewind`: there are no declarative variants, so use the conditional className combination `on ? 'bg-accent …' : 'bg-card …'`. `check` normalizes the `backgroundColor` of the resolved `style` received by item 0 (`ProbeView` = a View registered with `cssInterop`) with `processColor` and compares it to the expected color.
- S5 `a`: create the two light/dark `StyleSheet.create` sheets at module scope and select by Context value (harness `step` commit, synchronous). S5 `nativewind`: `colorScheme.set('dark'|'light')` (the API wrapped by `useColorScheme().setColorScheme`) → `Appearance.setColorScheme` → native event → observable update → subscribed component re-render. Because it commits outside the harness `step`, **the window = the `colorScheme.set` call (t0) → the `SchemeProbe` layout effect of the commit where the scheme changed**, and it includes the Appearance event round trip (recorded in the sample `note`). The `first`/`second`/`perSwitch` indices are the same as `apps/benchmark` S5. `check` = whether item 0's rendered `backgroundColor` committed alternately dark/light after mount (light), plus whether all transitions committed within 2 seconds.
- `env.compilerOn`: null for the session's first scenario (S2) (before detection), then the detected value.

## Running (from `apps/bench-nativewind`)

```
node ../../packages/bench-harness/scripts/collect.mjs serve --platform ios --device-kind simulator --regime release --lib nativewind --dir results --exit-on-done
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=$(ipconfig getifaddr en0):8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:ios --configuration Release
node ../../packages/bench-harness/scripts/collect.mjs serve --platform android --device-kind emulator --regime release --lib nativewind --dir results --exit-on-done
EXPO_PUBLIC_BENCH_AUTORUN=1 EXPO_PUBLIC_BENCH_HOST=10.0.2.2:8765 EXPO_PUBLIC_BENCH_COMMIT=$(git rev-parse --short HEAD) npx expo run:android --variant release
node ../../packages/bench-harness/scripts/collect.mjs summary --dir results
```

The Android emulator accesses the host at `10.0.2.2` (alternative: `adb reverse tcp:8765 tcp:8765` then `localhost:8765`). Partial run: `EXPO_PUBLIC_BENCH_ONLY=S4,S5`. `expo run:ios` remains as a log listener after collection ends, so terminate it with `pkill -f 'expo run:ios'`.
