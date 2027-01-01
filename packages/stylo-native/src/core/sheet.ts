// createStyleSheet(static/themed), buildSlot/buildSheet (cold path: run factory → StyleSheet.create), resolveStyles, dev Proxy application, subset handling of the variants marker in static sheets.
import { G, registerDef } from './global';
import type { ThemedSheet, ThemeHandle } from './global';
import { createStyles } from './rn';
import { deriveShape, isVariantDecl, makeTable, makeVariantFn } from './variants';
import type { DefMeta, ThemeSlot, VariantShape, VariantTable } from './internal';
import type { Axes, FactorySheetInput, Resolve, SheetInput, StyloTheme, ValidSheet, VariantDecl } from './types';
// excluded from release bundle: Metro inlines __DEV__ as a literal → constant folding removes the require call, so the dev module drops out of the dependency graph (verified by 0 occurrences of `[stylo]` in the release bundle and no dev module in the source map).
const dev: typeof import('./dev') = __DEV__ ? require('./dev') : (null as never);

/** static: the same object */
export function createStyleSheet<S extends SheetInput>(sheet: S & SheetInput): Resolve<S>;
/** themed. Constraint is FactorySheetInput (`S extends SheetInput` makes typo literals fall back to the constraint and go undetected. Type-only adjustment; rationale in the types.ts comment) */
export function createStyleSheet<S extends FactorySheetInput>(
  factory: (t: StyloTheme) => ValidSheet<S>,
): ThemedSheet<Resolve<S>>;
export function createStyleSheet(arg: object | ((t: StyloTheme) => object)): unknown {
  if (typeof arg === 'function') {
    const def = new G.ThemedDef(arg as (t: StyloTheme) => object);
    registerDef(def);
    if (__DEV__) {
      const d = G.dev!;
      const id = ++d.defConstructions;
      if (id > dev.DEF_CONSTRUCTIONS_LIMIT) dev.w13TooManyDefs();
      d.defIds.set(def, id);
      return dev.wrapDevProxy(def, id);
    }
    return def;
  }
  return createStatic(arg as Record<string, unknown>);
}

function createStatic(obj: Record<string, unknown>): object {
  const keys = Object.keys(obj);
  let hasVariant = false;
  for (let i = 0; i < keys.length; i++) {
    if (isVariantDecl(obj[keys[i]])) {
      hasVariant = true;
      break;
    }
  }
  if (!hasVariant) return createStyles(obj);
  // If there is a variants marker, pass only the plain-key subset to StyleSheet.create (StyleSheet.create must receive only plain style objects).
  const plain: Record<string, unknown> = {};
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!isVariantDecl(obj[k])) plain[k] = obj[k];
  }
  createStyles(plain);
  const staticId = __DEV__ ? ++G.dev!.staticSeq : 0;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = obj[k];
    if (isVariantDecl(v)) {
      const shape = deriveShape(v);
      if (__DEV__ && shape.size > dev.VARIANT_SIZE_LIMIT) dev.w14VariantTooLarge(-staticId, k, shape.size);
      obj[k] = makeVariantFn(makeTable(shape, v), -staticId, k);
    } else {
      obj[k] = plain[k]; // RN: same object (no-op). RNW: if create changes the value, follow that result.
    }
  }
  return obj;
}

/** Non-hook selector (core). h must be a prop, Context value, or hook result. */
export function resolveStyles<R>(def: ThemedSheet<R>, h: ThemeHandle): R {
  const slots = def.slots;
  const slot = slots[h.i];
  if (slot !== undefined && slot.handle === h) return slot.sheet as R;
  return buildSlot(def, h) as R;
}

/** miss path (cold). @internal */
export function buildSlot(def: ThemedSheet<unknown>, h: ThemeHandle): object {
  if (h.released) {
    if (__DEV__) dev.w3ReleasedSelected(h);
    return buildSheet(def, h, false); // detached: no cache write, rebuild on every render
  }
  if (__DEV__ && G.store === undefined) dev.w25NoThemes();
  return buildSheet(def, h, true);
}

function deriveMeta(raw: Record<string, unknown>, defId: number): DefMeta {
  const keys = Object.keys(raw);
  const kind: (0 | 1 | 2)[] = new Array(keys.length);
  const shapes: VariantShape[] = [];
  for (let i = 0; i < keys.length; i++) {
    const v = raw[keys[i]];
    if (isVariantDecl(v)) {
      kind[i] = 1;
      const sh = deriveShape(v);
      shapes.push(sh);
      if (__DEV__ && sh.size > dev.VARIANT_SIZE_LIMIT) dev.w14VariantTooLarge(defId, keys[i], sh.size);
    } else if (typeof v === 'function') {
      kind[i] = 2;
    } else {
      kind[i] = 0;
    }
  }
  if (__DEV__ && keys.length > dev.SHEET_KEYS_LIMIT) dev.w17TooManyKeys(defId, keys.length);
  return { keys, kind, shapes };
}

function buildSheet(def: ThemedSheet<unknown>, h: ThemeHandle, store: boolean): object {
  let raw: Record<string, unknown>;
  let defId = 0;
  if (__DEV__) {
    const d = G.dev!;
    const rawDef = dev.unwrap(def);
    defId = d.defIds.get(rawDef) ?? 0;
    try {
      raw = def.factory(h.theme) as Record<string, unknown>;
    } catch (e) {
      dev.w10FactoryThrew(h, e);
    }
    if (d.lastRaw.get(rawDef) === raw) dev.w11NonFresh();
    const slots = def.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (s !== undefined && s.sheet === raw) dev.w11NonFresh();
    }
    d.lastRaw.set(rawDef, raw);
  } else {
    raw = def.factory(h.theme) as Record<string, unknown>;
  }

  let meta = def.meta;
  if (meta === undefined) {
    meta = deriveMeta(raw, defId);
    def.meta = meta;
  } else if (__DEV__) {
    const m2 = deriveMeta(raw, defId);
    const diff = dev.describeShapeDiff(meta.keys, meta.kind, meta.shapes, m2.keys, m2.kind, m2.shapes);
    if (diff !== null) dev.w12ShapeMismatch(h, diff);
  }

  const keys = meta.keys;
  const kind = meta.kind;
  const shapes = meta.shapes;
  const plain: Record<string, unknown> = {};
  const tables: VariantTable[] = [];
  for (let i = 0, j = 0; i < keys.length; i++) {
    const k = keys[i];
    const kd = kind[i];
    if (kd === 1) {
      tables.push(makeTable(shapes[j++], raw[k] as VariantDecl<Axes>));
    } else if (kd === 0) {
      plain[k] = raw[k];
    }
  }
  createStyles(plain); // plain style objects only. Once

  const sheet: Record<string, unknown> = {};
  for (let i = 0, j = 0; i < keys.length; i++) {
    const k = keys[i];
    const kd = kind[i];
    if (kd === 1) {
      sheet[k] = makeVariantFn(tables[j], defId, k);
      j++;
    } else if (kd === 2) {
      const fn = raw[k] as (...a: unknown[]) => object;
      sheet[k] = __DEV__ ? (...a: unknown[]): object => Object.freeze(fn(...a)) : fn;
    } else {
      sheet[k] = plain[k];
    }
  }
  if (__DEV__) Object.freeze(sheet);
  const slot: ThemeSlot = { handle: h, sheet, tables };
  if (store) def.slots[h.i] = slot;
  return sheet;
}
