// Dev message catalog (W1~W26) + dev Proxy. All functions in this module are called only under `if (__DEV__)` (calling modules lazy-load with `__DEV__ ? require('./dev') : null`).
import { G } from './global';
import type { ThemedSheet, ThemeHandle } from './global';
import type { DevState, VariantShape } from './internal';

function dev(): DevState {
  return G.dev!;
}

/** Warn once per string key. */
export function once(key: string): boolean {
  const w = dev().warned;
  if (w.has(key)) return false;
  w.add(key);
  return true;
}

/** Warn once per object key (handle, def, Provider instance). */
export function onceFor(obj: object, tag: string): boolean {
  const map = dev().warnedObjects;
  let set = map.get(obj);
  if (set === undefined) {
    set = new Set();
    map.set(obj, set);
  }
  if (set.has(tag)) return false;
  set.add(tag);
  return true;
}

export function handleLabel(h: ThemeHandle): string {
  return h.name !== null ? h.name : '#' + h.i;
}

// ---------------- messages ----------------

export function w1ThemedKeyRead(defId: number, key: string): void {
  if (once('W1:' + defId + ':' + key)) {
    console.error(
      `[stylo] styles.${key} was read on a themed definition. Call useStyles(styles) inside a component (or resolveStyles(styles, handle) outside React) and read .${key} on the result.`,
    );
  }
}

export function w2SpreadDef(obj: object): void {
  if (onceFor(obj, 'W2')) {
    console.error(
      '[stylo] useStyles() received a plain object that looks like a spread ThemedSheet ({...styles}). Pass the original definition; spreading removes the brand.',
    );
  }
}

export function w3ReleasedSelected(h: ThemeHandle): void {
  if (onceFor(h, 'W3')) {
    console.error(
      `[stylo] Theme "${handleLabel(h)}" was released but is still selected (a nested <ThemeProvider theme>, stale state, or a handle kept after releaseTheme). Styles are rebuilt on every render for this handle.`,
    );
  }
}

export function w4ReleaseInitial(): void {
  if (once('W4')) {
    console.error(
      '[stylo] releaseTheme(): the initial theme cannot be released; it is the fallback.',
    );
  }
}

export function w5ReleaseCurrent(h: ThemeHandle): void {
  if (onceFor(h, 'W5')) {
    console.error(
      `[stylo] releaseTheme(): "${handleLabel(h)}" is the current theme. Call store.set(other) first, then release it.`,
    );
  }
}

export function w6SetReleased(h: ThemeHandle): void {
  if (onceFor(h, 'W6')) {
    console.error(`[stylo] store.set() ignored: theme "${handleLabel(h)}" was released.`);
  }
}

export function w7UnknownName(name: string, known: Iterable<string>): void {
  if (once('W7:' + name)) {
    console.error(
      `[stylo] store.set("${name}"): no theme with that name. Known names: ${Array.from(known).join(', ')}.`,
    );
  }
}

