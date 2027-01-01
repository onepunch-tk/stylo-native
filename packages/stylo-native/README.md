# stylo-native

[Korean](./README.ko.md)

A pure-JS React Native style library that keeps the `StyleSheet.create` mental model — declare at module scope, render plain `View`/`Text` — and adds themes, declarative variants, caching and TypeScript on top. The baseline it is measured against, and stays compatible with, is `StyleSheet.create`.

## Install

```sh
npx expo install stylo-native
# or
npm i stylo-native
yarn add stylo-native
pnpm add stylo-native
bun add stylo-native
```

## Requirements

- **New Architecture only.** Peer dependencies are `react-native >= 0.82` and `react` (`*`). There is no upper bound.
- **Pure JS.** No native code, no dependencies, no postinstall. It runs in Expo Go.
- **`__DEV__` must be defined.** The library reads the `__DEV__` global directly to separate dev and release code paths. Metro (React Native CLI, Expo), `@react-native/jest-preset` and `jest-expo` define it for you. If you bundle react-native-web **outside Metro** (webpack, Vite, Next.js, …) you must define it yourself; otherwise loading the module throws `ReferenceError: __DEV__ is not defined`.

```js
// webpack
new webpack.DefinePlugin({
  __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
});

// vite.config.js
export default defineConfig(({ mode }) => ({
  define: { __DEV__: JSON.stringify(mode !== 'production') },
}));
```

## Quick start

1. Declare your theme type once with module augmentation, and define the themes **exactly once per app, at module scope**. `defineThemes` returns `{ handles, store }` — `store` is not a library export, it is this return value.

```ts
// theme.ts
import { defineThemes } from 'stylo-native';

export interface AppTheme {
  colors: { bg: string; fg: string; accent: string };
  space: { sm: number; md: number };
}

declare module 'stylo-native' {
  interface StyloTheme extends AppTheme {}
}

const light = {
  colors: { bg: '#ffffff', fg: '#111111', accent: '#0066ff' },
  space: { sm: 4, md: 8 },
} satisfies AppTheme;

const dark = {
  colors: { bg: '#000000', fg: '#eeeeee', accent: '#66aaff' },
  space: { sm: 4, md: 8 },
} satisfies AppTheme;

export const { handles, store } = defineThemes({ light, dark }, 'light');
```

2. Mount one root `<ThemeProvider store={store}>`.

```tsx
// App.tsx
import { ThemeProvider } from 'stylo-native';
import { store } from './theme';

export default function App() {
  return (
    <ThemeProvider store={store}>
      <Root />
    </ThemeProvider>
  );
}
```

3. Declare sheets at module scope with a factory, and select the current theme's sheet in the component with `useStyles`.

```tsx
// Card.tsx
import { Text, View } from 'react-native';
import { createStyleSheet, useStyles } from 'stylo-native';

const styles = createStyleSheet((t) => ({
  card: { backgroundColor: t.colors.bg, padding: t.space.md },
  title: { color: t.colors.fg },
}));

export function Card({ title }: { title: string }) {
  const s = useStyles(styles);
  return (
    <View style={s.card}>
      <Text style={s.title}>{title}</Text>
    </View>
  );
}
```

The factory is not called when the sheet is declared, so the import order between the theme module and sheet modules does not matter. `defineThemes` only has to run before the first themed render — importing `store` from the root component guarantees that.

## Static sheets

`createStyleSheet(object)` is `StyleSheet.create`: it returns the **same object** (identity) and you read `styles.row` directly, no hook needed.

```ts
import { createStyleSheet } from 'stylo-native';

const styles = createStyleSheet({
  row: { flexDirection: 'row' },
  gap: { width: 8 },
});

// styles.row — the object StyleSheet.create would give you
```

Passing a static sheet to `useStyles` is allowed and returns the same object without touching any context, so a component can treat static and themed sheets uniformly.

## Themed sheets

`createStyleSheet((t) => ({ ... }))` declares a themed sheet. The factory receives the current theme (`StyloTheme` after augmentation).

