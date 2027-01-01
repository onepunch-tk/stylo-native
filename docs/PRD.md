# stylo-native PRD

> **Created**: 2026-09-14 | **Platform**: Mobile | **Document Version**: 0.1 | **Author**: prd-generator

---

## 1. Project Overview

### 1.1 Purpose
Consolidate and harden `stylo-native` — a pure-JS React Native styling library that adds theme + declarative variants + caching + TypeScript on top of the same mental model as `StyleSheet.create` (module-scope declarations, plain `View`/`Text`) — from a validated prototype into a publishable v1 (0.1.0 → 1.0.0 after real-device verdicts). The baseline is `StyleSheet.create`, and priorities are fixed as non-negotiable: 1 runtime perf, 2 allocation, 3 RN compatibility, 4 predictability, 5 types, 6 DX, 7 feature count. Unmeasured numbers are treated only as hypotheses.

### 1.2 Background & Motivation
Phases 1–6 (design → prototype → benchmark) are complete (`docs/design/` at git commit 18dc754). Phases 1–4 fixed architecture family A (no global style-ID registry, definition is identity and owns its own cache), the public API, and internal data structures (decisions D1~D73). The Phase 5 prototype passed tsc strict, Jest (native+web), both Jest presets on the packed tarball, React Compiler snapshots, expo-doctor, iOS/Android/web smoke, and release DCE gates (D74~D77). The Phase 6 benchmark measured 13 scenarios on iOS simulator release (compiler on/off) and Android emulator release; all three review gates (S3 d vs b `total`, S4 d vs a `total`, S5 d vs b `second`) did not trigger, so the architecture was retained (D78~D83). Hypothesis verdicts: H1·H2·H3·H8·H11 pass, H5 partial pass, H4·H7·H10·H12·H13 fail (actions decided as D78·documentation·D80·D80·D79 respectively), H6·H9·H14 unmeasured. There are no real-device (ios-device-release regime) numbers yet (the iPhone is Offline). Now move that design into PRD → ADR → ARCHITECTURE → phases and consolidate and harden it into a v1 library. After this document is generated, `docs/design` is deleted (the originals remain in git history) and doc references in code comments are removed.

### 1.3 Target Users
| Persona | Description | Usage Context |
| --- | --- | --- |
| app-developer | Library user. A developer building an Expo or RN CLI app, either migrating from `StyleSheet.create` or starting a new app that needs theme·variants. | New Architecture only, RN ≥ 0.82, Hermes, React Compiler on (Expo default) or off (RN CLI). Installs with `npx expo install stylo-native`, declares sheets at module scope, and adds only one line of `useStyles` in components. |
| maintainer | The person maintaining the library and benchmark harness. Responsible for measurement, verdicts, and release, and does not change D1~D83. | yarn 4 workspaces monorepo (`packages/stylo-native`, `apps/benchmark`, new `apps/example`·competitor benchmark apps·`packages/bench-harness`). Judges regressions by regime labels and noise rule, and performs npm publish and 1.0.0 promotion manually. |
| end-user | The end user of an app using stylo-native. Does not touch the library API directly and only experiences the results of theme switching and per-user themes. | Expects the screen to change consistently when switching light/dark, following the system dark mode, or applying a custom accent theme, while input and navigation state are preserved. |

### 1.4 Key Constraints
- Seven priorities are fixed (non-negotiable): 1 runtime perf, 2 allocation, 3 RN compatibility, 4 predictability, 5 types, 6 DX, 7 feature count. On conflict, the lower number wins.
- pure JS: no native code or Rust. In `react-native`, only the public `StyleSheet` is imported from one module (`src/core/rn.ts`); deep imports are forbidden.
- New Architecture only: `peerDependencies: { react: '*', 'react-native': '>=0.82' }` (D83: from 0.82 legacy architecture cannot be disabled, and WeakRef works only on New Arch). No upper bound.
- `npx expo install` compatible: no dependencies, no postinstall → must be installable with npm/yarn/bun/pnpm.
- Correctness with React Compiler both on and off: the same behavior on Expo (compiler on) and RN CLI (off, `inlineRequires`).
- No unmeasured numbers: before real-device release measurements, no performance number may be stated as fact. This applies to docs, PRs, comments, and README alike. Verdicts only as pass/fail/partial/unmeasured with a regime tag.
- dev/release branching is direct `__DEV__` branching in each module (no `process.env.NODE_ENV` fallback, D74). Bundlers outside Metro must define `__DEV__` (package README requirement).
- Policy values are written as policy values: sweep 64, defConstructions 500, variant size 256, sheet keys 64, live themes 64. The tsc check time budget is 1.5× relative to a `StyleSheet.create` project (D79).
- Decisions D1~D83 are non-negotiable. The PRD only translates decisions into features and constraints and does not reopen them. If a new decision is needed, record it as an assumption/open item.
- No shortcuts on the hot path: `useStyles`/`resolveStyles`/variant calls follow the fixed operation list exactly (no Proxy·getter·Map·Symbol keys·computed string (except variant axes)·allocations).

### 1.5 Out of Scope
- native code·Rust·ShadowTree accelerator (separate package roadmap, D9·D34).
- Reassure adoption (release is `ReactFabric-prod` and has no `Profiler.onRender`, so a custom harness is used, D77).
- dev build performance claims (H6 is measured once in the dev regime only to identify the 'cause of the difference').
- 4-combination (compiler on/off × dev/release) × 3-platform matrix (D77).
- real Android device measurement (D77: Android is only an emulator reference measurement).
- automated npm publish, automated 1.0.0 bump (both manual by the user).
- compound variants (D69), runtime dimensions (fontScale·breakpoint·insets, D5), `createStylo` factory (D62), ESLint plugin (D34), FinalizationRegistry (D40) — see deferred_features.

---

## 2. User Roles & Permissions

### 2.1 Role Definitions
| Role | Description | Key Permissions |
| --- | --- | --- |
| app-developer | Developers who install stylo-native and use it in apps (Expo/RN CLI, New Architecture, RN ≥ 0.82). | Declare static sheet·themed sheet, select with `useStyles`, call variants, switch the global theme with `defineThemes`/`store.set`, manage per-user themes with `createTheme`/`releaseTheme`, diagnose misuse with dev messages, learn idioms from the package README and example app |
| maintainer | The person maintaining the library, benchmark harness, competitor benchmarks, and example app, and performing measurement, verdicts, and release. | Run benchmark scenarios and collect result JSON, judge regressions with noise rule·gate, perform real-device measurement and decide D78 (dedupe removal)·D82 (positional), verify tarball·package-manager installation, prepare LICENSE·repository field·dry-run, manual npm publish and 1.0.0 promotion |
| end-user | The end user of an app using stylo-native. | Experience the results of theme switching (manual and following system dark mode) and per-user theme application. No direct library API use |

### 2.2 Permission Matrix
| Role | Library API | Benchmark Measurement | Release |
| --- | --- | --- | --- |
| app-developer | Full use of the public surface (`stylo-native`, `stylo-native/core`). `@internal` fields and `__resetForTests` are test/internal only | Read-only access to result JSON and regime verdicts | None (install from npm only) |
| maintainer | Source changes (within D1~D83), dev message catalog management (keep W numbers), type simplification (H13) | Add and run scenarios, record result JSON per regime, judge noise rule·gate, real-device measurement, record D78·D82 verdicts | Prepare LICENSE·repository field·dry-run·PM installation verification. Publish and 1.0.0 promotion are run manually by the user (no automation) |
| end-user | None (experienced indirectly through the app) | None | None |

---

## 3. Use Cases

### 3.1 Use Case Inventory
| ID | Use Case (Goal) | Primary Actor | Level | Format |
| --- | --- | --- | --- | --- |
| UC-1 | Declare a static sheet and use it exactly like `StyleSheet.create` | app-developer | user-goal | casual |
| UC-2 | Declare a themed sheet and select the current theme's sheet with `useStyles` | app-developer | user-goal | fully-dressed |
| UC-3 | Call declarative variants to get a cached entry | app-developer | user-goal | fully-dressed |
| UC-4 | Switch the app's theme globally (manual switching and following system dark mode) | end-user | user-goal | fully-dressed |
| UC-5 | Create, apply, and release per-user dynamic themes | app-developer | user-goal | fully-dressed |
| UC-6 | Migrate a `StyleSheet.create` codebase to stylo-native | app-developer | user-goal | casual |
| UC-7 | Diagnose library misuse with dev messages | app-developer | user-goal | casual |
| UC-8 | Measure benchmark scenarios and judge regressions with regime·noise rule·gate | maintainer | user-goal | fully-dressed |
| UC-9 | Install stylo-native with any package manager | app-developer | user-goal | casual |
| UC-10 | Judge dedupe removal, positional overload, and 1.0.0 readiness via real-device release measurement | maintainer | user-goal | fully-dressed |
| UC-11 | See and learn one idiom per screen in the example app | app-developer | user-goal | casual |

### 3.2 Use Case Details

### UC-1: Declare a static sheet and use it exactly like `StyleSheet.create` (user-goal / app-developer)
A developer calls `createStyleSheet(obj)` at module scope to obtain a static sheet. The return value is the very same object that passed through `StyleSheet.create` (identity), read directly as `styles.row` without a hook. If the sheet contains a `variants(...)` key, only the plain-key subset is passed to `StyleSheet.create`, and the variants key is replaced in place with a closure. Typo keys become compile errors at the same level as RN through the `S & SheetInput` constraint. Keys whose value is a function (escape hatch) pass through as-is and run on every render without caching.

_Promotion trigger: when a static sheet combines with theme·runtime dimensions, or when a registration path other than `StyleSheet.create` appears, promote to fully-dressed_


### UC-2: Declare a themed sheet and select the current theme's sheet with `useStyles` (user-goal / app-developer)
- **Scope**: stylo-native library (core build/slot cache + React adapter)
- **Level**: user-goal
- **Primary Actor**: app-developer
- **Stakeholders & Interests**:
| Stakeholder | Interest |
| --- | --- |
| app-developer | Wants to add only one line `const s = useStyles(styles)` to a component to get the per-theme sheet, with hot path cost within noise rule of baseline b |
| end-user | When the theme changes, the screen updates consistently and input·navigation state is preserved |
| maintainer | The invariant is maintained that the release hot path has no library allocations and no Proxy·Map·Symbol keys·computed string (except axes) |
- **Preconditions**:
  - `defineThemes(themes, initial)` has run exactly once at module scope in the app
  - The `declare module 'stylo-native' { interface StyloTheme extends AppTheme {} }` augmentation is declared
  - At the root there is a `<ThemeProvider store={store}>` (bridge), or if absent, the fallback `store.initial` is used
- **Minimal Guarantee**: Even if selection fails, it does not record a sheet for the wrong theme into the cache (detached build). In dev, a dev message identifying the cause is emitted once
- **Success Guarantee**: The caller receives a sheet object whose identity is fixed per (themed sheet, ThemeHandle). A second consumer in the same render pass is a slot hit, and switching the theme back returns the same object
- **Trigger**: A component calls `useStyles(styles)` during render
- **Main Success Scenario**:
  1. The developer declares a themed sheet at module scope as `createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg }, ... }))` (the factory is not called at this point, so import order relative to the theme module does not matter)
  2. At the top of the component, calls `const s = useStyles(styles)`
  3. The library checks `styles instanceof ThemedSheet` to confirm it is themed, then reads the current ThemeHandle with `useContext(ThemeContext)` (if no Provider, `store.initial`)
  4. Reads `def.slots[h.i]`; if a slot exists and `slot.handle === h`, returns `slot.sheet` (release hot path: 0 library allocations)
  5. If no slot exists, runs `factory(h.theme)` once on the cold path to derive and validate meta, registers all plain keys in one `StyleSheet.create` call (same key order across themes), assembles the sheet, and writes synchronously to the slot (builds only the selected theme)
  6. The component passes `s.card` to the `style` prop. Fabric bails out with a single identity comparison
- **Extensions**:
- **3a** — Resolving a themed sheet before `defineThemes`
  - In dev, throws with W25
  - In release, no check is performed (documented programmer error)
- **3b** — No Provider (Jest, Storybook, root not set)
  - Uses fallback `store.initial` (never reads `store.get()` during render)
  - Renders with the initial theme without warning
- **4a** — The selected handle was already released by `releaseTheme` (stale handle in a nested Provider, handle remaining in state)
  - The `slot.handle === h` check fails and `h.released` is true, so it goes to a detached build (no cache write, rebuild every render)
  - In dev, outputs W3 once
- **5a** — The factory throws (W10), returns the same object twice (W11), or key·kind·variant shape differs across themes (W12)
  - In dev, throws with the corresponding W message and fails the first selection render (does not silently render wrong styles)
- **2a** — Reading a themed definition's style key directly without `useStyles` (`styles.card`)
  - Types: `ThemedSheet<R>` has no keys, so it is a compile error
  - dev runtime: the dev Proxy outputs W1 once and returns `undefined` (no throw)
- **2b** — Passing a spread definition such as `{...styles}`
  - The brand is lost, so it falls through to static passthrough and outputs W2 once in dev
- **Sub-variations**: A class component reads the same slot via `static contextType = ThemeContext` + `resolveStyles(styles, this.context ?? store.initial)` (`stylo-native/core`); passing the selected sheet down as a prop (`StylesOf<typeof styles>`) is equally valid; passing a static sheet to `useStyles` branches before `useContext` and returns it as-is (does not become a Context consumer)


### UC-3: Call declarative variants to get a cached entry (user-goal / app-developer)
- **Scope**: stylo-native library (variant declaration types + variant table + closure)
- **Level**: user-goal
- **Primary Actor**: app-developer
- **Stakeholders & Interests**:
| Stakeholder | Interest |
| --- | --- |
| app-developer | Wants axis values checked at compile time and the call result to be a single cached object, more predictable than a `[s.base, cond && s.x]` array |
| maintainer | Wants variant call cost to remain within noise rule of hand-written arrays (baseline a) (gate S4) |
- **Preconditions**:
  - A `variants({ base?, axes, defaults? })` key is declared in the sheet (static or themed)
  - If themed, UC-2 selection is complete and `s` is available
- **Minimal Guarantee**: An undeclared value does not throw and returns the entry at the default ordinal
- **Success Guarantee**: Returns a frozen (dev) entry whose identity is fixed per (themed sheet, ThemeHandle, mixed-radix index). Only rendered combinations are created lazily
- **Trigger**: The component calls `s.button({ tone, disabled })` or `s.button()`
- **Main Success Scenario**:
  1. The developer declares axes such as `axes: { tone: { primary: {...}, ghost: {...} }, disabled: { true: {...} } }`. An axis whose keys ⊆ {'true','false'} is classified as a boolean axis; the `false` branch is synthesized as `{}` and defaults to false
  2. The type `Args<A>` enforces axis names and values as a union (unknown keys·values are compile errors)
  3. When called with no arguments, returns `entries[defaultIndex]` directly
  4. When arguments are present, reads `args[axis]` in axis declaration order to obtain ordinals and computes `idx = Σ ordinal_j × stride_j` (mixed-radix index)
  5. Returns `entries[idx]` if present; otherwise composes base → axis declaration order (later overrides earlier), registers with `StyleSheet.create({ e }).e`, and stores it in the entry
- **Extensions**:
- **4a** — An undeclared axis value arrives at runtime (JS·untyped data)
  - Uses the default ordinal
  - In dev, outputs W15 once per (def, key, axis, value)
- **4b** — Passing a variant without a `pressed` axis to a `Pressable` style callback position
  - Types: `Args<A>` is a weak type, so TS2322
  - JS: outputs W16 once in dev and the pressed state is ignored
- **1a** — The axis combination count (`size`) exceeds policy value 256
  - Outputs W14 once in dev (advises splitting axes or using the escape hatch)
  - Behavior continues