export function w8DefineThemesAgain(): void {
  if (once('W8')) {
    console.warn(
      '[stylo] defineThemes() was called again; previous themes were replaced and their handles released. An app must define themes exactly once (tests: call __resetForTests() right after jest.resetModules()).',
    );
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
}

/** Key-set equality with the initial theme (1 level of recursion). W9 on mismatch. */
export function w9KeySetParity(h: ThemeHandle, initial: ThemeHandle): void {
  const a = h.theme as unknown as Record<string, unknown>;
  const b = initial.theme as unknown as Record<string, unknown>;
  const missing: string[] = [];
  const extra: string[] = [];
  const bKeys = Object.keys(b);
  const aKeys = Object.keys(a);
  for (const k of bKeys) {
    if (!(k in a)) missing.push(k);
    else if (isPlainObject(b[k]) && isPlainObject(a[k])) {
      const bv = b[k] as Record<string, unknown>;
      const av = a[k] as Record<string, unknown>;
      for (const k2 of Object.keys(bv)) if (!(k2 in av)) missing.push(k + '.' + k2);
      for (const k2 of Object.keys(av)) if (!(k2 in bv)) extra.push(k + '.' + k2);
    }
  }
  for (const k of aKeys) if (!(k in b)) extra.push(k);
  if (missing.length === 0 && extra.length === 0) return;
  if (onceFor(h, 'W9')) {
    console.error(
      `[stylo] Theme "${handleLabel(h)}" differs from the initial theme: missing [${missing.join(', ')}], extra [${extra.join(', ')}]. Factories will read undefined.`,
    );
  }
}

export function w10FactoryThrew(h: ThemeHandle, e: unknown): never {
  const msg = e instanceof Error ? e.message : String(e);
  const wrapped = new Error(
    `[stylo] The style factory threw while building theme "${handleLabel(h)}": ${msg}`,
  );
  if (e instanceof Error && e.stack) wrapped.stack = wrapped.message + '\n' + e.stack;
  (wrapped as { cause?: unknown }).cause = e;
  throw wrapped;
}

export function w11NonFresh(): never {
  throw new Error(
    '[stylo] createStyleSheet(factory): the factory returned the same object twice. Return a fresh literal on every call: (t) => ({ ... }).',
  );
}

export function w12ShapeMismatch(h: ThemeHandle, diff: string): never {
  throw new Error(
    `[stylo] The factory produced a different sheet shape for theme "${handleLabel(h)}" than for the theme built first (${diff}). All themes must produce the same keys, the same variant axes and the same value kinds.`,
  );
}

export const DEF_CONSTRUCTIONS_LIMIT = 500; // policy value
export function w13TooManyDefs(): void {
  if (once('W13')) {
    console.warn(
      `[stylo] More than ${DEF_CONSTRUCTIONS_LIMIT} themed definitions were created. createStyleSheet(factory) belongs at module scope, not inside a component or render function.`,
    );
  }
}

export const VARIANT_SIZE_LIMIT = 256; // policy value
export function w14VariantTooLarge(defId: number, key: string, n: number): void {
  if (once('W14:' + defId + ':' + key)) {
    console.warn(
      `[stylo] Variant "${key}" has ${n} combinations (> ${VARIANT_SIZE_LIMIT}). Split the axes or use an escape-hatch function for unbounded inputs.`,
    );
  }
}

export function w15UnknownValue(
  defId: number,
  key: string,
  axis: string,
  value: string,
  declared: readonly string[],
): void {
  if (once('W15:' + defId + ':' + key + ':' + axis + ':' + value)) {
    console.error(
      `[stylo] s.${key}(): "${value}" is not a value of axis "${axis}" (${declared.join(' | ')}). The default was used.`,
    );
  }
}

export function w16PressedWithoutAxis(defId: number, key: string): void {
  if (once('W16:' + defId + ':' + key)) {
    console.warn(
      `[stylo] s.${key} was used as a Pressable style callback but declares no "pressed" axis; the pressed state is ignored. Declare axes: { pressed: { true: {...} } } to opt in.`,
    );
  }
}

export const SHEET_KEYS_LIMIT = 64; // Hermes dictionary mode threshold [fact]
export function w17TooManyKeys(defId: number, n: number): void {
  if (once('W17:' + defId)) {
    console.warn(
      `[stylo] Sheet has ${n} keys (> ${SHEET_KEYS_LIMIT}). Hermes stores it in dictionary mode and property reads lose inline caching; split the sheet.`,
    );
  }
}

// W18 is emitted in global.ts (at load time).

export function w19NoSubscriber(): void {
  if (once('W19')) {
    console.error(
      '[stylo] store.set() was called but no <ThemeProvider store={store}> is mounted; nothing will re-render. Pass store={store} to the root Provider.',
    );
  }
}

export const LIVE_THEMES_LIMIT = 64; // policy value
export function w20TooManyLiveThemes(n: number): void {
  if (once('W20')) {
    console.warn(
      `[stylo] ${n} themes created with createTheme() are still alive. Create themes in event handlers or effects, store the handle in state, and release the previous one.`,
    );
  }
}

export function w21NoStore(): never {
  throw new Error('[stylo] createTheme() requires defineThemes() to have run first.');
}

export function w22ProviderWithoutSource(instance: object): void {
  if (onceFor(instance, 'W22')) {
    console.warn(
      '[stylo] <ThemeProvider> has neither "store" nor "theme" and no ancestor Provider; it renders the initial theme and will not follow store.set(). Pass store={store} at the root.',
    );
  }
}

export function w23NotAHandle(): never {
  throw new Error(
    '[stylo] Expected a ThemeHandle from defineThemes() or createTheme(), received a plain object. Theme objects are not handles.',
  );
}

export function w24DuplicateName(name: string): never {
  throw new Error(
    `[stylo] createTheme(): a theme named "${name}" already exists. Release it first or use another name.`,
  );
}

/** W25: themed useStyles/resolveStyles was called before defineThemes (no check in release → TypeError on G.store). */
export function w25NoThemes(): never {
  throw new Error(
    '[stylo] A themed sheet was resolved before defineThemes() ran. Call defineThemes({ ... }, initialName) once at module scope, before the first render or resolveStyles().',
  );
}

/** W26: ThemeProvider received both store and theme (the type prevents it via a discriminated union, but this is for JS / `as any` paths). theme still takes precedence; warn once per instance. */
export function w26StoreAndTheme(instance: object): void {
  if (onceFor(instance, 'W26')) {
    console.error(
      '[stylo] <ThemeProvider> received both "store" and "theme"; "theme" is used and the store is ignored. Pass only one of them.',
    );
  }
}

// ---------------- variant shape diff (W12) ----------------

export function describeShapeDiff(
  keysA: readonly string[],
  kindA: readonly number[],
  shapesA: readonly VariantShape[],
  keysB: readonly string[],
  kindB: readonly number[],
  shapesB: readonly VariantShape[],
): string | null {
  if (keysA.length !== keysB.length) return `key count ${keysA.length} vs ${keysB.length}`;
  for (let i = 0; i < keysA.length; i++) {
    if (keysA[i] !== keysB[i]) return `key #${i} "${keysA[i]}" vs "${keysB[i]}"`;
    if (kindA[i] !== kindB[i]) return `kind of "${keysA[i]}" ${kindName(kindA[i])} vs ${kindName(kindB[i])}`;
  }
  for (let j = 0; j < shapesA.length; j++) {
    const a = shapesA[j];
    const b = shapesB[j];
    if (a.axes.length !== b.axes.length) return `variant axes ${a.axes.join(',')} vs ${b.axes.join(',')}`;
    for (let k = 0; k < a.axes.length; k++) {
      if (a.axes[k] !== b.axes[k]) return `variant axis "${a.axes[k]}" vs "${b.axes[k]}"`;
      if (a.isBool[k] !== b.isBool[k]) return `variant axis "${a.axes[k]}" boolean vs enum`;
      const va = a.values[k];
      const vb = b.values[k];
      if (va.length !== vb.length || va.some((v, i) => v !== vb[i])) {
        return `variant axis "${a.axes[k]}" values ${va.join('|')} vs ${vb.join('|')}`;
      }
    }
  }
  return null;
}
function kindName(k: number): string {
  return k === 0 ? 'style' : k === 1 ? 'variant' : 'function';
}

// ---------------- dev Proxy: wraps only the return value of createStyleSheet(factory) to diagnose direct key reads on themed sheets as W1 (non-throwing; allowlist and symbol keys pass through) ----------------

/** Dev-only unwrap symbol. Accessing a Proxy with this key returns the raw target. */
export const RAW: unique symbol = Symbol.for('stylo-native/raw');

const ALLOW = new Set<string>([
  'slots',
  'factory',
  'meta',
  'constructor',
  'then',
  'toJSON',
  '$$typeof',
  'asymmetricMatch',
  'nodeType',
  'toString',
  'valueOf',
  'hasOwnProperty',
  '_reactFragment',
  'length',
]);

export function wrapDevProxy<R>(def: ThemedSheet<R>, defId: number): ThemedSheet<R> {
  return new Proxy(def, {
    get(target, key, receiver) {
      if (typeof key === 'symbol') {
        return key === RAW ? target : Reflect.get(target, key, receiver);
      }
      if (ALLOW.has(key) || key.startsWith('@@__IMMUTABLE_')) {
        return Reflect.get(target, key, receiver);
      }
      w1ThemedKeyRead(defId, key);
      return undefined;
    },
  });
}

/** dev Proxy → raw target. Returns it unchanged if not a Proxy. */
export function unwrap<R>(def: ThemedSheet<R>): ThemedSheet<R> {
  const raw = (def as unknown as Record<symbol, ThemedSheet<R> | undefined>)[RAW];
  return raw !== undefined ? raw : def;
}
