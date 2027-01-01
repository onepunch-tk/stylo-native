// ThemeStore/defineThemes, createTheme/releaseTheme/prewarm/sweep, HMR redefinition (re-running defineThemes). Emits dev messages W4~W9 and W19~W24.
import { hasModuleHot } from './env';
import { G, allocIndex, forEachLiveDef } from './global';
import type { ThemedSheet, ThemeHandle } from './global';
import { buildSlot } from './sheet';
import type { ThemeStoreInternal } from './internal';
import type { StyloTheme, ThemeStore } from './types';
// excluded from release bundle: Metro inlines __DEV__ as a literal → constant folding removes the require call, so the dev module drops out of the dependency graph (verified by 0 occurrences of `[stylo]` in the release bundle and no dev module in the source map).
const dev: typeof import('./dev') = __DEV__ ? require('./dev') : (null as never);

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function newHandle(i: number, name: string | null, theme: StyloTheme): ThemeHandle {
  return new G.ThemeHandle(i, name, theme);
}

export function defineThemes<T extends Record<string, StyloTheme>>(
  themes: T,
  initial: keyof T & string,
): {
  readonly handles: { readonly [K in keyof T]: ThemeHandle };
  readonly store: ThemeStore<keyof T & string>;
} {
  const names = Object.keys(themes);
  const handles: Record<string, ThemeHandle> = {};
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    handles[n] = newHandle(allocIndex(), n, themes[n]);
  }
  const init = handles[initial];
  if (__DEV__) {
    for (let i = 0; i < names.length; i++) {
      const h = handles[names[i]];
      if (h !== init) dev.w9KeySetParity(h, init);
    }
  }
  let store = G.store;
  if (store === undefined) {
    store = createStore(init, handles);
    G.store = store;
  } else {
    redefine(store, init, handles);
  }
  return {
    handles: handles as { readonly [K in keyof T]: ThemeHandle },
    store: store as ThemeStore<keyof T & string>,
  };
}

function createStore(init: ThemeHandle, handles: Record<string, ThemeHandle>): ThemeStoreInternal {
  const store: ThemeStoreInternal = {
    initial: init,
    _current: init,
    _names: new Map(Object.entries(handles)),
    _listeners: new Set(),
    get(): ThemeHandle {
      return store._current;
    },
    set(next: string | ThemeHandle): void {
      let h: ThemeHandle;
      if (typeof next === 'string') {
        const found = store._names.get(next);
        if (found === undefined) {
          if (__DEV__) dev.w7UnknownName(next, store._names.keys());
          return;
        }
        h = found;
      } else {
        if (__DEV__ && !(next instanceof G.ThemeHandle)) dev.w23NotAHandle();
        h = next;
      }
      if (h.released) {
        if (__DEV__) dev.w6SetReleased(h);
        return;
      }
      if (__DEV__) {
        const d = G.dev!;
        if (store._listeners.size === 0 && (d.providerMountedOnce || d.themedRenderedOnce)) {
          dev.w19NoSubscriber();
        }
      }
      if (h === store._current) return;
      store._current = h;
      store._listeners.forEach((l) => l(h));
    },
    subscribe(l: (h: ThemeHandle) => void): () => void {
      store._listeners.add(l);
      return () => {
        store._listeners.delete(l);
      };
    },
  };
  return store;
}

/** Internal release (HMR redefinition only): regardless of initial/current. */
function releaseInternal(h: ThemeHandle): void {
  if (h.released) return;
  const i = h.i;
  forEachLiveDef((def) => {
    const s = def.slots[i];
    if (s !== undefined && s.handle === h) def.slots[i] = undefined;
  });
  (h as Mutable<ThemeHandle>).released = true;
  G.freeIndices.push(i);
  if (__DEV__) {
    const d = G.dev!;
    if (d.createdHandles.has(h)) d.liveCreated--;
  }
}

/** Re-run of defineThemes (when the theme module is re-evaluated by HMR): issue a new handle per name → release the old handle for the same name → carry over/reset _current. Does not rebind handles. */
function redefine(store: ThemeStoreInternal, init: ThemeHandle, handles: Record<string, ThemeHandle>): void {
  const hot = hasModuleHot();
  if (__DEV__ && !hot) dev.w8DefineThemesAgain();
  const oldCurrent = store._current;
  const names = Object.keys(handles);
  for (let i = 0; i < names.length; i++) {
    const old = store._names.get(names[i]);
    if (old !== undefined) releaseInternal(old);
    store._names.set(names[i], handles[names[i]]);
  }
  store.initial = init;
  let next = init;
  if (hot) {
    const byName = oldCurrent.name !== null ? handles[oldCurrent.name] : undefined;
    if (byName !== undefined) {
      next = byName;
    } else if (__DEV__) {
      console.warn(
        `[stylo] defineThemes() re-ran (HMR) and the current theme "${dev.handleLabel(oldCurrent)}" no longer exists; switched to the initial theme "${dev.handleLabel(init)}".`,
      );
    }
  }
  store._current = next;
  store._listeners.forEach((l) => l(next));
}

/** Create a dynamic theme (unlike defineThemes, adds a single handle rather than registering a set). Call from event handlers/effects. */
export function createTheme(theme: StyloTheme, name?: string): ThemeHandle {
  const store = G.store;
  if (store === undefined && __DEV__) dev.w21NoStore();
  const n = name !== undefined ? name : null;
  if (n !== null && store !== undefined && __DEV__ && store._names.has(n)) dev.w24DuplicateName(n);
  const h = newHandle(allocIndex(), n, theme);
  if (n !== null && store !== undefined) store._names.set(n, h);
  if (__DEV__) {
    if (store !== undefined) dev.w9KeySetParity(h, store.initial);
    const d = G.dev!;
    d.createdHandles.add(h);
    if (++d.liveCreated > dev.LIVE_THEMES_LIMIT) dev.w20TooManyLiveThemes(d.liveCreated);
  }
  return h;
}

/** false: already released / initial / current. Does not throw. */
export function releaseTheme(h: ThemeHandle): boolean {
  if (h.released) return false;
  const store = G.store;
  if (store !== undefined) {
    if (h === store.initial) {
      if (__DEV__) dev.w4ReleaseInitial();
      return false;
    }
    if (h === store._current) {
      if (__DEV__) dev.w5ReleaseCurrent(h);
      return false;
    }
  }
  const i = h.i;
  forEachLiveDef((def) => {
    const s = def.slots[i];
    if (s !== undefined && s.handle === h) def.slots[i] = undefined;
  });
  (h as Mutable<ThemeHandle>).released = true;
  if (h.name !== null && store !== undefined && store._names.get(h.name) === h) store._names.delete(h.name);
  G.freeIndices.push(i);
  if (__DEV__) {
    const d = G.dev!;
    if (d.createdHandles.has(h)) d.liveCreated--;
  }
  return true;
}

function warm(def: ThemedSheet<unknown>, h: ThemeHandle): void {
  const s = def.slots[h.i];
  if (s === undefined || s.handle !== h) buildSlot(def, h);
}

/** Omitted defs = all live definitions (also sweeps). Does not fill variant entries. Call at idle after the first paint. */
export function prewarm(h: ThemeHandle, defs?: ReadonlyArray<ThemedSheet<unknown>>): void {
  if (defs === undefined) {
    forEachLiveDef((def) => warm(def, h));
  } else {
    for (let i = 0; i < defs.length; i++) warm(__DEV__ ? dev.unwrap(defs[i]) : defs[i], h);
  }
}