- **Sub-variations**: `defaults` can change the default value of an enum axis (if omitted, the first declared value); declaring a `pressed` axis lets `<Pressable style={s.press}>` call with `{pressed}` to get a cached entry (opt-in); compound variants do not exist in v1. Substitute with combined axes, an array `[s.button({tone}), disabled && s.x]`, or the escape hatch


### UC-4: Switch the app's theme globally (manual switching and following system dark mode) (user-goal / end-user)
- **Scope**: app + stylo-native (ThemeStore, root ThemeProvider bridge, Context)
- **Level**: user-goal
- **Primary Actor**: end-user
- **Stakeholders & Interests**:
| Stakeholder | Interest |
| --- | --- |
| end-user | All themed screens change immediately on switching and input·navigation state is preserved |
| app-developer | Wants to switch with one line `store.set(nameOrHandle)` and be safe registering an `Appearance` listener at module scope |
| maintainer | The second switch cost is within noise rule of baseline b (gate S5 `second`), and only the first switch pays the extra lazy build |
- **Preconditions**:
  - `defineThemes({ light, dark }, 'light')` has run, providing `handles` and `store`
  - Exactly one root `<ThemeProvider store={store}>` is mounted (the only subscriber)
- **Minimal Guarantee**: A switch request with an invalid name or a released handle is ignored and the current theme is retained
- **Success Guarantee**: The root Provider's state (handle) is replaced, so only Context consumers rerender. Each consumer receives the new handle's slot (or a lazy build if absent). The previous slot remains alive, so switching back returns the same object
- **Trigger**: The user requests a theme switch in the app, or the system dark mode setting changes
- **Main Success Scenario**:
  1. App code calls `store.set('dark')` or `store.set(handle)` outside render (handler·effect·module scope)
  2. The store resolves the name to a handle, checks released status and whether it is the same handle, then updates `_current` and passes the handle to listeners
  3. The root `ThemeProvider` (useState + useLayoutEffect subscription) replaces the Context value with `setState(handle)`
  4. Only `useStyles` consumers rerender and read `slots[next.i]` (cold path build if absent)
  5. The screen renders with the new theme and React state is preserved
- **Extensions**:
- **1a** — `Appearance.addChangeListener` calls `store.set` at module scope before the first Provider mount
  - Because the bridge starts with `useState(store.get())` and re-checks immediately after subscribing, the current value is reflected on the first frame with no flash
- **2a** — Passing a nonexistent name
  - Ignored, and outputs W7 in dev (including the list of known names)
- **2b** — Passing a released handle
  - Ignored, and outputs W6 in dev
- **2c** — Passing a plain theme object that is not a `ThemeHandle` instance (JS)
  - Throws W23 in dev
- **3a** — The root Provider did not receive `store`, so there are no subscribers
  - Outputs W19 in dev (at Provider mount or after one themed render)
  - Nothing rerenders
- **3b** — Both specified, as in `<ThemeProvider store={store} theme={handle}>`
  - Types: compile error via discriminated union
  - JS: `theme` takes precedence and W26 is output once in dev (added in this v1 hardening)
- **3c** — The root Provider has neither `store` nor `theme`, and there is no parent Provider
  - Renders with the initial theme and outputs W22 in dev
  - Does not follow `store.set`
- **4a** — The theme module reruns via HMR and `defineThemes` is called again (HMR redefinition)
  - Issues new handles per name and releases old handles with the same names (no rebind)
  - If `module.hot` exists, carries `_current` over by name; if absent (Jest), resets to initial (W8)
  - Listener notification makes the Provider receive the new handle and consumers rebuild
- **Sub-variations**: A nested `<ThemeProvider theme={handles.dark}>` (scoped) fixes the handle without subscribing and is unaffected by `store.set`; a nested no-prop Provider inherits the parent handle (no subscription); `store.set` inside `startTransition` keeps the transition lane (V18 unverified); consumers inside a Portal lose the scoped theme (documented)


### UC-5: Create, apply, and release per-user dynamic themes (user-goal / app-developer)
- **Scope**: stylo-native (`createTheme`/`releaseTheme`, theme index free list, WeakRef definitions sweep)
- **Level**: user-goal
- **Primary Actor**: app-developer
- **Stakeholders & Interests**:
| Stakeholder | Interest |
| --- | --- |
| end-user | Their chosen accent applies immediately across the whole app, and the app does not slow down or keep growing memory |
| app-developer | Wants to finish in three lines in a handler: `createTheme` → `store.set` → `releaseTheme` the previous handle, with failure conditions surfaced immediately in dev |
| maintainer | `slots.length` is bounded by the maximum concurrent live themes and released indices are safely reused (`slot.handle === h` integrity) |
- **Preconditions**:
  - `defineThemes` has run and `G.store` exists
  - The new theme object has the same key-set as the initial theme (types: full augmented `StyloTheme`; runtime dev: W9)
- **Minimal Guarantee**: The initial or current handle is never released (returns `false` + dev message). Selecting a released handle repeatedly does not corrupt the cache
- **Success Guarantee**: A new ThemeHandle is issued and switched to; the previous dynamic handle's slot is cleared in all live definitions, and the index is returned to the LIFO free list
- **Trigger**: The user confirms a theme value such as an accent (at commit time, not created every frame during manipulation)
- **Main Success Scenario**:
  1. In a handler, calls `const next = createTheme({ ...handles.light.theme, colors: { ...handles.light.theme.colors, accent } }, name?)`
  2. The library assigns an index via `allocIndex()` (free list pop or monotonic counter) and creates the handle `{ i, name|null, theme, released:false }` (theme object is neither copied nor frozen)
  3. Switches with `store.set(next)` (UC-4)
  4. If there is a previous dynamic handle, calls `releaseTheme(prev)` after it is no longer current
  5. The library iterates `G.definitions` (WeakRef) to sweep dead refs, clears that slot in live definitions, sets `released = true`, removes the name, pushes the index to the free list, and returns `true`
  6. Keeps the handle in React state
- **Extensions**:
- **1a** — Calling `createTheme` before `defineThemes`
  - Throws W21 in dev
- **1b** — Calling `createTheme(obj, name)` with an existing name
  - Throws W24 in dev
- **1c** — The dynamic theme object's key-set differs from initial
  - Outputs W9 in dev (including missing/extra paths). The factory reads `undefined`
- **1d** — The number of unreleased dynamic handles exceeds policy value 64
  - Outputs W20 once in dev (suspected creation during render)
- **4a** — Calling `releaseTheme(store.initial)` or `releaseTheme` on the current handle
  - Returns `false` and outputs W4 or W5 in dev
  - No automatic switch. Call `store.set(other)` first, then release
- **4b** — A released handle is still selected somewhere
  - UC-2 4a (detached build + W3)
- **Sub-variations**: Calling `createTheme` twice with the same theme object creates two handles (the cache key is the handle, not the object); under StrictMode, `createTheme` inside `useMemo` leaves one unrendered handle (one index) — document to create in handler/effect; release is not immediate reclamation but 'block new selection + cut references'. The sheet and closure are GC'd after consumers rerender


### UC-6: Migrate a `StyleSheet.create` codebase to stylo-native (user-goal / app-developer)
Stage 1 (static): replace `StyleSheet.create` from `import { StyleSheet } from 'react-native'` with `createStyleSheet`. There are no component code changes and it is fully mechanical (`flatten`·`hairlineWidth`·`absoluteFill` still come from `react-native`). Stage 2 (themed): wrap sheets that read theme constants in `(t) => ({ ... })`, change the constants to `t.…`, then add `const s = useStyles(styles)` at the top of each function component that reads the sheet and change `styles.x` to `s.x`. Because `ThemedSheet` is an opaque type, all unconverted reads surface as compile errors, so the compiler is the checklist. For class components use `ThemeContext` + `resolveStyles`; extract non-component callbacks such as `renderItem`·`screenOptions` into components or have the parent pass `s` as a prop (`StylesOf`).

_Promotion trigger: if a codemod (stage 1 mechanical, stage 2 semi-automated) is included in the v1 deliverable, promote to fully-dressed_


### UC-7: Diagnose library misuse with dev messages (user-goal / app-developer)
When a developer misuses the library in a dev build, dev messages (W1~W26) prefixed with `[stylo]` explain the cause and action in two sentences: "what happened → what to do". Warnings and errors are emitted only once per key such as (def, key), and never throw; throws are reserved for the 7 build/init programmer errors (W10·W11·W12·W21·W23·W24·W25). In this v1, W26 (specifying both `store` and `theme` on `ThemeProvider`) is added, and the prototype verification `__devInfo` is removed from the public surface. The release bundle does not include the dev module itself (direct `__DEV__` branch + lazy `require`), so there are 0 `[stylo]` strings. W numbers remain in code as the code catalog.

_Promotion trigger: when messages gain user settings (suppression·log routing) or a release diagnostics path appears, promote to fully-dressed_


### UC-8: Measure benchmark scenarios and judge regressions with regime·noise rule·gate (user-goal / maintainer)
- **Scope**: `apps/benchmark` (harness·scenarios·`collect.mjs`) + `apps/benchmark/results/` (baseline JSON)
- **Level**: user-goal
- **Primary Actor**: maintainer
- **Stakeholders & Interests**:
| Stakeholder | Interest |
| --- | --- |
| maintainer | After a library change, re-measures in the same regime·same device and mechanically knows whether a gate triggered |
| app-developer | Trusts published verdicts because they always carry regime tags and noise rule |
- **Preconditions**:
  - A release build (`expo run:ios --configuration Release` or Gradle `assembleRelease`) and the collector (`collect.mjs serve`) are ready
  - Baseline result JSON exists in `apps/benchmark/results/` with regime labels
  - No other builds·emulators run concurrently during measurement
- **Minimal Guarantee**: Even if measurement is interrupted, existing baseline JSON is not damaged (same filename overwrites only per scenario)
- **Success Guarantee**: New result JSON (`<platform>-<deviceKind>-<regime>[-compiler-off]-<yyyymmdd>.json`) and updated `summary.md` are produced, and the 3 gates (S3 d vs b `total`, S4 d vs a `total`, S5 d vs b `second`) plus per-H 'within/outside noise' verdicts are recorded
- **Trigger**: Library source changed, or a new regime (dev, device)·new scenario (S9/S10/S11) needs measurement
- **Main Success Scenario**:
  1. The maintainer builds the library (apps read `lib/`) and sets compiler on/off via `app.json`'s `experiments.reactCompiler`
  2. Starts `collect.mjs serve --platform … --device-kind … --regime … [--compiler off]` and runs the release app with `EXPO_PUBLIC_BENCH_AUTORUN=1`·`EXPO_PUBLIC_BENCH_HOST`·`EXPO_PUBLIC_BENCH_COMMIT` (partial run with `EXPO_PUBLIC_BENCH_ONLY=S3,S4,S5`)
  3. The app runs each scenario for 2 warm-up + 10 measured rounds (S8 0+3, S7 0+1) with impl order rotation (A/B/A/B) and POSTs the result as a single `STYLO_BENCH` line (`check` confirms compiler on/off correctness)
  4. The collector records it in result JSON (schemaVersion 1) and computes with `compare()`: Δ = median(target) − median(baseline), sign consistency, and p95−median spread
  5. Marks 'outside noise' only when the noise rule holds (sign consistency ≥ 9/10 AND |Δ| > max(p95−median)); if a gate tag (`gate1/H1`, `gate2/H3`, `gate3/H2 second switch`) is SLOWER(outside noise), judges it a regression
  6. Records the verdict with a regime tag. Numbers go only in result JSON·summary, never in README·PR body
- **Extensions**:
- **2a** — Measuring the dev regime (H6)
  - Runs with `npx expo start` and collects Metro logs with `collect.mjs ingest --regime dev`
  - The only verdict is 'are the dev/release differences explained by dev Proxy reads and freeze'; no dev performance claims
- **3a** — Measuring S10 (Reanimated, H9)
  - Install `react-native-reanimated`·`react-native-worklets` in `apps/benchmark` and add a 100 animated card + transition scenario
  - Re-measure the 3 gates to confirm the Babel plugin does not contaminate baseline a/b (if contaminated, split S10 into a separate app)
- **3b** — Measuring S11 (nav stack, H14)
  - Build a 5-deep stack with `@react-navigation/native` + native-stack + `react-native-screens` and compare transition cost with and without `enableFreeze(true)`
  - Record whether unfocused·unfrozen screens rerender in the verdict (including V21)
- **5a** — A gate triggers (SLOWER outside noise)
  - Record as a regression and revert the causing change or look for a hot path invariant violation
  - Architecture review is decided only by the D81 rule (3-gate verdict)
- **5b** — S3 `total` spread is large (GC interference) and the verdict is unstable
  - Re-run in the same regime·same device and also look at `perTick`
  - Never compare absolute values across regimes
- **Sub-variations**: H13 is in the host regime: `node scripts/h13-tsc.mjs 5 > results/h13-tsc-<date>.json` (check time·instantiations, budget 1.5× relative to a `StyleSheet.create` project); S9 (static-90) measures switching on a sheet with 90% static keys (H4 real-device verdict is complete — the on/off comparison remains in the pre-deletion file; currently only impl `d` with no compare); competitor benchmarks (NativeWind/Unistyles) run only S2/S3/S4/S5 with the same harness (`packages/bench-harness`) in separate apps and record only relative comparisons against baseline a within each app


### UC-9: Install stylo-native with any package manager (user-goal / app-developer)
A developer installs with `npx expo install stylo-native` (or `npm i`, `yarn add`, `bun add`, `pnpm add`). The package is pure JS with no dependencies·postinstall, and peers are `react: *`, `react-native: >=0.82`, so it installs in any New Architecture project without extra steps. The tarball contains only `lib/**`, `src/**`, `package.json`, `README.md`, `LICENSE`, and `exports` order is `types → require(CJS) → react-native(ESM) → default(ESM)`, so Metro picks ESM and both Jest presets pick CJS. When using react-native-web with a bundler outside Metro (webpack/Vite/Next.js), `__DEV__` must be defined. If two copies load in the same process (duplicate pnpm install, monorepo hoisting), they share the same global slot `globalThis[Symbol.for('stylo-native/1')]` and work; if versions differ, outputs W18 once in dev.

_Promotion trigger: when optional peer (react-native-web)·Expo Go constraints·major 2 slot coexistence rules appear, promote to fully-dressed_


### UC-10: Judge dedupe removal, positional overload, and 1.0.0 readiness via real-device release measurement (user-goal / maintainer)
- **Scope**: `apps/benchmark` + iPhone real device (ios-device-release regime) + decision record
- **Level**: user-goal
- **Primary Actor**: maintainer
- **Stakeholders & Interests**:
| Stakeholder | Interest |
| --- | --- |
| maintainer | Closes the conditional decisions D78 (dedupe)·D82 (positional) with real-device evidence and records whether to promote 1.0.0 |
| app-developer | 1.0.0 only ships after real-device verdicts |
- **Preconditions**:
  - The iPhone is connected·trusted via USB and appears in `xcrun devicectl list devices` (connected·verdict completed in 4-device)
  - The S9 static-90% scenario is registered in the harness
  - The `0-v1-hardening`~`3-example` phases are complete (real device last)