- The factory must be **pure** and must **return a new object literal on every call** — `(t) => ({ ... })`. Returning the same object twice throws in dev.
- Every theme must produce the **same shape**: the same keys, the same variant axes, the same value kinds. A mismatch throws in dev.
- The per-theme sheet is **built lazily** the first time that theme is selected, then **cached**. Selecting the same theme always returns the same object, so `style={s.card}` keeps a stable identity and React Native can skip diffing unchanged styles.
- A themed sheet is opaque: reading `styles.card` directly is a **compile error**. In dev the runtime also warns once and returns `undefined`; it never throws for this.
- Do not spread a themed sheet (`{ ...styles }`). The spread copy loses its brand and is treated as a static sheet (dev warns).

```tsx
const styles = createStyleSheet((t) => ({
  card: { backgroundColor: t.colors.bg },
  row: { flexDirection: 'row' },
}));

function Row({ highlighted }: { highlighted: boolean }) {
  const s = useStyles(styles);
  return <View style={[s.row, highlighted && s.card]} />;
}
```

## Variants

`variants({ base?, axes, defaults? })` declares a finite set of style combinations. The sheet key becomes a function you call with an **object argument**; the result is a single cached style object per combination.

```tsx
import { Pressable, View } from 'react-native';
import { createStyleSheet, useStyles, variants } from 'stylo-native';

const styles = createStyleSheet((t) => ({
  button: variants({
    base: { borderRadius: 8, padding: t.space.md },
    axes: {
      tone: {
        primary: { backgroundColor: t.colors.accent },
        ghost: { backgroundColor: 'transparent' },
      },
      disabled: { true: { opacity: 0.4 } },
    },
    defaults: { tone: 'primary' },
  }),
  press: variants({ axes: { pressed: { true: { opacity: 0.6 } } } }),
}));

function Button({ tone, disabled }: { tone?: 'primary' | 'ghost'; disabled?: boolean }) {
  const s = useStyles(styles);
  return <View style={s.button({ tone, disabled })} />;
}

function PressTarget() {
  const s = useStyles(styles);
  // A variant with a `pressed` axis can be passed as the Pressable style callback.
  return <Pressable style={s.press} />;
}
```

Rules:

- **Call with an object.** `s.button({ tone: 'ghost', disabled: true })`; key order does not matter. `s.button()` uses the defaults. Axis names and values are checked at compile time.
- **Apply order** is `base` → axes in declaration order; later axes override earlier ones.
- **Boolean axis**: an axis whose keys are only `true` and/or `false`. The `false` branch is synthesized as an empty style if you omit it, the default is `false`, and the argument is typed `boolean`.
- **Enum axis default** is the first declared value unless `defaults` says otherwise.
- **Unknown values** at runtime (untyped data) fall back to the default value — the library never throws in a variant call. Dev warns once per value.
- **Same arguments → same object.** Each combination is built once, on first use.
- **`pressed` is opt-in.** Only a variant that declares a `pressed` axis type-checks as a `Pressable` style callback.
- **No compound variants.** To style a specific combination, either combine the axes into one (`toneDisabled: { primaryOn, primaryOff, … }`), compose an array (`[s.button({ tone }), disabled && s.dim]`), or use an escape hatch function.

Static sheets can contain variants too; the rules are the same.

## Switching the theme globally

```ts
import { handles, store } from './theme';

store.set('dark');        // by name
store.set(handles.dark);  // by handle
```

- Call `store.set` from **event handlers, effects or module scope — never during render**. In tests wrap it in `act()`.
- Only the root `<ThemeProvider store={store}>` subscribes to the store. On a change it updates its context value; components that called `useStyles` or `useTheme` re-render and pick up the cached sheet for the new theme (built on first use). Switching back returns the previously built object.
- Unknown names and released handles are ignored (dev warns). Passing a plain theme object instead of a handle throws in dev.
- Following the **system color scheme** is app code — the library does not subscribe to `Appearance`:

