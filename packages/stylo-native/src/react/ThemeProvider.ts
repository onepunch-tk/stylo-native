// root bridge: useState + useLayoutEffect subscription + recheck after subscribing (prevents missing store.set before subscription). store is an explicit prop; a nested no-prop Provider inherits the parent handle.
import { createElement, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { G } from '../core/global';
import type { ThemeHandle } from '../core/global';
import type { ThemeStore } from '../core/types';
import { ThemeContext } from './context';
// excluded from release bundle (see src/core/theme.ts)
const dev: typeof import('../core/dev') = __DEV__ ? require('../core/dev') : (null as never);

export type ThemeProviderProps =
  | { store: ThemeStore; theme?: undefined; children?: ReactNode } // root bridge
  | { theme: ThemeHandle; store?: undefined; children?: ReactNode } // scoped: no subscription, fixed handle
  | { store?: undefined; theme?: undefined; children?: ReactNode }; // inherits parent handle (nested only). W22 at root

export function ThemeProvider(props: ThemeProviderProps): ReactElement | null {
  const store = props.store;
  const theme = props.theme;
  const parent = useContext(ThemeContext);
  const [state, setState] = useState<ThemeHandle | null>(() => (store !== undefined ? store.get() : null));
  const instance = useRef<object | null>(null);
  if (instance.current === null) instance.current = {};
  if (__DEV__ && store !== undefined && theme !== undefined) dev.w26StoreAndTheme(instance.current);
  useLayoutEffect(() => {
    if (__DEV__) G.dev!.providerMountedOnce = true;
    if (store === undefined) return undefined;
    const unsubscribe = store.subscribe(setState);
    setState(store.get()); // recheck store.set from before subscription (S21)
    return unsubscribe;
  }, [store]);
  let value: ThemeHandle | null;
  if (theme !== undefined) {
    if (__DEV__ && !(theme instanceof G.ThemeHandle)) dev.w23NotAHandle();
    value = theme;
  } else if (store !== undefined) {
    value = state;
  } else {
    value = parent;
    if (__DEV__ && parent === null) dev.w22ProviderWithoutSource(instance.current);
  }
  return createElement(ThemeContext.Provider, { value }, props.children);
}