- **Minimal Guarantee**: If the device is not connected, no verdict is made and it is recorded as 'unmeasured, blocked'. Simulator results never substitute for a real-device verdict
- **Success Guarantee**: `results/ios-device-release-<date>.json` is produced and decisions record (1) S3 compiler on·S4 compiler off·S9 priority re-check results, (2) whether to remove dedupe (if no effect, remove `__setDedupe` and `src/core/dedupe.ts` canonical comparison code), (3) whether positional overload is needed (keep unnecessary or plan `VariantFnOf` extension), (4) 1.0.0 readiness
- **Trigger**: Phase `4-device` starts and a real device is connected
- **Main Success Scenario**:
  1. Starts `collect.mjs serve --platform ios --device-kind device --regime release --exit-on-done`
  2. Installs·runs the app on the real device with `EXPO_PUBLIC_BENCH_AUTORUN=1 … npx expo run:ios --device --configuration Release` (accept signing/trust prompts on the device)
  3. Measures S3 (compiler on), S4 (compiler off build), S9 (dedupe on/off), and the remaining scenarios in order
  4. Judges the 3 gates and S9 dedupe on vs off with the noise rule
  5. If S9 shows a dedupe effect outside noise, keeps it; otherwise records code removal as a decision (D78)
  6. If S4 compiler off d vs a is within noise, confirms positional overload is unnecessary; if outside noise, records `VariantFnOf` extension as a follow-up minor (D82)
  7. Records 4-device results and verdicts and reports 1.0.0 promotion readiness to the user (promotion·publish are manual by the user)
- **Extensions**:
- **2a** — The device is still Offline or `devicectl` is unavailable
  - Leaves the phase blocked and keeps 0.1.0
  - Does not promote 1.0.0
- **4a** — A gate triggers on the real device
  - Records the discrepancy with simulator results (D81) and escalates whether to review the architecture as a user decision (no new decisions)
- **5a** — Dedupe removal is decided
  - Removes `__setDedupe`·`src/core/dedupe.ts` canonical comparison and related tests, and re-measures the 3 gates to confirm no regression (done: `ios-device-release-20260914-post-dedupe.json`·`ios-device-release-compiler-off-20260914-post-dedupe.json`, gate1~3 within noise — ADR-017)
- **Sub-variations**: Real Android device is outside v1 scope (D77); Reanimated/nav-stack scenarios can also run on a real device with the same harness, but priority is after S3·S4·S9


### UC-11: See and learn one idiom per screen in the example app (user-goal / app-developer)
A developer runs `apps/example` (Expo Router) and sees one idiom per screen (`static`, `themed`, `variants`, `theme-switch`, `user-theme`, `dynamic-color`, `class-component`, `migration`, `modal-check`). Each screen verifies library behavior itself and exposes PASS/FAIL text, so a single pass through the simulator·emulator confirms the entire idiom set works. The `modal-check` screen checks that `useStyles` consumers do not miss theme switches under an overlay screen (`Modal`) and `enableFreeze` (V21). The package README (English/Korean) explains the same idioms without code line numbers·doc names·numbers.

_Promotion trigger: when the example app becomes a distribution target (Expo Go link, EAS) or gains cross-screen state sharing·auth, promote to fully-dressed_


---

## 4. Feature Specifications

### 4.1 Feature Overview
| ID | Feature Name | Description | Priority | Surface | Status |
| --- | --- | --- | --- | --- | --- |
| F001 | static-sheet | `createStyleSheet(obj)`: a static sheet that returns the very object passed through `StyleSheet.create` (since it is an identity function, parity with `StyleSheet.create` holds by construction, not by measurement, D15). If there is a variants key, only the plain-key subset is passed to `StyleSheet.create` and the variants key is replaced in place with a closure. Function values (escape hatch) pass through as-is and the library has no cache. | Core | library (`stylo-native`, `stylo-native/core`) | Approved |
| F002 | themed-sheet-selector | The themed sheet created by `createStyleSheet(factory)` (brand class `ThemedSheet` instance: `factory`, `slots[]`, `meta`) and the selector hook `useStyles(def)` (+ `/core`'s `resolveStyles(def, h)`). The cache path is `def.slots[h.i] → ThemeSlot{ handle, sheet, tables }`. First selection does a lazy·idempotent·synchronous build (cold path); afterwards is the release hot path (InstanceOf 1 + `useContext` 1 + IC'd GetById 4 + uint32 GetByVal 1 + `===` 3, 0 library allocations). There is no style object sharing (dedupe) across themes — removed after real-device verdicts (D78, ADR-017). | Core | library (`stylo-native`, `stylo-native/core`) | Approved |
| F003 | declared-variants | `variants({ base?, axes, defaults? })` declaration and variant calls. Derive VariantShape (axis declaration order, isBool, values, ord, stride, defaultOrd, defaultIndex, size) independently of theme and store VariantTable (shape, base, axisStyles, entries) per (def, handle, key). mixed-radix index `idx = Σ ordinal_j × stride_j`; entries are lazily filled per index (`StyleSheet.create({ e }).e`). boolean axis (keys ⊆ {'true','false'}) synthesizes the `false` branch as `{}` and defaults to false. Application order is base → axis declaration order (later overrides earlier). Arguments are object literals only (positional overload deferred). | Core | library (`stylo-native`, `stylo-native/core`) | Approved |
| F004 | theme-store-bridge | `defineThemes(themes, initial)` → `{ handles, store }` (exactly once in the app, module scope). ThemeStore `{ initial, get, set, subscribe }` (+ internal `_current`/`_names`/`_listeners`, cold path only). One root `ThemeProvider store={store}` subscribes with useState + useLayoutEffect (bridge) and passes ThemeHandle down via Context. No Provider → fallback `store.initial`. scoped `<ThemeProvider theme={handle}>` is fixed without subscribing; no-prop nesting inherits the parent (discriminated union type). `useTheme()` = `(useContext(ThemeContext) ?? store.initial).theme`. `ThemeContext` is exported for class components. | Core | library (`stylo-native` adapter + core store) | Approved |
| F005 | dynamic-user-themes | Per-user dynamic themes via `createTheme(obj, name?)` / `releaseTheme(h)` (included in v1, D36). Theme indices are reused via a process-global monotonic counter + LIFO free list (`slots.length` ≤ max concurrent live themes), so `slot.handle === h` on the hot path is an integrity condition (D41·D80). `releaseTheme` clears that slot for each live definition in `G.definitions` (WeakRef array, dead refs swept on iteration), sets `released = true`, removes the name, and returns the index. initial/current returns `false` + dev error (no automatic switch). Selecting a released handle is a detached build. | Core | library (`stylo-native`, `stylo-native/core`) | Approved |
| F006 | dev-diagnostics | `[stylo]`-prefixed dev-only diagnostics W1~W26. dev Proxy (wraps only the return value of `createStyleSheet(factory)`, allowlist·symbol passthrough, non-throwing, `RAW` symbol unwrap), policy value checks (W13 defConstructions 500, W14 variant size 256, W17 sheet keys 64, W20 live themes 64), two-copy version mismatch (W18), 7 throws (W10·W11·W12·W21·W23·W24·W25). v1 hardening: W26 (warning when both store+theme are specified on `ThemeProvider`) added, `__devInfo` removed from the public surface. dev/release branching uses direct `__DEV__` + lazy `require('./dev')`, so the dev module is removed from the release bundle (D74). | Core | library (`src/core/dev.ts`, dev Proxy, adapter warnings) | Approved |
| F007 | type-safety | Theme types use module augmentation (`declare module 'stylo-native' { interface StyloTheme extends AppTheme {} }`, must be `interface`, declared in one core module + re-exported from both main/core). Typo detection: static `S & SheetInput`, factory `S extends FactorySheetInput` + `ValidSheet<S>`. `ThemedSheet<R>` private member class brand + public phantom `readonly __r?: R` (D76). `Args<A>`, `VariantFn`/`VariantFnOf` (the only positional extension point), `Resolve<S>`, `StylesOf<D>`, `ThemeStore<N>`, `ThemeProviderProps` discriminated union. `@internal` + `stripInternal`. v1 hardening (H13, D79): apply `ValidSheet` only to the factory overload and simplify `Resolve`, prioritizing typo detection preservation, with a check time within 1.5× relative to a `StyleSheet.create` project via `h13-tsc.mjs` as the acceptance criterion (blocked if not met). | Core | library (`src/core/types.ts`, `__typetests__`, `fixtures/*/typeprobes`) | Approved |
| F008 | dual-build-packaging | npm distribution unit `packages/stylo-native` 0.1.0: react-native-builder-bob CJS + ESM + `.d.ts` (`stripInternal`), `exports` order `types → require(CJS) → react-native(ESM) → default(ESM)` + `./core` + `./package.json`, `sideEffects: false`, `peerDependencies: { react: '*', 'react-native': '>=0.82' }`, no dependencies·postinstall, `files: [src, lib, tests excluded]`. v1 hardening: rewrite the package README as usage documentation (two versions, English/Korean, no specific code lines·doc names·numbers, keep `__DEV__` requirement·SSR constraints), add LICENSE (MIT) file, `repository` (GitHub `onepunch-tk/stylo-native`) field, `npm pack --dry-run` verification, npm/yarn/bun/pnpm installation verification. publish and 1.0.0 promotion are manual by the user. | Core | packaging (`packages/stylo-native/package.json`, README, LICENSE, fixtures) | Approved |
| F009 | benchmark-harness-and-gates | `apps/benchmark` (Expo SDK 57, Hermes, New Architecture, compiler on by default) harness: scenarios S1 creation, S2 mount, S3/S3p/S3t rerender, S4 variant, S5 theme switch, S6 alloc, S7 retention, S8 startup, micro H7/H10/H11/H12, new S9 static-90 (sheet with 90% static keys), S10 reanimated (H9), S11 nav-stack (H14, `enableFreeze`). Result JSON schema (schemaVersion 1: platform, deviceKind, regime, compiler, date, commit, env, scenarios{v, scenario, title, unit, primary, lowerIsBetter, config, compare[], impls{samples[]}}), `collect.mjs` (serve/ingest/summary/compare), noise rule (sign consistency ≥ 9/10 AND |Δ| > max(p95−median)), 3 gates (S3 d vs b `total`, S4 d vs a `total`, S5 d vs b `second`), two baselines (a plain StyleSheet = delta report only, b StyleSheet + useContext + useMemo = parity claim target). Harness code (`src/bench/{env,harness,report,stats,types}`) is separated into `packages/bench-harness` (private workspace) and shared with competitor benchmark apps. Includes one H6 dev regime measurement. | Core | `apps/benchmark`, `packages/bench-harness` (private), `apps/benchmark/results/` | Approved |
| F010 | competitor-bench | Measure NativeWind and Unistyles 3 only on S2/S3/S4/S5 using `packages/bench-harness` in separate Expo apps (`apps/bench-nativewind`, `apps/bench-unistyles`). Both libraries require app-wide Babel/Metro transforms that would contaminate the `apps/benchmark` baseline, so the apps are separated. Comparison records only relative comparison against baseline a (plain StyleSheet) within each app; no absolute comparison across apps·libraries or ranking claims. Versions are the latest SDK 57-compatible chosen by `npx expo install` when the step runs. | Core | `apps/bench-nativewind`, `apps/bench-unistyles` | Approved |
| F011 | example-app | `apps/example` (Expo Router, SDK 57): one idiom per screen — `static`, `themed`, `variants`, `theme-switch` (`store.set` + `Appearance` following), `user-theme` (`createTheme`/`releaseTheme`), `dynamic-color` (`DynamicColorIOS`/`PlatformColor` tokens), `class-component` (`ThemeContext` + `resolveStyles`), `migration` (before/after side by side), `modal-check` (overlay screen + switch check under `enableFreeze`, V21). Each screen exposes PASS/FAIL text via self-verification. 1:1 correspondence with the package README idioms. | Core | `apps/example` (Expo Router) | Approved |
| F012 | device-measurement-and-verdicts | Phase `4-device` (last): on iPhone real-device release (`ios-device-release` regime), re-check S3 compiler on·S4 compiler off·S9 dedupe-90 first and measure the remaining scenarios. Verdicts: (1) whether to remove dedupe (D78: if S9 shows no effect, remove `__setDedupe` and `src/core/dedupe.ts` canonical comparison code), (2) positional overload re-check (D82: S4 compiler off d vs a), (3) real-device verdicts for the 3 gates, (4) record 1.0.0 readiness. Promotion·publish are manual by the user. | Core | `apps/benchmark` + iPhone real device + decision record | Done |
| F013 | doc-migration | Migrate the design canonical into PRD → ADR → ARCHITECTURE → phases and delete `docs/design` (originals at git history commit 18dc754). Remove doc references from code comments (27 lines in library src, 12 in benchmark app, 2 in package README = 41 lines): remove `Phase N §x`, `D<n>`, `H<n>`, `V<n>`, `docs/design/...` references, and rewrite places that need meaning as self-contained sentences. W numbers (the dev message catalog) remain in code. Update the design entry-point wording in `AGENTS.md` to the new canonical. | Core | repo (`packages/stylo-native/src/**`, `apps/benchmark/**`, `packages/stylo-native/README.md`, `AGENTS.md`, `docs/`) | Approved |
| F014 | prewarm | `prewarm(h, defs?)` (`stylo-native/core` only, D82): explicit pre-build. If `defs` is omitted, all live definitions in `G.definitions` (also sweeps), and the dev Proxy is unwrapped with `RAW`. Builds only plain keys·variant tables and does not fill variant entries. Recommended to call at idle after first paint. | Support | library (`stylo-native/core`) | Approved |
| F015 | hmr-redefinition | When the theme module reruns (`defineThemes` recalled): issue new handles per name + release old handles with the same name + replace `initial` + for `_current`, carry over by name if `module.hot` exists (otherwise initial + warn), or if absent (Jest) reset to initial (W8). No handle rebind. Sheet module reruns push new definitions; old ones are swept after GC. Component modules have no library involvement. Jest initializes `G` with `__resetForTests()`. | Support | library (`src/core/theme.ts` redefine, `env.ts` `hasModuleHot`) | Approved |
| F016 | rnw-ssr-baseline | react-native-web/SSR v1 = "works but not optimized" (D6). Passes through RNW `StyleSheet.create` and registers as atomic classes with identity preserved (V1·V8·V12 confirmed), with classes duplicated per theme. In SSR use only request-scoped `<ThemeProvider theme={handle}>` and do not call `store.set`. Bundlers outside Metro must define `__DEV__`. | Support | library (web test project, README constraints) | Approved |
| F017 | dynamic-color-token | A recipe that passes `DynamicColorIOS`/`PlatformColor` tokens as-is as values of a static sheet (or themed key) (D14·D34). On iOS, a color-only zero-JS path that follows the system scheme without rerender. Android `PlatformColor` live update and behavior in `<Text>` are unverified (V19), and the boundary is documented. Following the system scheme itself is app code (`Appearance` listener → `store.set`). | Support | library README recipe + `apps/example` `dynamic-color` screen | Approved |

### 4.2 Feature Details

#### F001 — static-sheet
- **Description**: `createStyleSheet(obj)`: a static sheet that returns the very object passed through `StyleSheet.create` (since it is an identity function, parity with `StyleSheet.create` holds by construction, not by measurement, D15). If there is a variants key, only the plain-key subset is passed to `StyleSheet.create` and the variants key is replaced in place with a closure. Function values (escape hatch) pass through as-is and the library has no cache.
- **User Story**: As an app-developer, I want to declare a static sheet with the same mental model as `StyleSheet.create`, because I can keep module-scope declarations and `styles.x` reads without hooks and later extend to themed·variants
- **Related Use Cases**: UC-1, UC-6
- **Acceptance Criteria**:
  - **happy**: GIVEN a sheet with only plain style objects WHEN calling `createStyleSheet(obj)` THEN the return value `=== obj`, `StyleSheet.create(obj)` is called once, and each value is frozen in dev (Jest native project)
  - **happy**: GIVEN a static sheet containing a `variants(...)` key WHEN calling `createStyleSheet` THEN the variants key is replaced with a function and only plain keys are passed to `StyleSheet.create` (markers·functions·arrays are never passed)
  - **edge**: GIVEN a key whose value is a function (escape hatch) WHEN calling `s.swatch(color)` on every render THEN it runs on every call without cache and the result is frozen in dev (document that the call site may be memoized when compiler is on)
  - **error**: GIVEN a fresh literal with a typo key (`paddin`) WHEN running tsc THEN the `S & SheetInput` constraint produces the same excess-property compile error as RN (`__typetests__` `@ts-expect-error`)
