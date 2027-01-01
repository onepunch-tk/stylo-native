// hot path operation budget: InstanceOf 1 + useContext 1 + IC'd GetById 4 + uint32 GetByVal 1 + === 3 + allocations 0 (no Proxy, getter, Map, Symbol keys, or computed strings).
import { useContext } from 'react';
import { G } from '../core/global';
import type { ThemedSheet } from '../core/global';
import { buildSlot } from '../core/sheet';
import { ThemeContext } from './context';
// excluded from release bundle (see src/core/theme.ts)
const dev: typeof import('../core/dev') = __DEV__ ? require('../core/dev') : (null as never);

const ThemedDef = G.ThemedDef;
const hasOwn = Object.prototype.hasOwnProperty;

/** themed takes precedence */
export function useStyles<R>(def: ThemedSheet<R>): R;
/** static passthrough: branch via instanceof before useContext */
export function useStyles<S extends object>(sheet: S): S;
export function useStyles(def: object): unknown {
  if (!(def instanceof ThemedDef)) {
    if (__DEV__ && hasOwn.call(def, 'slots') && hasOwn.call(def, 'factory')) dev.w2SpreadDef(def);
    return def;
  }
  let h = useContext(ThemeContext);
  if (h === null) {
    if (__DEV__) {
      if (G.store === undefined) dev.w25NoThemes();
      G.dev!.themedRenderedOnce = true;
    }
    h = G.store!.initial; // never the mutable _current
  }
  const slots = def.slots;
  const slot = slots[h.i];
  if (slot !== undefined && slot.handle === h) return slot.sheet;
  return buildSlot(def, h);
}
