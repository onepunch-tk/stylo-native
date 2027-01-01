// variants: mixed-radix integer index, lazy entry per index, boolean axis false composition, only plain objects to StyleSheet.create.
import { createStyles } from './rn';
import type { Args, Axes, Style, VariantDecl, VariantFn } from './types';
import type { VariantShape, VariantTable } from './internal';
// excluded from release bundle: Metro inlines __DEV__ as a literal → constant folding removes the require call, so the dev module drops out of the dependency graph (verified by 0 occurrences of `[stylo]` in the release bundle and no dev module in the source map).
const dev: typeof import('./dev') = __DEV__ ? require('./dev') : (null as never);

/** Shared constant for the bool-missing branch */
export const EMPTY: Style = Object.freeze({}) as Style;

export function variants<A extends Axes>(decl: {
  base?: Style;
  axes: A;
  defaults?: Args<A>;
}): VariantDecl<A> {
  return { __v: 1, base: decl.base, axes: decl.axes, defaults: decl.defaults };
}

/** @internal */
export function isVariantDecl(v: unknown): v is VariantDecl<Axes> {
  return typeof v === 'object' && v !== null && (v as { __v?: unknown }).__v === 1;
}

/** Theme-independent shape. Derived on first build. @internal */
export function deriveShape(decl: VariantDecl<Axes>): VariantShape {
  const axes = Object.keys(decl.axes);
  const n = axes.length;
  const isBool: boolean[] = new Array(n);
  const values: string[][] = new Array(n);
  const ord: (Record<string, number> | null)[] = new Array(n);
  const card: number[] = new Array(n);
  for (let j = 0; j < n; j++) {
    const keys = Object.keys(decl.axes[axes[j]]);
    let bool = true;
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] !== 'true' && keys[i] !== 'false') {
        bool = false;
        break;
      }
    }
    isBool[j] = bool;
    if (bool) {
      values[j] = ['false', 'true'];
      ord[j] = null;
      card[j] = 2;
    } else {
      values[j] = keys;
      const o: Record<string, number> = Object.create(null);
      for (let i = 0; i < keys.length; i++) o[keys[i]] = i;
      ord[j] = o;
      card[j] = keys.length;
    }
  }
  const stride: number[] = new Array(n);
  let size = 1;
  for (let j = n - 1; j >= 0; j--) {
    stride[j] = size;
    size *= card[j];
  }
  const defaults = decl.defaults as Record<string, unknown> | undefined;
  const defaultOrd: number[] = new Array(n);
  let defaultIndex = 0;
  for (let j = 0; j < n; j++) {
    const d = defaults !== undefined ? defaults[axes[j]] : undefined;
    let o = 0;
    if (isBool[j]) {
      o = d === true ? 1 : 0;
    } else if (d !== undefined) {
      const x = ord[j]![d as string];
      o = x !== undefined ? x : 0;
    }
    defaultOrd[j] = o;
    defaultIndex += o * stride[j];
  }
  return { axes, isBool, values, ord, stride, defaultOrd, defaultIndex, size };
}

/** One per (def, handle, variant key). entries is left empty. @internal */
export function makeTable(shape: VariantShape, decl: VariantDecl<Axes>): VariantTable {
  const n = shape.axes.length;
  const axisStyles: Style[][] = new Array(n);
  for (let j = 0; j < n; j++) {
    const axis = decl.axes[shape.axes[j]] as Record<string, Style> | undefined;
    if (shape.isBool[j]) {
      const f = axis !== undefined ? axis['false'] : undefined;
      const t = axis !== undefined ? axis['true'] : undefined;
      axisStyles[j] = [f !== undefined ? f : EMPTY, t !== undefined ? t : EMPTY];
    } else {
      const vals = shape.values[j];
      const arr: Style[] = new Array(vals.length);
      for (let i = 0; i < vals.length; i++) arr[i] = axis !== undefined ? axis[vals[i]] : EMPTY;
      axisStyles[j] = arr;
    }
  }
  return { shape, base: decl.base, axisStyles, entries: new Array<Style | undefined>(shape.size) };
}

/** cold path. base → assign in axis declaration order → StyleSheet.create({ e }).e. @internal */
export function fillEntry(table: VariantTable, idx: number): Style {
  const shape = table.shape;
  const n = shape.axes.length;
  const e: Record<string, unknown> = {};
  if (table.base !== undefined) Object.assign(e, table.base);
  let rem = idx;
  for (let j = 0; j < n; j++) {
    const st = shape.stride[j];
    const o = Math.floor(rem / st);
    rem -= o * st;
    Object.assign(e, table.axisStyles[j][o]);
  }
  const fresh = createStyles({ e: e as Style }).e;
  table.entries[idx] = fresh;
  return fresh;
}

/** Closure used as the sheet value. The release path only computes the mixed-radix index and looks up entries (0 allocations, fillEntry only on miss). Dev wraps it with the W15/W16 wrapper. @internal */
export function makeVariantFn(table: VariantTable, defId: number, key: string): VariantFn<Axes> {
  const shape = table.shape;
  const entries = table.entries;
  const axes = shape.axes;
  const isBool = shape.isBool;
  const ord = shape.ord;
  const stride = shape.stride;
  const defaultOrd = shape.defaultOrd;
  const defaultIndex = shape.defaultIndex;
  const n = axes.length;

  const fn: VariantFn<Axes> = function variantFn(args?: Args<Axes>): Style {
    if (args === undefined) {
      const d = entries[defaultIndex];
      return d !== undefined ? d : fillEntry(table, defaultIndex);
    }
    let idx = 0;
    for (let k = 0; k < n; k++) {
      const v = (args as Record<string, unknown>)[axes[k]];
      let o: number;
      if (isBool[k]) {
        o = v === true ? 1 : v === undefined ? defaultOrd[k] : 0;
      } else if (v === undefined) {
        o = defaultOrd[k];
      } else {
        const x = ord[k]![v as string];
        o = x !== undefined ? x : defaultOrd[k];
      }
      idx += o * stride[k];
    }
    const e = entries[idx];
    return e !== undefined ? e : fillEntry(table, idx);
  };
  if (!__DEV__) return fn;
  return function devVariantFn(args?: Args<Axes>): Style {
    if (args !== undefined) {
      const a = args as Record<string, unknown>;
      if ('pressed' in a && axes.indexOf('pressed') === -1) dev.w16PressedWithoutAxis(defId, key);
      for (let k = 0; k < n; k++) {
        if (isBool[k]) continue;
        const v = a[axes[k]];
        if (v !== undefined && ord[k]![v as string] === undefined) {
          dev.w15UnknownValue(defId, key, axes[k], String(v), shape.values[k]);
        }
      }
    }
    return fn(args);
  };
}