- **Edge Cases**: Passing a static sheet to `useStyles` returns it as-is from the `instanceof` branch before `useContext` (not a Context consumer); calling `createStyleSheet(obj)` inside render has the same cost as the baseline, so no warning
- **Dependencies**: _None_
- **Out-of-scope (this feature only)**: RNW `StyleSheet.create` routing optimization (D6)

#### F002 — themed-sheet-selector
- **Description**: The themed sheet created by `createStyleSheet(factory)` (brand class `ThemedSheet` instance: `factory`, `slots[]`, `meta`) and the selector hook `useStyles(def)` (+ `/core`'s `resolveStyles(def, h)`). The cache path is `def.slots[h.i] → ThemeSlot{ handle, sheet, tables }`. First selection does a lazy·idempotent·synchronous build (cold path); afterwards is the release hot path (InstanceOf 1 + `useContext` 1 + IC'd GetById 4 + uint32 GetByVal 1 + `===` 3, 0 library allocations). There is no style object sharing (dedupe) across themes — removed after real-device verdicts (D78, ADR-017).
- **User Story**: As an app-developer, I want to add only one line `const s = useStyles(styles)` to a component to get the current theme's sheet, because under React Compiler only the hook result is reactive and sheet identity must be fixed per theme for Fabric bailout to hold
- **Related Use Cases**: UC-2, UC-6
- **Acceptance Criteria**:
  - **happy**: GIVEN a component under a root `<ThemeProvider store={store}>` after `defineThemes` runs WHEN calling `useStyles(styles)` THEN the same object is returned per (def, handle), and a second consumer in the same render pass·StrictMode double invocation is a slot hit
  - **happy**: GIVEN plain keys with identical structure across themes (`row: { flexDirection: 'row' }`) WHEN building the dark slot THEN the dark slot also registers all of its plain keys in one `StyleSheet.create` call (same key order across themes) and does not share objects from other themes
  - **edge**: GIVEN a Jest render without a Provider WHEN calling `useStyles` THEN it renders with fallback `store.initial`, `store.get()` is not called during render, and there is no warning
  - **error**: GIVEN a nested Provider fixed on a handle released by `releaseTheme` WHEN calling `useStyles` under it THEN it returns the correct old theme styles via a detached build (no cache write) and outputs W3 once in dev
  - **error**: GIVEN `defineThemes` has not run WHEN calling themed `useStyles`/`resolveStyles` THEN in dev it throws with W25 (no check in release)
- **Edge Cases**: Direct key read of a themed definition (`styles.card`) is a compile error + dev Proxy W1 (returns `undefined`, no throw); a spread definition (`{...styles}`) loses the brand → static passthrough + dev W2; factory exception (W10)·non-fresh return (W11)·shape mismatch across themes (W12) throw in dev; the sheet container is `Object.freeze`d in dev (Reanimated dev freeze accessor blocked); if sheet keys exceed policy value 64, dev W17 (Hermes dictionary mode); the hot path reads only `def`, `h`, `def.slots`, and slot fields and never reads the mutable global (`store._current`); in release there is no freeze, so mutation corrupts the shared cache (same dev/prod difference as `StyleSheet`, documented)
- **Dependencies**: F004
- **Out-of-scope (this feature only)**: separate `/react` entry (D60), `useThemeHandle`·`store.current` getter (D65)

#### F003 — declared-variants
- **Description**: `variants({ base?, axes, defaults? })` declaration and variant calls. Derive VariantShape (axis declaration order, isBool, values, ord, stride, defaultOrd, defaultIndex, size) independently of theme and store VariantTable (shape, base, axisStyles, entries) per (def, handle, key). mixed-radix index `idx = Σ ordinal_j × stride_j`; entries are lazily filled per index (`StyleSheet.create({ e }).e`). boolean axis (keys ⊆ {'true','false'}) synthesizes the `false` branch as `{}` and defaults to false. Application order is base → axis declaration order (later overrides earlier). Arguments are object literals only (positional overload deferred).
- **User Story**: As an app-developer, I want to declare finite axes and get a single cached style object via `s.button({ tone, disabled })`, because axis values are checked at compile time and Fabric bailout is more predictable than array composition
- **Related Use Cases**: UC-3
- **Acceptance Criteria**:
  - **happy**: GIVEN `axes: { tone: { primary, ghost }, disabled: { true } }, defaults: { tone: 'primary' }` WHEN calling `s.button()`·`s.button({ tone: 'ghost', disabled: true })` THEN it returns the defaultIndex entry and the corresponding index entry respectively, and calling again with the same arguments yields the same object by `===`
  - **happy**: GIVEN a boolean axis with only the `true` branch declared WHEN calling with `{ disabled: false }` or omitted arguments THEN the ordinal 0 (empty style `{}`) entry is applied and the axis type in `Args<A>` is `boolean`
  - **edge**: GIVEN an undeclared axis value at runtime (`tone: 'primry'`) WHEN calling the variant THEN it returns the default ordinal entry and outputs W15 once in dev (release silently uses default)
  - **error**: GIVEN passing a variant without a `pressed` axis to a `Pressable` style callback position WHEN running tsc THEN `Args<A>` weak type gives TS2322, and in the JS runtime dev W16 is emitted once
- **Edge Cases**: If `size` > policy value 256, dev W14 once and behavior continues; keys of three or more (`{ true, false, maybe }`) are consistently treated as an enum axis; no `const` type parameter (axis values are object keys, already literals); variants in a static sheet follow the same rules (in-place closure replacement); the only computed string reads on the hot path are `args[axis]`·`ord[value]` (H3 pass, compiler off median difference to be re-confirmed on real device)
- **Dependencies**: F001, F002
- **Out-of-scope (this feature only)**: compound variants (D69), positional overload (D20/D82), `bool()` helper·`on/off` reserved words (D68)

#### F004 — theme-store-bridge
- **Description**: `defineThemes(themes, initial)` → `{ handles, store }` (exactly once in the app, module scope). ThemeStore `{ initial, get, set, subscribe }` (+ internal `_current`/`_names`/`_listeners`, cold path only). One root `ThemeProvider store={store}` subscribes with useState + useLayoutEffect (bridge) and passes ThemeHandle down via Context. No Provider → fallback `store.initial`. scoped `<ThemeProvider theme={handle}>` is fixed without subscribing; no-prop nesting inherits the parent (discriminated union type). `useTheme()` = `(useContext(ThemeContext) ?? store.initial).theme`. `ThemeContext` is exported for class components.
- **User Story**: As an app-developer, I want to switch the global theme with one line `store.set('dark')` and have only the single root Provider be the subscriber, because only Context consumers should rerender without a hidden singleton (safe under `inlineRequires` initialization order)
- **Related Use Cases**: UC-4
- **Acceptance Criteria**:
  - **happy**: GIVEN `defineThemes({ light, dark }, 'light')` and a root `<ThemeProvider store={store}>` WHEN calling `act(() => store.set('dark'))` THEN the Provider state becomes the dark handle, only `useStyles` consumers rerender, and switching back with `store.set('light')` returns the sheet `===` the previous one
  - **happy**: GIVEN an `Appearance` listener at module scope calls `store.set` before the first mount WHEN the root Provider mounts THEN the current handle is reflected in the first commit via the initial `useState(store.get())` value + re-check after subscribing (no flash)
  - **error**: GIVEN a nonexistent name·released handle·plain object WHEN passed to `store.set` THEN dev W7·W6 (ignored), W23 (throw) respectively, and the current theme does not change
  - **edge**: GIVEN one themed render occurred with no subscribers WHEN calling `store.set` THEN it outputs W19 in dev and nothing rerenders
  - **error**: GIVEN `<ThemeProvider store={store} theme={handle}>` WHEN checked in tsc and the JS runtime respectively THEN a discriminated union compile error and, in JS, `theme` takes precedence + dev W26 once (new in v1 hardening)
- **Edge Cases**: `store.set` is forbidden during render (React setState-while-rendering warning); if `store.get` is read during render the compiler fixes the value (sentinel-cache) → document; `set` with the same handle is a no-op; recalling `defineThemes` (not HMR) gives W8 + redefinition (release old handles); consumers inside a Portal lose the scoped theme (documented); `ThemeStore<N>`'s `set` uses method syntax (bivariance), so `ThemeStore<'light'|'dark'>` is assignable to `ThemeStore<string>`; during a transition the store may lead the committed UI (documented)
- **Dependencies**: _None_
- **Out-of-scope (this feature only)**: per-component useSyncExternalStore (D4·D17), free function `setTheme` (D64)

#### F005 — dynamic-user-themes
- **Description**: Per-user dynamic themes via `createTheme(obj, name?)` / `releaseTheme(h)` (included in v1, D36). Theme indices are reused via a process-global monotonic counter + LIFO free list (`slots.length` ≤ max concurrent live themes), so `slot.handle === h` on the hot path is an integrity condition (D41·D80). `releaseTheme` clears that slot for each live definition in `G.definitions` (WeakRef array, dead refs swept on iteration), sets `released = true`, removes the name, and returns the index. initial/current returns `false` + dev error (no automatic switch). Selecting a released handle is a detached build.
- **User Story**: As an app-developer, I want to create a theme from the user's accent in a handler, switch to it, and release the previous one, because even if themes are created and discarded indefinitely, the slot array and memory must be bounded by the concurrent live count (priority 2)
- **Related Use Cases**: UC-5
- **Acceptance Criteria**:
  - **happy**: GIVEN a handler after `defineThemes` runs WHEN executing `const next = createTheme({...base, colors: {...}}); store.set(next); releaseTheme(prev)` THEN `prev.released === true`, `slots[prev.i]` is `undefined` in all live definitions, `prev.i` is in the free list, and the next `createTheme` reuses that index
  - **happy**: GIVEN a named dynamic theme WHEN calling `createTheme(obj, 'user-accent')` then `store.set('user-accent')` THEN it switches by name and after `releaseTheme` the name is removed so it is subject to W7
  - **error**: GIVEN `store.initial` or the current handle WHEN calling `releaseTheme` THEN it returns `false`, outputs W4/W5 in dev, and releases nothing
  - **error**: GIVEN before `defineThemes` or a duplicate name WHEN calling `createTheme` THEN in dev it throws W21·W24 respectively
  - **edge**: GIVEN a released handle's index is reassigned to a new handle WHEN `useStyles` runs with the old handle THEN the `slot.handle === h` check fails and it goes to a detached build without returning another theme's slot (W3 once)
- **Edge Cases**: Calling `createTheme` twice with the same object → two handles (the cache key is the handle); dynamic themes have the same key-set contract as initial (types: full augmented `StyloTheme`, dev: W9); unreleased dynamic handles > policy value 64 → dev W20 once; StrictMode double `useMemo` leaks one unrendered handle (document: create in handler/effect); sweep runs only in `releaseTheme`·`prewarm`·64th push (policy value) and is accurate regardless of GC timing
- **Dependencies**: F004, F002
- **Out-of-scope (this feature only)**: FinalizationRegistry (D40), handle rebind (D53)

#### F006 — dev-diagnostics
- **Description**: `[stylo]`-prefixed dev-only diagnostics W1~W26. dev Proxy (wraps only the return value of `createStyleSheet(factory)`, allowlist·symbol passthrough, non-throwing, `RAW` symbol unwrap), policy value checks (W13 defConstructions 500, W14 variant size 256, W17 sheet keys 64, W20 live themes 64), two-copy version mismatch (W18), 7 throws (W10·W11·W12·W21·W23·W24·W25). v1 hardening: W26 (warning when both store+theme are specified on `ThemeProvider`) added, `__devInfo` removed from the public surface. dev/release branching uses direct `__DEV__` + lazy `require('./dev')`, so the dev module is removed from the release bundle (D74).
- **User Story**: As an app-developer, I want a dev message that immediately points to the cause and action on misuse, because if misuse that data structures·types cannot prevent (creation during render, released handle, missing Provider) silently renders wrong styles, predictability collapses
- **Related Use Cases**: UC-7, UC-2, UC-4, UC-5
- **Acceptance Criteria**:
  - **happy**: GIVEN a dev build WHEN reproducing each trigger of W1~W26 THEN the final wording matches character-for-character (`dev-messages.test.tsx` pins full strings), is output only once per key, and never throws except for the 7 throws
  - **happy**: GIVEN `<ThemeProvider store={store} theme={handle}>` (JS) WHEN mounted THEN `theme` takes precedence and W26 is output once per instance (one new Jest test)
  - **error**: GIVEN a release export (`expo export --platform ios`, web) WHEN grepping the bundle THEN 0 `[stylo]` strings and no `core/dev.js` in sourcemap sources
  - **edge**: GIVEN Jest pretty-format·`await`·`console.log`·DevTools probing a themed definition WHEN reading allowlist keys (`then`, `toJSON`, `$$typeof`, `asymmetricMatch`, `nodeType`, etc.)·symbol keys THEN the Proxy passes them through and does not emit W1
  - **error**: GIVEN code importing `__devInfo` WHEN running tsc/Jest after v1 hardening THEN it is a compile error because `stylo-native/core` has no `__devInfo`, and the smoke screen detects the environment another way
- **Edge Cases**: W numbers remain in code as the code catalog (not a target for doc reference removal); dev state lives in `DevState` WeakMap/WeakSet without adding fields to def/handle objects (shape invariant); when HMR creates a new def·new Proxy the same misuse is warned once again (allowed); `__DEV__` undefined outside Metro → ReferenceError at module load (README requirement)
- **Dependencies**: F002, F005
- **Out-of-scope (this feature only)**: release diagnostics path, message suppression settings

#### F007 — type-safety
- **Description**: Theme types use module augmentation (`declare module 'stylo-native' { interface StyloTheme extends AppTheme {} }`, must be `interface`, declared in one core module + re-exported from both main/core). Typo detection: static `S & SheetInput`, factory `S extends FactorySheetInput` + `ValidSheet<S>`. `ThemedSheet<R>` private member class brand + public phantom `readonly __r?: R` (D76). `Args<A>`, `VariantFn`/`VariantFnOf` (the only positional extension point), `Resolve<S>`, `StylesOf<D>`, `ThemeStore<N>`, `ThemeProviderProps` discriminated union. `@internal` + `stripInternal`. v1 hardening (H13, D79): apply `ValidSheet` only to the factory overload and simplify `Resolve`, prioritizing typo detection preservation, with a check time within 1.5× relative to a `StyleSheet.create` project via `h13-tsc.mjs` as the acceptance criterion (blocked if not met).
- **User Story**: As an app-developer, I want theme keys·sheet typos·variant axis values·Provider props misuse to all surface as compile errors, because themed sheets are opaque types and if not caught before runtime the migration checklist disappears
- **Related Use Cases**: UC-2, UC-3, UC-6
- **Acceptance Criteria**:
  - **happy**: GIVEN an app with the augmentation declared WHEN reading `t.colors.bg` inside the factory and checking `s.row.flexDirection` THEN `t` is `AppTheme` and the literal `'row'` is preserved, and the same augmentation is visible from the `stylo-native/core` specifier (V15)
  - **happy**: GIVEN `h13-tsc.mjs` (sheet 500 × 10 keys × theme 3, host regime) WHEN run 5 times after type simplification THEN the median check time of the d project is within 1.5× of a (`StyleSheet.create`) and typo detection·spread demotion·mutual-assignment blocking in `__typetests__`·fixture typeprobe are all preserved
  - **error**: GIVEN typo keys in the factory return·assigning `ThemedSheet<A>` to `ThemedSheet<B>`·reading `{...styles}.card` WHEN running tsc THEN compile errors occur via `ValidSheet` (never)·phantom `__r` (TS2322)·static demotion respectively
  - **edge**: GIVEN a missing augmentation WHEN reading `t.colors` in the first factory THEN instead of silent `any`, a compile error naming `StyloTheme` occurs
