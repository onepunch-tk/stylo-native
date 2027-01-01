// Internal data structures. All @internal (not in the public .d.ts).
import type { Style, StyloTheme, ThemeStore } from './types';
import type { ThemedSheet, ThemeHandle } from './global';

/** @internal */
export interface ThemeSlot {
  readonly handle: ThemeHandle;
  readonly sheet: object;
  readonly tables: readonly VariantTable[];
}

/** @internal */
export interface DefMeta {
  readonly keys: readonly string[];
  /** 0 plain style, 1 variant, 2 function(escape hatch) */
  readonly kind: readonly (0 | 1 | 2)[];
  /** variant keys only, in keys order */
  readonly shapes: readonly VariantShape[];
}

/** @internal */
export interface VariantShape {
  readonly axes: readonly string[];
  readonly isBool: readonly boolean[];
  readonly values: readonly (readonly string[])[];
  readonly ord: readonly (Record<string, number> | null)[];
  readonly stride: readonly number[];
  readonly defaultOrd: readonly number[];
  readonly defaultIndex: number;
  readonly size: number;
}

/** @internal */
export interface VariantTable {
  readonly shape: VariantShape;
  readonly base: Style | undefined;
  readonly axisStyles: readonly (readonly Style[])[];
  readonly entries: Array<Style | undefined>;
}

/** @internal */
export interface ThemeStoreInternal extends ThemeStore<string> {
  initial: ThemeHandle;
  _current: ThemeHandle;
  _names: Map<string, ThemeHandle>;
  _listeners: Set<(h: ThemeHandle) => void>;
}

/** @internal */
export interface DevState {
  providerMountedOnce: boolean;
  themedRenderedOnce: boolean;
  defConstructions: number;
  liveCreated: number;
  warned: Set<string>;
  warnedObjects: WeakMap<object, Set<string>>;
  lastRaw: WeakMap<object, object>;
  createdHandles: WeakSet<object>;
  /** raw def → dev id (key for W1/W14/W15/W16/W17) */
  defIds: WeakMap<object, number>;
  /** dev sequence number for static sheets (W14 key) */
  staticSeq: number;
}

/** @internal */
export type ThemedDefCtor = new <R>(factory: (t: StyloTheme) => object) => ThemedSheet<R>;
/** @internal */
export type ThemeHandleCtor = new (i: number, name: string | null, theme: StyloTheme) => ThemeHandle;

/** @internal */
export interface StyloGlobal {
  nextIndex: number;
  freeIndices: number[];
  definitions: WeakRef<ThemedSheet<unknown>>[];
  pushesSinceSweep: number;
  store: ThemeStoreInternal | undefined;
  context: unknown;
  ThemedDef: ThemedDefCtor;
  ThemeHandle: ThemeHandleCtor;
  version: string;
  dev: DevState | null;
}