```ts
import { Appearance } from 'react-native';
import { store } from './theme';

Appearance.addChangeListener(({ colorScheme }) => {
  store.set(colorScheme === 'dark' ? 'dark' : 'light');
});
```

Scoped and nested providers:

- `<ThemeProvider theme={handles.dark}>` pins a subtree to one theme. It does not subscribe, so `store.set` does not affect it.
- A nested `<ThemeProvider>` with no props inherits the parent's theme.
- `store` and `theme` cannot be given together (compile error; in plain JS `theme` wins and dev warns).
- With no provider at all (Jest, Storybook) `useStyles` and `useTheme` fall back to the initial theme without warning.

## Per-user dynamic themes

`createTheme(theme, name?)` creates a new theme handle at runtime; `releaseTheme(handle)` frees it.

```ts
import { createTheme, releaseTheme, type ThemeHandle } from 'stylo-native';
import { handles, store } from './theme';

let current: ThemeHandle | undefined;

function applyAccent(accent: string) {
  const next = createTheme(
    { ...handles.light.theme, colors: { ...handles.light.theme.colors, accent } },
    'user-accent',
  );
  store.set(next);
  if (current !== undefined) releaseTheme(current);
  current = next;
}
```

- The theme object must be the **full theme** (same keys as the initial theme) — spread an existing theme and override what changes. Partial objects are a compile error and dev warns about missing keys.
- Call `createTheme` **after `defineThemes`** (dev throws otherwise) and from **handlers or effects**, not during render: StrictMode renders twice and would leak a handle. Keep the handle in state if the component needs it.
- `releaseTheme` returns `true` on success. It returns `false` and releases nothing for the **initial** theme, for the **current** theme (switch away with `store.set(other)` first) and for an already released handle. There is no automatic switch.
- Releasing clears that theme's cached sheets from every live definition. A released handle that is still selected somewhere (a nested provider, stale state) still renders the correct styles, but rebuilds them on every render without caching; dev warns once.
- The optional name is what dev messages show and what `store.set(name)` resolves at runtime. The store's name type is the union of the `defineThemes` names, so in TypeScript switch by handle (`store.set(next)`) or widen the store once: `const anyStore: ThemeStore<string> = store`. Creating a second theme with a name that is still in use throws in dev; release the old one first.

## `DynamicColorIOS` / `PlatformColor` tokens

Color tokens from React Native pass through a sheet untouched. On iOS this gives you colors that follow the system light/dark scheme **without any JavaScript re-render**, independent of the library's theme switching.

```ts
import { DynamicColorIOS, PlatformColor } from 'react-native';
import { createStyleSheet } from 'stylo-native';

const styles = createStyleSheet({
  surface: { backgroundColor: DynamicColorIOS({ light: '#ffffff', dark: '#000000' }) },
  label: { color: PlatformColor('label') },
});
```

This is verified for **iOS colors only**. Live updates of Android `PlatformColor`, and behavior on `Text`, are not verified.

## Class components

Class components cannot call hooks. Use `ThemeContext` as `contextType` and resolve the sheet with `resolveStyles` from `stylo-native/core`. It reads the same per-theme cache as `useStyles`.

```tsx
import { Component, type ContextType } from 'react';
import { View } from 'react-native';
import { createStyleSheet, ThemeContext } from 'stylo-native';
import { resolveStyles } from 'stylo-native/core';
import { store } from './theme';

const styles = createStyleSheet((t) => ({
  card: { backgroundColor: t.colors.bg },
}));

class LegacyCard extends Component {
  static contextType = ThemeContext;
  declare context: ContextType<typeof ThemeContext>;

  render() {
    const s = resolveStyles(styles, this.context ?? store.initial);
    return <View style={s.card} />;
  }
}
```

`this.context` is `null` when there is no provider above; fall back to `store.initial` as shown.

## Escape hatch: function values

If a sheet value is a function, it is passed through as is.