- **Edge Cases**: If the 1.5× budget is not met, the step is recorded as blocked and typo detection is not sacrificed (user decision iii); no `const` modifier on `variants`; `VariantFn` return is the `Style` union (refinement deferred); before Babel 8, re-confirm brand field removal (fields without initializers)
- **Dependencies**: F002, F003
- **Out-of-scope (this feature only)**: `createStylo` factory type strategy (D62), `VariantFn` precise return type

#### F008 — dual-build-packaging
- **Description**: npm distribution unit `packages/stylo-native` 0.1.0: react-native-builder-bob CJS + ESM + `.d.ts` (`stripInternal`), `exports` order `types → require(CJS) → react-native(ESM) → default(ESM)` + `./core` + `./package.json`, `sideEffects: false`, `peerDependencies: { react: '*', 'react-native': '>=0.82' }`, no dependencies·postinstall, `files: [src, lib, tests excluded]`. v1 hardening: rewrite the package README as usage documentation (two versions, English/Korean, no specific code lines·doc names·numbers, keep `__DEV__` requirement·SSR constraints), add LICENSE (MIT) file, `repository` (GitHub `onepunch-tk/stylo-native`) field, `npm pack --dry-run` verification, npm/yarn/bun/pnpm installation verification. publish and 1.0.0 promotion are manual by the user.
- **User Story**: As an app-developer, I want to install `stylo-native` with any package manager and use it right away in both Metro·Jest, because if a pure JS library blocks at the install step, RN compatibility (priority 3) collapses
- **Related Use Cases**: UC-9
- **Acceptance Criteria**:
  - **happy**: GIVEN a tarball made by `corepack yarn workspace stylo-native pack` WHEN running `npm uninstall stylo-native && npm install ../stylo-native.tgz && npm test && npm run tsc` in `fixtures/jest-rn` (RN 0.87.1 + `@react-native/jest-preset`) and `fixtures/jest-expo` (jest-expo 57) THEN Jest with both presets and typeprobe tsc pass, and the tarball contains only `lib/**`, `src/**`, `package.json`, `README.md`, `LICENSE`
  - **happy**: GIVEN 4 temporary projects (npm, yarn, bun, pnpm) WHEN installing the tarball or workspace package with each manager and resolving `require('stylo-native')`·`import 'stylo-native/core'` THEN all four managers install·resolve successfully and postinstall is not run
  - **happy**: GIVEN the package README English/Korean WHEN inspecting the content THEN it includes the requirements (`__DEV__`, peer range, New Architecture), 2 entries, idioms (static/themed/variants/theme switch/dynamic theme/class component/SSR), and constraints, with no code line numbers·design doc names·performance numbers
  - **error**: GIVEN `npm publish --dry-run` WHEN run THEN the file list is output with no LICENSE·repository field warnings and no actual publish occurs (dry-run succeeds even when not logged in to npm)
  - **edge**: GIVEN Metro (RN CLI·Expo) and Jest WHEN resolving `exports` conditions THEN Metro picks `lib/module/*.js` (ESM) via the `react-native` condition, and Jest picks CJS via the `require` condition (V14 confirmation maintained)
- **Edge Cases**: deep imports (`stylo-native/lib/…`) are blocked by `exports`; package name unscoped `stylo-native` (D58), no `react-native-` prefix; 1.0.0 is manually bumped by the user after recording 4-device results, no automation; Expo Go behavior (no native code)
- **Dependencies**: F013, F006, F007
- **Out-of-scope (this feature only)**: automated npm publish, CI release pipeline, optional peer `react-native-web` declaration

#### F009 — benchmark-harness-and-gates
- **Description**: `apps/benchmark` (Expo SDK 57, Hermes, New Architecture, compiler on by default) harness: scenarios S1 creation, S2 mount, S3/S3p/S3t rerender, S4 variant, S5 theme switch, S6 alloc, S7 retention, S8 startup, micro H7/H10/H11/H12, new S9 static-90 (sheet with 90% static keys), S10 reanimated (H9), S11 nav-stack (H14, `enableFreeze`). Result JSON schema (schemaVersion 1: platform, deviceKind, regime, compiler, date, commit, env, scenarios{v, scenario, title, unit, primary, lowerIsBetter, config, compare[], impls{samples[]}}), `collect.mjs` (serve/ingest/summary/compare), noise rule (sign consistency ≥ 9/10 AND |Δ| > max(p95−median)), 3 gates (S3 d vs b `total`, S4 d vs a `total`, S5 d vs b `second`), two baselines (a plain StyleSheet = delta report only, b StyleSheet + useContext + useMemo = parity claim target). Harness code (`src/bench/{env,harness,report,stats,types}`) is separated into `packages/bench-harness` (private workspace) and shared with competitor benchmark apps. Includes one H6 dev regime measurement.
- **User Story**: As a maintainer, I want to re-measure in the same regime after a library change and mechanically judge whether a gate triggered, because runtime perf is priority 1 and unmeasured numbers cannot be claimed
- **Related Use Cases**: UC-8
- **Acceptance Criteria**:
  - **happy**: GIVEN iOS simulator release + `collect.mjs serve` WHEN running all scenarios with `EXPO_PUBLIC_BENCH_AUTORUN=1 … expo run:ios --configuration Release` THEN `results/ios-simulator-release-<date>.json` is produced per the schema and `summary.md` records 'within/outside noise' verdicts for the 3 gates with regime tags
  - **happy**: GIVEN the S9 static-90 scenario registered WHEN running with `EXPO_PUBLIC_BENCH_ONLY=S9` THEN `first`/`second` of the single impl `d` are recorded in result JSON (no compare — H4 verdict complete, ADR-017)
  - **happy**: GIVEN the `packages/bench-harness` split WHEN `apps/benchmark` imports the harness as a workspace package and reruns the existing 13 scenarios THEN the result JSON schema·compare tags are identical to before and app tsc passes
  - **edge**: GIVEN a compiler off build (`experiments.reactCompiler=false`) WHEN rerunning S3·S4·S5·H10·H12 THEN `check` is ok for all impls, the filename gets `-compiler-off`, and gate verdicts are recorded the same as on
  - **error**: GIVEN adding the Reanimated Babel plugin to measure H9 (S10) WHEN rerunning the 3 gates THEN baseline a/b must not move outside noise; if they do, record contamination and split S10 into a separate app
- **Edge Cases**: Release is `ReactFabric-prod` with no `Profiler.onRender`, so measure with `performance.now()` (just before setState → last `useLayoutEffect`); no absolute comparison across regimes; only same regime·same device; do not run other builds·emulators concurrently during measurement (16 GB host); if Expo Go is foregrounded in the simulator the release app gets stuck at the prompt → launch after `simctl terminate`; S11 assumes installation of `@react-navigation/native` + native-stack + `react-native-screens` + `react-native-safe-area-context` (latest SDK 57-compatible), `STYLO_BENCH` one-line log convention for identical collection from simulator·emulator·Chrome headless·Metro logs
- **Dependencies**: F002, F003, F004, F005
- **Out-of-scope (this feature only)**: Reassure, CI device measurement, dev performance claims

#### F010 — competitor-bench
- **Description**: Measure NativeWind and Unistyles 3 only on S2/S3/S4/S5 using `packages/bench-harness` in separate Expo apps (`apps/bench-nativewind`, `apps/bench-unistyles`). Both libraries require app-wide Babel/Metro transforms that would contaminate the `apps/benchmark` baseline, so the apps are separated. Comparison records only relative comparison against baseline a (plain StyleSheet) within each app; no absolute comparison across apps·libraries or ranking claims. Versions are the latest SDK 57-compatible chosen by `npx expo install` when the step runs.
- **User Story**: As a maintainer, I want to measure competitor libraries with the same harness·same scenarios in their own apps, because only relative cost against each app's own baseline can be stated without contamination, not superiority over stylo
- **Related Use Cases**: UC-8
- **Acceptance Criteria**:
  - **happy**: GIVEN `apps/bench-nativewind` (nativewind + tailwindcss config) and `apps/bench-unistyles` (react-native-unistyles 3 + Babel plugin) WHEN running S2/S3/S4/S5 as iOS simulator release in each app THEN per-app result JSON is produced in `results/` and compare rows exist only against a within each app (`x vs a`)
  - **edge**: GIVEN a competitor library does not support Expo Go (Unistyles 3: Nitro, New Arch only) WHEN running the app THEN run via `expo run:ios` (dev client/bare) and exclude the Expo Go path from docs
  - **error**: GIVEN an SDK 57-compatible version cannot be resolved by `npx expo install` WHEN installation fails THEN record that app as blocked and do not block other apps·phases
- **Edge Cases**: Each app's baseline a is a StyleSheet that passed through that app's Babel/Metro transforms, so it differs from `apps/benchmark`'s a (relative comparison only); all apps target one Expo SDK (57) (Expo monorepo cannot have duplicate RN versions)
- **Dependencies**: F009
- **Out-of-scope (this feature only)**: Uniwind·Tamagui·Restyle benchmarks, ranking·multiplier claims

#### F011 — example-app
- **Description**: `apps/example` (Expo Router, SDK 57): one idiom per screen — `static`, `themed`, `variants`, `theme-switch` (`store.set` + `Appearance` following), `user-theme` (`createTheme`/`releaseTheme`), `dynamic-color` (`DynamicColorIOS`/`PlatformColor` tokens), `class-component` (`ThemeContext` + `resolveStyles`), `migration` (before/after side by side), `modal-check` (overlay screen + switch check under `enableFreeze`, V21). Each screen exposes PASS/FAIL text via self-verification. 1:1 correspondence with the package README idioms.
- **User Story**: As an app-developer, I want to see and learn idioms one screen at a time in a runnable example app, because constraints like hook placement·handle lifetime·SSR are hard to grasp from README text alone
- **Related Use Cases**: UC-11, UC-6
- **Acceptance Criteria**:
  - **happy**: GIVEN running `apps/example` on iOS simulator·Android emulator·web WHEN opening the 9 screens in order THEN each screen shows PASS and `npx expo-doctor`·app tsc pass
  - **happy**: GIVEN the `theme-switch` screen WHEN switching the theme and switching back THEN input state is preserved and the screen verifies that the reverted sheet is `===` the previous one
  - **edge**: GIVEN an overlay screen is open on the `modal-check` screen with `enableFreeze(true)` WHEN switching with `store.set` THEN record PASS/FAIL on whether `useStyles` consumers inside the overlay and frozen screens miss the switch (V21 verdict basis)
  - **error**: GIVEN attempting to release the current theme on the `user-theme` screen WHEN calling `releaseTheme(current)` THEN `false` is returned and the screen confirms dev W5 occurrence and shows PASS
- **Edge Cases**: On web (RNW) the `dynamic-color` screen shows 'works but not optimized'; the example app reads the workspace `lib/`, so build the library first when it changes; PASS with both React Compiler on (Expo default) and off
- **Dependencies**: F002, F003, F005, F017, F004
- **Out-of-scope (this feature only)**: EAS distribution, public Expo Go link

#### F012 — device-measurement-and-verdicts
- **Description**: Phase `4-device` (last): on iPhone real-device release (`ios-device-release` regime), re-check S3 compiler on·S4 compiler off·S9 dedupe-90 first and measure the remaining scenarios. Verdicts: (1) whether to remove dedupe (D78: if S9 shows no effect, remove `__setDedupe` and `src/core/dedupe.ts` canonical comparison code), (2) positional overload re-check (D82: S4 compiler off d vs a), (3) real-device verdicts for the 3 gates, (4) record 1.0.0 readiness. Promotion·publish are manual by the user.
- **User Story**: As a maintainer, I want to close the conditional decisions on dedupe·positional with real-device results and record 1.0.0 readiness, because it was decided not to promote 1.0.0 on simulator verdicts (D81) alone
- **Related Use Cases**: UC-10
- **Acceptance Criteria**:
  - **happy**: GIVEN the iPhone is connected·trusted WHEN measuring with `collect.mjs serve --device-kind device` + `expo run:ios --device --configuration Release` THEN `results/ios-device-release-<date>.json` is produced and S3·S4·S9·gate verdicts are recorded with regime tags
  - **happy**: GIVEN real-device S9 dedupe on/off results WHEN judged with the noise rule THEN one of 'has effect (keep)' or 'no effect (remove code)' is recorded as a decision, and on removal, re-measurement of gates confirms no regression
  - **error**: GIVEN the iPhone is Offline/`devicectl` unavailable WHEN starting the phase THEN record blocked without verdict, keep 0.1.0, and do not promote 1.0.0
  - **edge**: GIVEN a gate triggers on the real device WHEN recording the verdict THEN leave the discrepancy with simulator results and escalate whether to review architecture as a user decision (the PRD·phase do not make new decisions)
- **Edge Cases**: No real Android device (D77); if positional overload is needed, record adding a `VariantFnOf` call signature + axis-order tuple as a follow-up minor (implementation out of scope); real-device numbers also go only in result JSON·summary, with only verdicts in doc body
- **Dependencies**: F009, F011, F008
- **Out-of-scope (this feature only)**: automated 1.0.0 bump, automated publish

#### F013 — doc-migration
- **Description**: Migrate the design canonical into PRD → ADR → ARCHITECTURE → phases and delete `docs/design` (originals at git history commit 18dc754). Remove doc references from code comments (27 lines in library src, 12 in benchmark app, 2 in package README = 41 lines): remove `Phase N §x`, `D<n>`, `H<n>`, `V<n>`, `docs/design/...` references, and rewrite places that need meaning as self-contained sentences. W numbers (the dev message catalog) remain in code. Update the design entry-point wording in `AGENTS.md` to the new canonical.
- **User Story**: As a maintainer, I want code and README not to point to the design docs that will be deleted, because after the canonical moves to PRD/ADR/ARCHITECTURE, broken references produce confusion and stale docs
- **Related Use Cases**: UC-7
- **Acceptance Criteria**:
  - **happy**: GIVEN the repository after migration WHEN searching `packages/stylo-native/src` (excluding tests), `apps/benchmark`, and the package README for the pattern `Phase [0-9]|docs/design|§|\bD[0-9]+\b|\bH[0-9]+\b|\bV[0-9]+\b` THEN there are 0 matches, `W[0-9]+` references remain intact, and tsc·Jest·bob build pass
  - **happy**: GIVEN `docs/design` is deleted WHEN viewing `git log -- docs/design` THEN the originals remain at commit 18dc754 and `AGENTS.md` points to the new canonical paths
  - **error**: GIVEN removing a reference would lose the meaning of a comment (e.g., hot path operation list, allowlist rationale) WHEN fixing the comment THEN it is replaced with a self-contained explanation instead of a doc pointer, and code behavior·hot path do not change (no non-comment changes in the diff)
- **Edge Cases**: Doc references in test files are out of scope (library src·benchmark app·README only); regime labels in result JSON·summary.md are kept
- **Dependencies**: _None_
- **Out-of-scope (this feature only)**: writing ADR/ARCHITECTURE bodies (downstream doc area)

#### F014 — prewarm
- **Description**: `prewarm(h, defs?)` (`stylo-native/core` only, D82): explicit pre-build. If `defs` is omitted, all live definitions in `G.definitions` (also sweeps), and the dev Proxy is unwrapped with `RAW`. Builds only plain keys·variant tables and does not fill variant entries. Recommended to call at idle after first paint.
- **User Story**: As an app-developer, I want a way to pay the lazy build cost of the first theme-switch frame in advance, because in apps with many definitions only the first switch goes through the cold path (H2 pass, so main export is unnecessary)
- **Related Use Cases**: UC-8
- **Acceptance Criteria**:
  - **happy**: GIVEN multiple mounted definitions and a dark handle WHEN calling `prewarm(handles.dark)` at idle THEN `slots[dark.i]` is filled for each live definition, the subsequent first `store.set('dark')` switch is a slot hit without build, and variant entries remain empty
  - **edge**: GIVEN a released handle WHEN calling `prewarm` THEN per the detached build rule it is not written to the slot (dev W3)
