// Public `.d.ts` signatures. Core types (variants, typo detection, brand) are declared only here.
import type { ViewStyle, TextStyle, ImageStyle } from 'react-native';

/** Augmentation target. Must be an interface. If empty, the theme argument of themed factories is {} */
export interface StyloTheme {}

export type Style = ViewStyle | TextStyle | ImageStyle;
type StyleKeys = keyof ViewStyle | keyof TextStyle | keyof ImageStyle;
export type Axes = Record<string, Record<string, Style>>;

// ---- variants ----
type IsBoolAxis<V> = keyof V extends 'true' | 'false' ? true : false;
export type Args<A extends Axes> = {
  readonly [K in keyof A]?: IsBoolAxis<A[K]> extends true ? boolean : keyof A[K] & string;
};
export interface VariantDecl<A extends Axes> {
  /** @internal */ readonly __v: 1;
  readonly base?: Style;
  readonly axes: A;
  readonly defaults?: Args<A>;
}
/** Returns a cached frozen entry */
export interface VariantFn<A extends Axes> {
  (args?: Args<A>): Style;
}
/** Positional overload extension point (the only one) */
export type VariantFnOf<D> = D extends VariantDecl<infer A> ? VariantFn<A> : never;
export type Resolve<S> = {
  readonly [K in keyof S]: S[K] extends VariantDecl<any> ? VariantFnOf<S[K]> : S[K];
};

// ---- typo detection ----
export type SheetInput = Record<string, Style | VariantDecl<any> | ((...a: any[]) => Style)>;
/**
 * Constraint for the factory overload (confirmed by type probes). With only `SheetInput`, a typo literal fails the constraint, so S falls back to the constraint itself
 * (ValidSheet<SheetInput> ≡ SheetInput) and the typo is not detected. Adding `Record<string, unknown>` ensures S is always
 * inferred as a literal; typo detection is handled by `ValidSheet<S>`, and literal preservation ('row') by the contextual type of the `Style` members.
 */
export type FactorySheetInput = Record<string, Style | VariantDecl<any> | ((...a: any[]) => Style) | Record<string, unknown>>;
type ValidStyle<T> = { [P in keyof T]: P extends StyleKeys ? T[P] : never };
/**
 * Return type of the factory overload. Used alone (not the `S & ValidSheet<S>` intersection) — S is obtained by reverse inference of a homomorphic mapped type.
 * With an intersection, contextual typing and inference of the returned literal go through both members, making check time grow linearly with the number of sheets (measured with tsc in a synthetic project).
 * Replacing `ValidStyle` with a one-liner `keyof T extends StyleKeys` reduces instantiations but increases check time (same measurement).
 */
export type ValidSheet<S> = {
  [K in keyof S]: S[K] extends VariantDecl<any> | ((...a: any[]) => any) ? S[K] : ValidStyle<S[K]>;
};

// ---- brand ----
/** For prop types. A static sheet is its own type */
export type StylesOf<D> = D extends ThemedSheet<infer R> ? R : D;

// ThemedSheet / ThemeHandle classes are declared in global.ts (runtime values). Only types are re-exported here.
import type { ThemedSheet, ThemeHandle } from './global';
export type { ThemedSheet, ThemeHandle };

export interface ThemeStore<N extends string = string> {
  /** no-Provider fallback. Cannot be released */
  readonly initial: ThemeHandle;
  /** Do not call during render. Only for bridges and non-React code */
  get(): ThemeHandle;
  /** method syntax → ThemeStore<'light'|'dark'> is assignable to ThemeStore<string> (bivariance) */
  set(next: N | ThemeHandle): void;
  subscribe(listener: (h: ThemeHandle) => void): () => void;
}