```tsx
const styles = createStyleSheet((t) => ({
  swatch: (color?: string) => ({ backgroundColor: color ?? t.colors.accent }),
}));

function Swatch({ color }: { color?: string }) {
  const s = useStyles(styles);
  return <View style={s.swatch(color)} />;
}
```

- The library does **not cache** these results; the function runs on **every render**.
- It **must be pure** — the React Compiler may memoize the call site, so reading outside mutable state would go stale.
- In a themed sheet, dev freezes the returned object so accidental mutation is caught early.
- Use it for unbounded inputs (arbitrary colors, computed sizes). Finite sets belong in `variants`.

## Web and SSR

- **react-native-web** works: sheets go through react-native-web's `StyleSheet.create` and object identity is preserved. It is not optimized for the web — each theme registers its own set of classes.
- **SSR**: create a `<ThemeProvider theme={handle}>` per request and **never call `store.set` on the server**. The store is process-global; switching it would leak one request's theme into another.
- Outside Metro, define `__DEV__` as described in Requirements.

## Dev messages and release behavior

In dev builds the library prints diagnostics prefixed with `[stylo]` (catalog W1~W26). Each message states what happened and what to do, and is printed **once per key** (definition, handle, provider instance, …). Almost all of them are `console.error`/`console.warn` calls that never interrupt rendering. Only seven programmer errors **throw**, all at build or initialization time: the factory threw, the factory returned the same object twice, a theme produced a different sheet shape, `createTheme` before `defineThemes`, a plain object where a handle was expected, a duplicate theme name, and a themed sheet resolved before `defineThemes`.

**Release builds contain none of this.** There is no dev proxy, no freezing, no checks, and the dev module is not in the bundle. Misuse that dev reports is undefined behavior in release — fix everything dev reports before shipping.

| Situation (message excerpt) | What to do |
| --- | --- |
| `styles.card was read on a themed definition` | Call `useStyles(styles)` in the component (or `resolveStyles(styles, handle)` outside React) and read `.card` on the result. |
| `useStyles() received a plain object that looks like a spread ThemedSheet` | Pass the original definition; spreading removes the brand. |
| `A themed sheet was resolved before defineThemes() ran` (throws) | Call `defineThemes` once at module scope and make sure that module is imported before the first render. |
| `the factory returned the same object twice` (throws) | Return a fresh literal on every call: `(t) => ({ ... })`. |
| `store.set() was called but no <ThemeProvider store={store}> is mounted` | Pass `store={store}` to the root provider. |
| `store.set("x"): no theme with that name` | Check the name; the message lists the known names. |
| `Theme "x" was released but is still selected` | Stop holding the released handle (nested provider, state); select a live one. |
| `s.button(): "x" is not a value of axis "tone"` | Fix the value or validate untyped data; the default was used. |
| `<ThemeProvider> received both "store" and "theme"` | Pass only one of them. |

## Caveats

- **Do not benchmark dev builds.** Dev wraps themed sheets in a proxy and freezes objects; release does neither, so dev numbers do not describe release.
- **Use one theme's sheet per render.** `useStyles` gives you the current theme's sheet; reading two themes' sheets alternately in one component is not the intended pattern.
- **Reanimated worklets**: capture primitive values (`s.card.backgroundColor`), not the whole sheet object, and put `s` in the dependency list so a theme change updates the worklet.
- **Do not call `useStyles` at module scope.** It is a hook; rules-of-hooks apply and the runtime cannot guard it.
- **List rows**: call `useStyles` inside the row component, or pass the selected sheet down through `renderItem` and list it in `extraData` so rows re-render on a theme change.

## Migrating from `StyleSheet.create`