- **Edge Cases**: Calling at module scope·during render is not recommended (loses lazy benefit, synchronous build); measure the effect with the S5 `dp` impl and judge with the noise rule
- **Dependencies**: F002
- **Out-of-scope (this feature only)**: main entry export (D82)

#### F015 — hmr-redefinition
- **Description**: When the theme module reruns (`defineThemes` recalled): issue new handles per name + release old handles with the same name + replace `initial` + for `_current`, carry over by name if `module.hot` exists (otherwise initial + warn), or if absent (Jest) reset to initial (W8). No handle rebind. Sheet module reruns push new definitions; old ones are swept after GC. Component modules have no library involvement. Jest initializes `G` with `__resetForTests()`.
- **User Story**: As an app-developer, I want the current theme preserved when editing the theme file without restarting the app, because if the old handle were rebound during Fast Refresh, cache integrity would break
- **Related Use Cases**: UC-4
- **Acceptance Criteria**:
  - **happy**: GIVEN dark is current in Metro dev with `module.hot` WHEN the theme module reruns THEN the new dark handle becomes current, the old handle is `released`, and consumers rebuild with the new slot
  - **edge**: GIVEN recalling `defineThemes` after Jest `resetModules` without `__resetForTests()` WHEN run THEN W8 is output once, old handles are released, and it resets to initial
- **Edge Cases**: An old handle left in React state (nested Provider) gets detached build + W3; even if the old index is immediately reused, `slot.handle === h` blocks it; if the current name is not in the new set, switch to initial + console.warn
- **Dependencies**: F004, F005
- **Out-of-scope (this feature only)**: _None_

#### F016 — rnw-ssr-baseline
- **Description**: react-native-web/SSR v1 = "works but not optimized" (D6). Passes through RNW `StyleSheet.create` and registers as atomic classes with identity preserved (V1·V8·V12 confirmed), with classes duplicated per theme. In SSR use only request-scoped `<ThemeProvider theme={handle}>` and do not call `store.set`. Bundlers outside Metro must define `__DEV__`.
- **User Story**: As an app-developer, I want the same code to work without breaking on Expo web/SSR, because RN compatibility (priority 3) includes the web target and optimization can be deferred
- **Related Use Cases**: UC-9
- **Acceptance Criteria**:
  - **happy**: GIVEN a Jest web project (`testEnvironment: node`, RNW 0.21) WHEN inspecting `getStyleElement()` after `renderToString` THEN themed·variant classes are in the collected CSS and the frozen container passes through RNW create
  - **edge**: GIVEN an Expo web export (compiler on/off) WHEN checking with Chrome headless `--dump-dom` THEN the example·smoke screens show PASS and render with `__DEV__: false`
- **Edge Cases**: React 19 server rendering leaves `MessageChannel` undefined in jsdom, so web tests use the node environment (SSR only); RNW `StyleSheet.create` routing optimization is follow-up
- **Dependencies**: F002
- **Out-of-scope (this feature only)**: RNW optimization, web performance measurement

#### F017 — dynamic-color-token
- **Description**: A recipe that passes `DynamicColorIOS`/`PlatformColor` tokens as-is as values of a static sheet (or themed key) (D14·D34). On iOS, a color-only zero-JS path that follows the system scheme without rerender. Android `PlatformColor` live update and behavior in `<Text>` are unverified (V19), and the boundary is documented. Following the system scheme itself is app code (`Appearance` listener → `store.set`).
- **User Story**: As an app-developer, I want color tokens alone to follow the system scheme without rerender, because iOS already has a path where JS does not intervene in light/dark color switching
- **Related Use Cases**: UC-11
- **Acceptance Criteria**:
  - **happy**: GIVEN a static sheet with a `DynamicColorIOS({ light, dark })` value WHEN the system scheme changes on iOS THEN the color changes without rerender and `createStyleSheet` does not transform the value (example screen PASS)
  - **edge**: GIVEN Android `PlatformColor` or `<Text>` WHEN using the same recipe THEN the behavior is marked unverified (V19) in the README and the example screen shows 'unverified'
- **Edge Cases**: Style objects with identical structure across themes are still registered as separate objects per theme (no dedupe, ADR-017)
- **Dependencies**: F001
- **Out-of-scope (this feature only)**: next-launch theming recipe implementation (docs only)

### 4.3 Deferred Features
| Feature Name | Reason for Deferral | Review Point |
| --- | --- | --- |
| compound variants | Excluded from v1 (D69). Addition is purely additive (`compound?: { when, style }[]`, cold path only). Feature count is priority 7, and combined axes·arrays·escape hatch can substitute. | When user demand arises and the declaration-order precedence rule can be documented (follow-up minor) |
| runtime dimensions (fontScale·breakpoint·safe-area insets) | D5: excluded from v1 theme factory inputs. Requires designing an explicit second cache dimension; v1 handles it with user code (`useWindowDimensions`). | After the direction of RN core's ShadowTree conditional styling (RFC #1010) is settled |
| positional variant overload | Unnecessary due to H3 pass (D82). `VariantFnOf<D>` is secured as the only extension point. | When real-device S4 compiler off re-check shows d vs a outside noise |
| ESLint plugin (module-scope selection, non-hook argument, non-use wrapper) | D34 roadmap. Static defense against misuse that data structures·types cannot prevent, but out of v1 scope. | After V2·V20 (rules-of-hooks·member-call hook handling) confirmation is documented |
| V2/V20 eslint confirmation documentation | Documentation-stage item with no decision impact (confirm default eslint configs of both templates·`isHook` handling). | Together with ESLint plugin review |
| FinalizationRegistry | D40: WeakRef array + sweep is sufficient. Available from Hermes 260318099 (RN 0.88+), but no adoption plan. | When the peer lower bound rises to RN 0.88 or above |
| native ShadowTree accelerator (separate package) | D9·D34: only when zero-re-render becomes a hard requirement, as a separate package with a narrow peer·scoped Metro redirect·commit hook. | When a real-device gate triggers and pure JS cannot resolve it |
| `VariantFn` precise return type | Currently the `Style` union. Exact per-axis types are a follow-up minor that changes only `VariantFn`. | When `ImageStyle`→`StyleProp<ViewStyle>` compatibility issues are reported |
| codemod (stage 1 mechanical, stage 2 semi-automated) | D70: stage 1 replaces imports, stage 2 is a 'tool that reduces the number of compile errors'. v1 is guidance only. | When migration requests accumulate |
| `createStylo` factory (theme type (a)) | D62: single module augmentation. There is one registry per process so the factory offers no benefit, and it can be added non-breaking as a type-only wrapper. | When a real case needing multiple theme types appears |
| 1.0.0 promotion | 1.0.0 publish completed (2026-09-15, tag v1.0.0). After the 4-device verdict (`device-verdicts.md`) and post-dedupe-removal gate re-measurement (no regression), the user manually bumps·publishes. | At the next minor/major release |

---

## 5. Surface Map / Information Architecture

### 5.1 Web Surfaces
_Not applicable_

### 5.2 Mobile Surfaces
| Path | Name | Description | Implements | Access | Group |
| --- | --- | --- | --- | --- | --- |
| / | example index | Example app entry. Shows the list of 9 idiom screens and each screen's PASS/FAIL summary. | example-app | app-developer | apps/example |
| /static | static | `createStyleSheet(obj)` static sheet idiom. Self-verifies identity·frozen·in-place variants replacement. | static-sheet, example-app | app-developer | apps/example |
| /themed | themed | `createStyleSheet(factory)` + `useStyles` idiom. Verifies slot hit·fallback initial. | themed-sheet-selector, example-app | app-developer | apps/example |
| /variants | variants | enum/boolean axes·defaults·`Pressable` pressed axis idiom. Verifies entry identity and default for undeclared values. | declared-variants, example-app | app-developer | apps/example |
| /theme-switch | theme-switch | `store.set` and `Appearance` following idiom. Verifies state preservation after switching and reverted sheet identity. | theme-store-bridge, example-app | app-developer, end-user | apps/example |
| /user-theme | user-theme | `createTheme`/`releaseTheme` idiom. Verifies creation·switch·release of the previous handle on accent confirmation, and W4/W5 conditions. | dynamic-user-themes, example-app | app-developer, end-user | apps/example |
| /dynamic-color | dynamic-color | `DynamicColorIOS`/`PlatformColor` token recipe. Confirms iOS system scheme following and marks Android/Text as unverified. | dynamic-color-token, example-app | app-developer | apps/example |
| /class-component | class-component | `ThemeContext` + `resolveStyles` idiom. Verifies a class component reads the same slot and follows switching. | themed-sheet-selector, example-app | app-developer | apps/example |
| /migration | migration | `StyleSheet.create` before/after side by side. Shows static stage 1 and themed stage 2 results side by side. | static-sheet, themed-sheet-selector, example-app | app-developer | apps/example |
| /modal-check | modal-check | Verifies that `useStyles` consumers do not miss theme switches under an overlay screen (`Modal`) and `enableFreeze` (V21). | theme-store-bridge, example-app | app-developer | apps/example |
| benchmark://smoke | smoke | Benchmark app smoke screen. Runs the 13 library self-verifications and exposes the `STYLO_SMOKE` log and PASS/FAIL text. | benchmark-harness-and-gates | maintainer | apps/benchmark |
| benchmark://bench | bench | Benchmark scenario execution screen. Auto-runs or partially runs via `EXPO_PUBLIC_BENCH_*` environment variables and POSTs `STYLO_BENCH` lines to the collector. | benchmark-harness-and-gates, competitor-bench, device-measurement-and-verdicts | maintainer | apps/benchmark |

### 5.3 Backend Surfaces (Endpoint Groups)
_Not applicable_

---

## 6. Surface Details

### 6.1 example index
> **Implemented Features**: F011 | **Access**: app-developer | **Platform**: Mobile

| Item | Content |
| --- | --- |
| Purpose | Entry point to navigate to the 9 idiom screens and overall PASS/FAIL summary |
| Entry Path | / |
| User Actions | Select and navigate to a screen from the list. View each screen's latest verification result |
| Key Elements | Screen list (name + one-line idiom description + PASS/FAIL badge), current theme name, compiler on/off indicator |
| Data Displayed | Per-screen verification status, current ThemeHandle name, `__DEV__`·Hermes·compiler status |
| Next Navigation | Each idiom screen (Expo Router path) |
| Empty State | Screens not opened yet are shown as 'unverified' |
| Error State | Library initialization failure (e.g. missing `defineThemes` W25) is shown as error text |
| Access Control | None (local example app) |

### 6.2 theme-switch
> **Implemented Features**: F004, F011 | **Access**: app-developer, end-user | **Platform**: Mobile

| Item | Content |
| --- | --- |
| Purpose | Demonstrate the `store.set` manual switch and `Appearance` system scheme following idioms + self-verification |
| Entry Path | /theme-switch |
| User Actions | Request light/dark switching. Turn system scheme following on and off. Type text then switch to confirm state preservation |
| Key Elements | Current theme name, switch control, system-following switch, text input field, verification result text (PASS/FAIL) |
| Data Displayed | Current handle name, switch count, reverted sheet identity verification result, input state preservation |
| Next Navigation | Return to index |
| Empty State | Not applicable (always renders with initial theme) |
| Error State | On attempting to switch to an unregistered name, shows dev W7 occurrence and keeps the theme |
| Access Control | None |

### 6.3 user-theme
> **Implemented Features**: F005, F011 | **Access**: app-developer, end-user | **Platform**: Mobile

| Item | Content |
| --- | --- |
| Purpose | Demonstrate the `createTheme` → `store.set` → `releaseTheme` previous handle per-user accent idiom + self-verification |
| Entry Path | /user-theme |
| User Actions | Choose and confirm an accent value. Check release of the previous user theme. Attempt to release the current theme to confirm rejection |
| Key Elements | Accent selection control, applied result card, live handle count, verification result text |
| Data Displayed | Current handle name/index, released handle count, free list reuse, W4/W5 occurrence |
| Next Navigation | Return to index |
| Empty State | If there is no user theme, shows initial theme |
| Error State | Missing `defineThemes` (W21)·duplicate name (W24) show the dev throw message |
| Access Control | None |

### 6.4 modal-check
> **Implemented Features**: F004, F011 | **Access**: app-developer | **Platform**: Mobile

| Item | Content |
| --- | --- |
| Purpose | Check that `useStyles` consumers do not miss switches under an overlay screen and `enableFreeze(true)` (V21) |
| Entry Path | /modal-check |
| User Actions | Open the overlay screen and switch the theme. Stack another screen on top, switch while frozen, then return |
| Key Elements | Open overlay control, themed card inside overlay, stack control, verification result text |
| Data Displayed | Render count inside overlay, sheet identity after returning from frozen screen, PASS/FAIL |
| Next Navigation | Return to index |
| Empty State | Not applicable |
| Error State | On missing a switch, shows FAIL with which consumer is stale (V21 unverified basis) |
| Access Control | None |

### 6.5 bench
> **Implemented Features**: F009, F012 | **Access**: maintainer | **Platform**: Mobile

| Item | Content |
| --- | --- |
| Purpose | Scenario execution and result submission (auto-run or manual selection) |
| Entry Path | benchmark://bench |
| User Actions | Select and run a scenario, or auto-run everything with `EXPO_PUBLIC_BENCH_AUTORUN=1`. View progress and the last result summary |
| Key Elements | Scenario selection row, progress indicator, `STYLO_BENCH` last-line summary, environment info (regime, compiler, commit) |
| Data Displayed | Per-scenario round progress, primary metric median (on-screen reference only, do not transcribe into docs), `check` result, collector response |
| Next Navigation | smoke screen |
| Empty State | If the collector is not connected, runs in log-only mode |
| Error State | On POST failure, logs without retry and continues (collect later with `ingest`) |
| Access Control | None (local benchmark app) |

---

## 7. Data Model

### 7.1 Entity Definitions

#### Registry
_Process-global `G` = `globalThis[Symbol.for('stylo-native/1')]` (one per major). All module instances in core/adapter capture `const G` once at load, and the hot path does not read symbol keys. Shared under duplicate package installs·two registries·HMR._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| nextIndex | number | monotonic, never decreases | Next theme index. Used only when the free list is empty |
| freeIndices | number[] | LIFO | `releaseTheme` pushes, `allocIndex` pops → reuses low indices, keeps `slots` dense |
| definitions | WeakRef<ThemedSheet>[] | raw instances (not Proxy) | List of live themed sheets. Dead refs are swept in place during iteration |
| pushesSinceSweep | number | sweep when policy value 64 reached, then 0 | definition push counter |
| store | ThemeStore \| undefined | created once by `defineThemes` | Single ThemeStore |
| context | unknown (React Context) | lazily created by adapter, reused by duplicate copies | `ThemeContext` object (value `ThemeHandle \| null`) |
| ThemedDef | class ctor | first loader registers, later loaders adopt | `ThemedSheet` runtime brand class slot (old name `ThemedDef` remains only in the slot key) → `instanceof` holds across two copies |
| ThemeHandle | class ctor | first loader registers | `ThemeHandle` class slot (W23 `instanceof`) |
| version | string | dev W18 once on mismatch between loaders | package version that created the registry |
| dev | DevState \| null | null in release | dev-only state |

#### ThemeStore
_The single object `{ initial, get, set, subscribe }` returned by `defineThemes(themes, initial)`. Internal `_current`/`_names`/`_listeners` are cold path only (no Map/Set on the hot path). `set`: strings resolve via `_names`, released handles ignored (W6), same handle no-op, passes the handle to listeners. The library never calls `get()` during render._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| initial | ThemeHandle | cannot be released (W4). Replaced with a new initial on HMR redefinition | no-Provider fallback base |
| _current | ThemeHandle | @internal | Current theme. Returned by `get()`. Not read during render |
| _names | Map<string, ThemeHandle> | @internal, unique names (W24) | name → handle (`defineThemes` keys + named `createTheme`) |
| _listeners | Set<(h: ThemeHandle) => void> | @internal. One root Provider is normal (0 gives dev W19) | `subscribe` listeners |