1. **Static sheets** — replace the import. `StyleSheet.create({...})` becomes `createStyleSheet({...})`; component code does not change. Keep using `StyleSheet.flatten`, `StyleSheet.hairlineWidth` and `StyleSheet.absoluteFill` from `react-native`.
2. **Themed sheets** — wrap the object in a factory, replace theme constants with `t.…`, then add `const s = useStyles(styles)` at the top of each function component that reads it and change `styles.x` to `s.x`. Every read you forgot is a **compile error**, because a themed sheet has no style keys — the compiler is your checklist.
3. **Class components** — `ThemeContext` + `resolveStyles` as shown above.
4. **Callbacks that are not components** (`renderItem`, `screenOptions`, …) — extract a component that calls `useStyles`, or have the parent select the sheet and pass it down (type the prop with `StylesOf<typeof styles>`).

## API reference

### `stylo-native` (main entry)

Functions and components:

- `createStyleSheet(sheet)` → the same object — static sheet; `StyleSheet.create` semantics, variant keys become functions.
- `createStyleSheet((t: StyloTheme) => sheet)` → `ThemedSheet<…>` — themed sheet; the factory runs lazily per theme and the result is cached per theme.
- `variants({ base?, axes, defaults? })` → `VariantDecl<A>` — declares a variant key inside a sheet.
- `defineThemes(themes, initialName)` → `{ handles, store }` — registers the app's themes exactly once; `handles[name]` is a `ThemeHandle`, `store` is the `ThemeStore`.
- `createTheme(theme, name?)` → `ThemeHandle` — creates a dynamic theme after `defineThemes`.
- `releaseTheme(handle)` → `boolean` — frees a dynamic theme; `false` for the initial or current theme.
- `useStyles(sheet)` → the current theme's sheet for a themed sheet, or the static sheet itself.
- `useTheme()` → `StyloTheme` — the current theme object (initial theme without a provider).
- `<ThemeProvider store={store}>` / `<ThemeProvider theme={handle}>` / `<ThemeProvider>` — root bridge, scoped theme, or inherit from the parent.
- `ThemeContext` — `Context<ThemeHandle | null>` for class components.

Types:

- `StyloTheme` — augment this interface with your theme shape.
- `Style` — `ViewStyle | TextStyle | ImageStyle`.
- `Args<A>` — the argument object of a variant function derived from its axes.
- `VariantDecl<A>` — what `variants()` returns.
- `VariantFn<A>` — the callable a variant key becomes after resolution.
- `VariantFnOf<D>` — `VariantFn` for a given `VariantDecl`.
- `Resolve<S>` — a sheet type with variant declarations replaced by variant functions.
- `SheetInput` — the accepted shape of a static sheet.
- `ValidSheet<S>` — the factory return type that turns misspelled style keys into compile errors.
- `ThemedSheet<R>` — the opaque themed sheet; `R` is what `useStyles` returns.
- `StylesOf<D>` — the resolved sheet type for props: `R` for a `ThemedSheet<R>`, the sheet itself for a static sheet.
- `ThemeHandle` — `{ readonly name: string | null; readonly theme: StyloTheme; readonly released: boolean }`.
- `ThemeStore<N>` — `{ readonly initial: ThemeHandle; get(): ThemeHandle; set(next: N | ThemeHandle): void; subscribe(listener: (h: ThemeHandle) => void): () => void }`; `get()` is for non-React code, not for render.
- `ThemeProviderProps` — the discriminated union of the three provider forms.

### `stylo-native/core` (no React import)

Everything above that is not a hook or component — `createStyleSheet`, `variants`, `defineThemes`, `createTheme`, `releaseTheme` and all the types — plus:

- `resolveStyles(sheet, handle)` → the sheet for that handle — the non-hook selector used by class components and non-React code; reads the same cache as `useStyles`.
- `prewarm(handle, sheets?)` → `void` — builds the per-theme sheets ahead of time (all live sheets if `sheets` is omitted) so the first switch to that theme is a cache hit. Variant combinations are not prefilled. Call it after the first paint, in idle time. **Exported from `stylo-native/core` only.**

Functions prefixed with `__` (`__resetForTests`) exist for the library's own tests and benchmarks and are not part of the supported API.

## License

MIT