#### ThemeHandle
_An immutable handle pointing to a theme object (fixed field order → monomorphic hidden class). The cache key is the handle, not the theme object._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| i | number | @internal. Unique among live handles, reused after release | theme index = `def.slots` slot number |
| name | string \| null | null if anonymous | `defineThemes` key or `createTheme(obj, name)` name |
| theme | StyloTheme | the user object as-is (no copy·freeze). dev: key-set parity with initial (W9) | factory input |
| released | boolean | public type readonly. Only `releaseTheme`/HMR redefinition set true | release status. Not read on the hot path (only on miss path·`store.set`) |

#### ThemedSheet
_The return of `createStyleSheet(factory)` (themed sheet, definition). Private member class brand + public phantom `__r` (both have no runtime fields, 4-field fixed shape). It is identity and owns its own cache (`slots`). In dev it is returned wrapped in the allowlist Proxy._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| __r | R (phantom, optional) | no runtime field (D76) | Covariant type parameter exposure to block mutual assignability of `ThemedSheet<A>`↔`<B>` |
| factory | (t: StyloTheme) => object | @internal. Pure function, fresh literal per call (W11) | theme → raw sheet |
| slots | Array<ThemeSlot \| undefined> | @internal. index = `handle.i`, holey allowed, delete forbidden (assign undefined only) | per-theme cache |
| meta | DefMeta \| undefined | @internal. Fixed on first build, theme-independent | keys·kind·variant shape |

#### ThemeSlot
_An element of `def.slots[h.i]`. Created on first selection (`buildSlot`) and lives until `releaseTheme`/HMR redefinition. `sheet` identity is fixed for the lifetime of the slot._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| handle | ThemeHandle | hot path integrity comparison `slot.handle === h` | owning handle |
| sheet | object (R) | in dev the container is `Object.freeze`d. All themes of the same def are assembled in the same key order | plain key: object passed through `StyleSheet.create` / variant key: closure / function key: as-is |
| tables | readonly VariantTable[] | parallel to `meta.shapes`. Unreachable by enumerating the sheet (inside closures) | table per variant key |

#### DefMeta
_Theme-independent meta derived from the factory result. key·kind·shape must be the same across all themes (dev W12)._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| keys | readonly string[] | own key order. If > policy value 64, dev W17 | sheet key order |
| kind | readonly (0 \| 1 \| 2)[] | parallel to keys | 0 plain style, 1 variant, 2 function (escape hatch) |
| shapes | readonly VariantShape[] | variant keys only, in keys order | list of variant shapes |

#### VariantShape
_One per variant key per def, theme-independent (derived from the first built theme). Defines the digit positions of the mixed-radix index._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| axes | readonly string[] | declaration order = `Object.keys(decl.axes)` | axis names |
| isBool | readonly boolean[] | declared keys ⊆ {'true','false'} | whether it is a boolean axis |
| values | readonly (readonly string[])[] | bool axis is ['false','true'] | value list per axis (ordinal = position) |
| ord | readonly (Record<string, number> \| null)[] | based on `Object.create(null)`, null for bool | value → ordinal |
| stride | readonly number[] | stride[j] = Π_{k>j} card[k], stride[last] = 1 | mixed-radix digit weights |
| defaultOrd | readonly number[] | bool default 0 (false), enum default first declared value or `defaults` | default ordinal per axis |
| defaultIndex | number | Σ defaultOrd[j]·stride[j] | index for a call with no arguments |
| size | number | Π card. If > policy value 256, dev W14 | combination count = entries length |

#### VariantTable
_One per (def, handle, variant key). Owned by the closure and not enumerable from the sheet._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| shape | VariantShape | shared theme-independently | index computation rule |
| base | Style \| undefined | value for this theme | floor of all entries |
| axisStyles | readonly (readonly Style[])[] | [axis][ordinal]. Missing bool branches share the constant EMPTY (frozen {}) | per-axis styles for this theme |
| entries | Array<Style \| undefined> | length = size, holey, lazy. Array is not frozen | per-index entry cache |

#### Entry
_A lazily cached element per index of the variant table. base → assign in axis declaration order → `StyleSheet.create({ e }).e`. Identity is fixed per (def, handle, index)._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| index | number | mixed-radix, small integer (no HV32 boxing) | `entries` position |
| style | Style | dev frozen. Object passed through create | Single style object returned |

#### DevState
_`G.dev` (null in release). Stored in WeakMap/WeakSet so no fields are added to def/handle objects._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| providerMountedOnce | boolean | W19 arming | Provider mounted at least once |
| themedRenderedOnce | boolean | W19 arming | themed `useStyles` ran once without a Provider |
| defConstructions | number | > policy value 500 gives W13 | themed definition creation counter |
| liveCreated | number | > policy value 64 gives W20 | number of unreleased `createTheme` handles |
| warned | Set<string> | once-per-warning keys | keys of emitted messages |
| warnedObjects | WeakMap<object, Set<string>> | once per instance (W22·W26) | per-object warning keys |
| lastRaw | WeakMap<object, object> | W11 detection | def → previous factory return |
| createdHandles | WeakSet<object> | liveCreated decrement decision | handles created by `createTheme` |
| defIds | WeakMap<object, number> | W1/W14/W15/W16/W17 keys | raw def → dev id |
| staticSeq | number | W14 key | static sheet dev sequence number |

#### BenchResultFile
_`apps/benchmark/results/<platform>-<deviceKind>-<regime>[-compiler-off]-<yyyymmdd>.json`. Baseline for later regression tests. Same filename overwrites per scenario._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| schemaVersion | number | currently 1 | result schema version |
| platform | 'ios' \| 'android' \| 'web' |  | platform |
| deviceKind | 'simulator' \| 'emulator' \| 'device' |  | device kind |
| regime | 'release' \| 'dev' | required in filename·verdict | build regime (compiler is a separate field) |
| compiler | 'on' \| 'off' | if off, filename gets `-compiler-off` | React Compiler state |
| date | string(yyyymmdd) | local date | measurement date |
| commit | string \| null | git short hash | commit at collection time |
| collectedAt | string(ISO) |  | collection time |
| env | object | collected at runtime by the app (os, deviceName, executionEnvironment, rn, react, expo, hermes, newArch, dev, compilerOn, commit, statsKeys) | environment info |
| scenarios | Record<string, Scenario> | key = scenario id (S1…S11, H7/H10/H11/H12) | scenario results |

#### Scenario
_One scenario in the result file. `compare[]` defines the pairs subject to the noise rule verdict and gate/H tags._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| v | number | scenario schema version |  |
| scenario | string | S1…S11 / H7·H10·H11·H12 | scenario id |
| title | string |  | title |
| unit | 'ms' \| 'ns' \| 'bytes' |  | primary metric unit (do not transcribe into docs) |
| primary | string | one of the metrics keys (render, total, second, …) | metric used for verdicts |
| lowerIsBetter | boolean |  | direction |
| config | { warmup, rounds } | default 2 + 10 (S8 0+3, S7 0+1) | round config |
| compare | { target, baseline, metric, tag }[] | e.g. tag `parity`, `gate1/H1`, `gate2/H3`, `gate3/H2 second switch`, `delta(report only)` | comparison pairs |
| impls | Record<string, { label, samples: Sample[] }> | a/b/c/d/ds/dp/dn/dt/dtr etc. | per-impl samples |
| env / startedAt / durationMs / receivedAt | object / ISO / number / ISO |  | run metadata |

#### Sample
_One round sample of an impl. `collect.mjs` computes median·p95 (linear interpolation)·sign consistency._

| Field | Type | Constraint | Description |
| --- | --- | --- | --- |
| round | number | 0..rounds−1 | round number |
| metrics | Record<string, number> | includes primary | measured values |
| steps | number[] | step scenarios only (S3·S4·S5) | per tick/flip/switch values |
| alloc | Record<string, number> \| null | `HermesInternal.getInstrumentedStats()` delta (S6) | allocation·GC delta |
| check | boolean | compiler on/off correctness gate | render value verification result |
| note | string |  | note |

### 7.2 Entity Relationships
- Registry 1 — 0..1 ThemeStore (`G.store`, `defineThemes` once). Registry 1 — * ThemedSheet (WeakRef list, dead refs removed by sweep).
- ThemeStore 1 — * ThemeHandle (`_names`, `initial`, `_current`). ThemeHandle references the theme object but neither owns nor copies it.
- ThemedSheet 1 — * ThemeSlot (`slots[handle.i]`, holey). ThemedSheet 1 — 0..1 DefMeta (fixed on first build).
- ThemeSlot 1 — 1 ThemeHandle (ownership, integrity comparison). ThemeSlot 1 — * VariantTable (parallel to `meta.shapes`).
- DefMeta 1 — * VariantShape (variant key order). VariantTable * — 1 VariantShape (shared across themes). VariantTable 1 — * Entry (lazy per index).
- root ThemeProvider 1 — 1 ThemeStore (subscription). ThemeContext value = ThemeHandle | null → `useStyles` consumers pick a ThemeSlot from ThemedSheet.slots.
- DevState 1 — 1 Registry (`G.dev`, null in release).
- BenchResultFile 1 — * Scenario (key = id). Scenario 1 — * impl, impl 1 — * Sample. Scenario.compare[] references impl pairs. A file is identified by regime·deviceKind·compiler·date, and only same regime·same device are compared.

### 7.3 Data Storage Strategy
- **Server**: None (pure client library, no server components·network). SSR uses request-scoped `<ThemeProvider theme={handle}>` and does not use the process-global store.
- **Client**: A single process-global `globalThis[Symbol.for('stylo-native/1')]` slot (one per major) holds the Registry (counters·free list·definitions·store·context·classes·version·dev). No persistent storage (next-launch theming is an app recipe).
- **Cache**: slot/table/entry owned by the definition (module lifetime; invalidated per slot by `releaseTheme`/HMR redefinition; when user modules drop the def, WeakRef allows GC alongside). Benchmark result JSON in `apps/benchmark/results/` (regime-labeled filename, baseline).

### 7.4 Ubiquitous Language
| Term | Definition | Consolidated Synonyms |
| --- | --- | --- |
| static sheet | Result of `createStyleSheet(obj)`. The very object passed through `StyleSheet.create` (identity). Only variants keys are replaced in place with a closure. | static sheet |
| themed sheet | Result of `createStyleSheet(factory)`. Brand class instance owning `factory`, `slots[]`, `meta` (runtime class name `ThemedSheet`; the old name `ThemedDef` remains only in the global slot key). | definition, def, ThemedSheet, ThemedDef |
| theme | The user theme object (no copy·freeze). Factory input, typed as augmented `StyloTheme`. | _Not applicable_ |
| ThemeHandle | `{ i, name\|null, theme, released }`. `i` is the theme index (= slot number, LIFO free list reuse). Cache key. | handle, theme index |
| ThemeStore | The single object `{ initial, get, set, subscribe }` returned by `defineThemes(themes, initial)`. Do not use the name 'setTheme' (= `store.set`). | store |
| slot | `def.slots[h.i]` = `{ handle, sheet, tables }`. Created on first selection, lives until release/HMR redefinition. | ThemeSlot |
| entry | Lazily cached element per index of the variant table (single frozen style object). | variant entry |
| variants | `variants({ base?, axes, defaults? })` declaration. Application order base → axis declaration order (later overrides earlier). Arguments are object literals only. | declarative variants, VariantDecl |
| axis | An axis of variants. enum axis (keys = values, declaration order = ordinal) or boolean axis. | axis |
| ordinal | Integer index of an axis value (position in values). Default is defaultOrd. | _Not applicable_ |
| mixed-radix index | `idx = Σ ordinal_j × stride_j`. Position in the entries array. Operands are small integers. | variant index |
| boolean axis | Axis whose declared keys ⊆ {'true','false'}. `false` branch synthesized as `{}`, default false, `boolean` in `Args<A>`. | _Not applicable_ |
| compound variants | Style applied when multiple axes match simultaneously. Excluded from v1 (D69), addition is additive. | _Not applicable_ |
| escape hatch | A sheet key whose value is a function. No library cache, runs every render, result frozen in dev, must be pure. | function-valued key |
| bridge | The path where one root `ThemeProvider` subscribes to the store (useState + useLayoutEffect + re-check after subscribing) and passes the handle down via Context. | root Provider subscription |
| fallback | Using `store.initial` when there is no Provider. `store.get()` forbidden during render. | no-Provider fallback |
| hot path | themed `useStyles` entry·variant call. Release allocations 0, no Proxy/Map/Symbol keys/computed string (except axes). | warm path |
| cold path | Paths outside the hot path such as build/fill/sweep/HMR/`store.set`. Map/Set·allocations allowed. | _Not applicable_ |
| dev message | `[stylo]`-prefixed dev-only diagnostics W1~W26 (W26 added this time). 7 throws (W10·W11·W12·W21·W23·W24·W25). W numbers are the code catalog. | W1~W26, [stylo] diagnostics |
| dev Proxy | dev-only themed sheet wrapper. Allowlist·symbol passthrough, other string keys give W1 once + `undefined`, non-throwing. Absent in release. | _Not applicable_ |
| detached build | A rebuild that is not written to cache when selecting with a released handle (every render). dev W3 once. | _Not applicable_ |
| sweep | Removal of dead WeakRefs from `G.definitions`. Only in `releaseTheme`·`prewarm`·64th push (policy value). | _Not applicable_ |
| prewarm | Explicit pre-build (`/core` only). Does not fill variant entries. | _Not applicable_ |
| HMR redefinition | On theme module rerun: issue new handles + release old handles + carry `_current` over (no rebind). | theme module rerun |
| regime | Measurement environment tag: `ios-simulator-release`, `ios-simulator-release-compiler-off`, `android-emulator-release`, `ios-simulator-dev`, `ios-device-release` (real device, not yet), `host` (tsc). Never state numbers without a regime. | measurement environment |
| real device | `ios-device-release` regime (iPhone release primary measurement, D77). No numbers yet. Measured in the 4-device phase. | device regime, iPhone real device |
| gate | 3 review gates: S3 d vs b `total`, S4 d vs a `total`, S5 d vs b `second`. All did not trigger on simulator/emulator release (D81). | review gate |
| noise rule | 'outside noise' only when sign consistency ≥ 9/10 AND \|Δ\| > max(p95−median). Otherwise 'within noise'. | within/outside noise verdict |
| baseline | Two: a = plain StyleSheet (delta report only), b = StyleSheet + useContext + useMemo (parity claim target). | baseline a, baseline b, reference |
| hypothesis | H1~H14. Verdicts are pass/fail/partial/unmeasured + regime. | H1~H14, hypothesis |
| verification item | V1~V21. States are confirmed/partial/unverified. | V1~V21, item requiring verification |
| decision | D1~D83, non-negotiable. Consolidated by the ADR. | D1~D83, fixed decision |
| policy value | Arbitrary constants, not measurements: sweep 64, defConstructions 500, variant size 256, sheet keys 64, live themes 64. The 1.5× tsc budget is also a policy criterion. | policy value |
| scenario | Benchmark scenarios: S1 creation, S2 mount, S3/S3p/S3t rerender, S4 variant, S5 theme switch, S6 alloc, S7 retention, S8 startup, micro H7/H10/H11/H12; new S9 static-90, S10 reanimated, S11 nav-stack. | benchmark scenario, S1~S11 |
| useStyles | themed sheet selector hook. Only selects a precomputed per-theme sheet and does not build (except the lazy build on first selection). | selector hook |
| benchmark harness | `apps/benchmark` and its harness code (to be separated into `packages/bench-harness`). | benchmark app, apps/benchmark, bench-harness |
| competitor benchmark | Measuring NativeWind/Unistyles in their own apps with the same harness (relative comparison against each app's baseline a only). | apps/bench-nativewind, apps/bench-unistyles |
| Registry | Global `G` = `globalThis[Symbol.for('stylo-native/1')]`. | G, global slot |

---

## 8. Backend Specifics

_This project does not include a Backend._

---

## 9. Mobile Specifics

### 9.1 Required Permissions
_None_

### 9.2 Platform Differences (iOS / Android)
| Feature | iOS | Android |
| --- | --- | --- |
| Color token zero-JS path (`DynamicColorIOS`/`PlatformColor`) | A `DynamicColorIOS` value passes through the static sheet as-is and follows the system scheme without rerender (color only, D14) | `PlatformColor` live update and behavior in `<Text>` are unverified (V19). Boundary documented; system scheme following is app code (`Appearance` → `store.set`) |
| `__DEV__` definition | Metro (RN CLI·Expo) inlines it as a literal, removing the dev module from the release bundle | Same. Only when using RNW outside Metro (webpack/Vite/Next.js) does the bundler need to define it |
| Hermes value representation | HV64 (memory characteristics are hypotheses; S7 iOS/Android per-theme allocation ratio differences only in result JSON) | HV32: non-int32 double boxing (mixed-radix index is a small integer, so no boxing). Real-device measurement is outside v1 scope (D77) |
| Benchmark build·collection | `expo run:ios --configuration Release` (simulator/real device), collector host LAN IP | Gradle `assembleRelease -PreactNativeArchitectures=arm64-v8a` → `adb install`, collector `10.0.2.2`, `usesCleartextTraffic` |
| React Compiler | on (Expo default) performance matrix + off correctness gate (D77) | on only (emulator reference measurement) |

### 9.3 Offline and Sync Strategy
- **Storage**: Not applicable (library, no persistent storage·network). Benchmark results are local files (`apps/benchmark/results/`)
- **Conflict Resolution**: Not applicable
- **Network State**: Not applicable. The benchmark app operates in log-only mode when the collector is not connected and collects later with `ingest`

### 9.4 Push Notifications
_None_

---

## 10. Security & Authorization

### 10.1 Authentication
- **Method**: None (library, no user accounts)
- **Provider**: None
- **Token Lifecycle**: Not applicable

### 10.2 Authorization / RBAC
| Enforcement Point | Method |
| --- | --- |
| Package public surface | `@internal` + `stripInternal` removes internal fields from `.d.ts`, deep imports blocked by `exports`, dev Proxy allowlist blocks direct themed key access (dev) |
| npm publish·1.0.0 promotion | No automation. Run manually by the user (stays logged out of npm) |

### 10.3 Data Access Scoping
| Role | Scope |
| --- | --- |
| app-developer | Public API·types only. `__resetForTests`·`prewarm` are `stylo-native/core` (test·internal use) |
| maintainer | Source·benchmark·result JSON·release preparation in full (within D1~D83) |
| end-user | None (experienced indirectly through the app) |

---

## 11. Non-Functional Requirements

> All items are **technical contracts**. They do not include business outcome promises such as KPI/DAU/conversion.

### 11.1 Performance
- themed `useStyles` per-render cost must be within noise rule of baseline b (StyleSheet + useContext + useMemo) (gate S3 d vs b `total`, H1). Verdicts: ios-simulator-release pass, ios-simulator-release-compiler-off pass, android-emulator-release pass, ios-device-release unmeasured. Delta against baseline a is report-only and not claimed.
- variant calls (object argument, computed string axis reads) must be within noise rule of hand-written arrays (baseline a) (gate S4 d vs a `total`, H3). Verdicts: pass in the three reference regimes (note: the compiler off median difference is a real-device re-check item, D82).
- The second theme switch must be within noise rule of baseline b, with only the first switch exceeding by the lazy build, and first−second must be under one frame (gate S5 d vs b `second`, H2). Verdicts: pass in the three reference regimes → `prewarm` is `/core` only.
- release hot path (themed `useStyles` entry·variant call) must have 0 library allocations, no Proxy·getter·Map·Symbol keys·dictionary mode, and computed string reads only for variant axes (`args[axis]`·`ord[value]`). Operation list: InstanceOf 1 + `useContext` 1 + IC'd GetById 4 + uint32 GetByVal 1 + `===` 3.
- `slot.handle === h`·`instanceof` brand were outside noise in microbenchmarks but concluded invisible at scenario scale (H10·H12, D80). Not re-reviewed.
- S3p (style preceding prop change)·S3t (`<Text>` array style) must have no library-specific delta (H8 pass; difference vs a is themed implementation common cost).
- live memory must be linear in Σ_{live handle} Σ_{rendered def}(sheet + unshared style + closure + filled entry) (H5 partial pass: allocation linearity confirmed, residual heap after release unmeasured due to lack of forced GC). `slots.length` is bounded by the maximum concurrent live themes.
- Policy values (to be changed by measurement, not measurement results): sweep 64 pushes, defConstructions 500, variant size 256, sheet keys 64, live themes 64.
- tsc check time must be within 1.5× relative to a `StyleSheet.create` project via `h13-tsc.mjs` (sheet 500 × 10 keys × theme 3, host regime) (policy criterion, D79). Currently H13 fail → simplify in the type-safety feature, blocked if not met.
- Creation cost (S1 creation, S8 startup) is cold path and not a gate. Report only.
- dedupe was within noise on vs off for both S5 (static 50%)·real-device S9 (static 90%) (H4 no effect), so the code was removed per D78 (ADR-017); post-removal re-measurement of the 3 gates was also within noise. OQ-5 resolved.
- H6 (dev/release difference)·H9 (Reanimated worklet capture)·H14 (nav stack consumer-count proportionality) are unmeasured and are measured in this `1-measurement` phase via dev regime·S10·S11 respectively. No dev build performance claims.
- All verdicts carry a regime tag and numbers go only in result JSON·summary. Before real-device release measurement, no performance number is stated as fact.

### 11.2 Reliability
- Same behavior with React Compiler on/off: S3·S4·S5·H10·H12 `check` all ok (correctness gate, iOS), smoke 13/13 PASS (on/off, iOS·web), compile snapshots (`s.card`·`cond && s.row`·variant calls are deps).
- dev/release separation tests: dev Proxy·HMR stash·freeze are absent in release, so the two paths are tested separately. 0 `[stylo]` in the release bundle, no `core/dev.js` in sourcemaps.
- The packed tarball passes Jest·typeprobe tsc in both fixtures `@react-native/jest-preset` (RN 0.87.1) and `jest-expo` (57) (same version tarball reuses npm cache → uninstall then install).
- npm/yarn/bun/pnpm installation verification and `npm pack --dry-run` pass. No dependencies·postinstall, peers `react: *`, `react-native: >=0.82`.
- Hot path integrity: under index reuse, a released handle never receives another theme's slot (`slot.handle === h` + `released` + detached build). Pinned with Jest.
- When two copies load they work by sharing the same global slot (`instanceof`·slot sharing confirmed by Jest `isolateModules`, no actual duplicate pnpm fixture V11 partial).
- HMR·Jest: carry over/reset by presence of `module.hot`, initialize `G` with `__resetForTests()`, `store.set` inside `act()`.
- tsc strict + all `__typetests__` `@ts-expect-error` valid, `expo-doctor` passes, app tsc passes (benchmark·example·competitor benchmark apps).

### 11.3 Accessibility
- Not applicable (styling library; accessibility is the app component's responsibility). The library does not touch `accessibility*` props.

### 11.4 Internationalization
- The package README provides English/Korean versions and their content must be identical (no code lines·doc names·numbers).
- dev message wording is English only (code catalog W1~W26, character-pinned tests). Not localized.
- RTL is not a cache dimension (D5).

### 11.5 Observability
- The benchmark app exposes results as a single-line `STYLO_BENCH` log (JSON) and POSTs to the collector (`collect.mjs serve`). smoke is a single `STYLO_SMOKE` line + on-screen PASS/FAIL text.
- Result JSON schema (schemaVersion 1) and filename convention (`<platform>-<deviceKind>-<regime>[-compiler-off]-<yyyymmdd>.json`) always label the regime. `summary.md` is regenerated with `collect.mjs summary`.
- `[stylo]` dev messages (W1~W26) are the only diagnostics channel in dev builds and are emitted once per key. Release has no diagnostics path.
- Record S6 allocation·GC as deltas of numeric keys from `HermesInternal.getInstrumentedStats()` (no forced GC).

---

## 12. Tech Stack

> All versions extracted from `package.json`. For monorepo, sub-packages take precedence.

### 12.1 Web
_Not applicable_

### 12.2 Mobile
- **react-native 0.86.3 (Expo SDK 57; `fixtures/jest-rn` is 0.87.1)** — target runtime (New Architecture, Hermes). peer `>=0.82`
- **react 19.2.3** — adapter (`useContext`, `useState`, `useLayoutEffect`)
- **expo ~57.0.22 (SDK 57)** — benchmark·example·competitor benchmark app runtime, `expo run:ios/android`, `expo export`
- **typescript ~5.9.3 (library) / ~6.0.3 (apps·H13 host)** — strict types, `__typetests__`, `h13-tsc.mjs`
- **react-native-builder-bob ^0.43.1** — CJS + ESM + `.d.ts` (`stripInternal`) dual build
- **jest ^29.7.0** — native (`@react-native/jest-preset` 0.86.3) + web (node, SSR) projects
- **@react-native/jest-preset / jest-expo 0.86.3 / 57 (fixtures)** — packed tarball verification with both presets
- **@testing-library/react-native ^14.0.1** — adapter tests (`render`, `act`)
- **react-native-web ^0.21.2** — web/SSR tests·Expo web export
- **babel-plugin-react-compiler 1.0.0** — compile snapshot (V7), Expo `experiments.reactCompiler`
- **react-native-reanimated / react-native-worklets planned — latest SDK 57-compatible chosen by `npx expo install` when the step runs** — S10 (H9) worklet capture scenario
- **@react-navigation/native / @react-navigation/native-stack / react-native-screens / react-native-safe-area-context planned — latest SDK 57-compatible (`npx expo install`)** — S11 (H14) 5-deep nav stack + `enableFreeze`
- **expo-router planned — latest SDK 57-compatible (`npx expo install`)** — `apps/example` screen routing
- **nativewind / tailwindcss planned — latest SDK 57-compatible (`npx expo install`)** — `apps/bench-nativewind`
- **react-native-unistyles planned — 3.x, latest SDK 57-compatible (`npx expo install`)** — `apps/bench-unistyles` (Babel plugin + Nitro, New Arch only)

### 12.3 Backend
_Not applicable_

### 12.4 Shared Dependencies
- **Hermes OSS Release 250829098.0.17 (Hermes V1, bundled with RN 0.86.3)** — JS engine. `HermesInternal.getInstrumentedStats`/`getRuntimeProperties`
- **Node.js ≥ 22 (dev)** — `collect.mjs`, `h13-tsc.mjs`, `gen-s8.mjs`

### 12.5 Package Manager
- **yarn 4.18.0 (workspaces: `packages/*`, `apps/*`; `corepack yarn`)**

---

## 13. Assumptions & Open Questions

### 13.1 Assumptions
- V2·V3·V18·V19·V20·V21 are unverified and remain as documentation-stage items with no decision impact (V3 has a confirmation opportunity in S10, V21 in example `modal-check`·S11).
- H6/H9/H14 are unmeasured and are measured via dev regime·S10·S11 in the `1-measurement` phase. No related claims until measured.
- There are no real-device (ios-device-release) numbers. The iPhone 12 mini is currently Offline, so the `4-device` phase may start blocked.
- D82's positional overload decision is conditional (re-review after real-device S4 compiler off re-check). Until then only the `VariantFnOf` extension point is maintained.
- Assume the Reanimated Babel plugin does not contaminate the `apps/benchmark` baseline a/b, and confirm by re-measuring the 3 gates. If contaminated, split S10 into a separate app.
- NativeWind/Unistyles/Reanimated/react-navigation/expo-router versions are fixed to the latest SDK 57-compatible chosen by `npx expo install` when the step runs (no pinned versions in the PRD).
- The library package maps to `expo` in ARCHITECTURE's platform enum (there is no separate enum to express a pure-JS RN library).
- There is no LICENSE file yet, only the `license: MIT` declaration in `package.json`. Add the file in `0-v1-hardening`.
- Since npm is not logged in, publish is manual by the user. Only up to `npm pack --dry-run` is automated.
- The public GitHub repo is `onepunch-tk/stylo-native`, and the `repository` field points to it.
- Phase order is `0-v1-hardening` → `1-measurement` → `2-competitors` → `3-example` → `4-device` (real device last), and this PRD does not specify order within a phase.
- After `docs/design` deletion, original references are only via git commit 18dc754. The §2 decision summary in this PRD is a temporary canonical until the ADR consolidates it.
- The 41 doc-reference lines in code comments (library src 27, benchmark app 12, package README 2) are as of exploration time, and actual removal is verified by grep 0 matches.

### 13.2 Open Questions
| ID | Question | Blocking Impact | Decision Deadline |
| --- | --- | --- | --- |
| OQ-1 | In which step are unverified items V2·V3·V18~V21 documented·confirmed (no decision impact)? | false | At the end of the `3-example` phase (V3·V21 have measurement opportunities) |
| OQ-2 | Measurement results and verdicts for H6 (dev regime)·H9 (S10 Reanimated)·H14 (S11 nav stack) | false | At the end of the `1-measurement` phase |
| OQ-3 | When real-device (ios-device-release) measurement becomes possible — resolving iPhone connection·trust status | true (1.0.0 promotion only; 0.1.0 progress is non-blocking) | Before the `4-device` phase starts |
| OQ-4 | Whether positional overload is needed (real-device S4 compiler off d vs a re-check, D82) | false | At the end of the `4-device` phase |
| OQ-6 | Does the Reanimated Babel plugin contaminate the `apps/benchmark` baseline (confirmed by re-measuring the 3 gates)? | false | Right after adding S10, within `1-measurement` |
| OQ-7 | Does the H13 type simplification satisfy the 1.5× budget while preserving typo detection (step blocked if not met)? | false | In the corresponding step within `0-v1-hardening` |

---

## 14. Appendix

### 14.1 References
- git history: `docs/design/` at commit 18dc754 (README.md decision log D1~D83·V1~V21·H1~H14, phase3-data-structures.md, phase4-public-api.md, phase5-report.md, phase6-report.md, research/benchmark-methodology.md) — for original references after deletion
- `apps/benchmark/results/`: measured JSON (`ios-simulator-release-20260914.json`, `ios-simulator-release-compiler-off-20260914.json`, `android-emulator-release-20260914.json`, `h13-tsc-20260914.json`), all labeled by regime, no real-device files
- `apps/benchmark/results/README.md`: result JSON schema (schemaVersion 1)·measurement definitions·procedure·run commands
- `apps/benchmark/results/summary.md`: table generated by `collect.mjs summary` (noise rule rules at top)
- root `AGENTS.md`: repository working rules (layout·commands·10 disciplines)
- `packages/stylo-native/README.md` (currently prototype documentation; rewritten as usage docs in v1 hardening)
- `packages/stylo-native/src/core/dev.ts`: dev message catalog W1~W25 (+W26 planned)

### 14.2 Document History
| Date | Author | Change |
| --- | --- | --- |
| 2026-09-14 | harness:brainstorming PRD generator (based on TaekyungHa's approved consolidated intent) | Initial draft — migrated Phase 1–6 design·prototype·benchmark results into the v1 PRD (no reopening D1~D83, no performance numbers) |

### 14.3 Addendum Index
_No addenda yet._
