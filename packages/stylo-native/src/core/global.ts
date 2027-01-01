// Global slot G, ThemedSheet (runtime brand class), ThemeHandle.
import { VERSION } from './version';
import type { StyloTheme } from './types';
import type { DefMeta, DevState, StyloGlobal, ThemeSlot } from './internal';

/**
 * Return value of createStyleSheet(factory). style keys are unreachable by type. Only useStyles / resolveStyles extract R.
 * (Same class as the internal name ThemedDef (G.ThemedDef). The public declaration name is ThemedSheet.)
 */
export class ThemedSheet<R> {
  // Type-only brand. Type-only fields without an initializer are removed by the Babel TS plugin (allowDeclareFields=false) → no runtime fields (fixed 3-field shape)
  private readonly __stylo!: R;
  // Public phantom: in declaration emit the type of private members is erased, losing R variance (confirmed by type probes), so covariant R is kept as a public optional field. No initializer → no runtime field.
  readonly __r?: R;
  /** @internal */ readonly factory: (t: StyloTheme) => object;
  /** @internal */ readonly slots: Array<ThemeSlot | undefined>;
  /** @internal */ meta: DefMeta | undefined;
  private constructor(factory: (t: StyloTheme) => object) {
    this.factory = factory;
    this.slots = [];
    this.meta = undefined;
  }
}

/** Fixed field order → every handle has the same hidden class. */
export class ThemeHandle {
  /** @internal */ readonly i: number;
  readonly name: string | null;
  /** The user object as-is (no copy, no freeze) */
  readonly theme: StyloTheme;
  /** True after releaseTheme */
  readonly released: boolean;
  private constructor(i: number, name: string | null, theme: StyloTheme) {
    this.i = i;
    this.name = name;
    this.theme = theme;
    this.released = false;
  }
}

/** @internal */
export function newDevState(): DevState {
  return {
    providerMountedOnce: false,
    themedRenderedOnce: false,
    defConstructions: 0,
    liveCreated: 0,
    warned: new Set(),
    warnedObjects: new WeakMap(),
    lastRaw: new WeakMap(),
    createdHandles: new WeakSet(),
    defIds: new WeakMap(),
    staticSeq: 0,
  };
}

const KEY = Symbol.for('stylo-native/1');
const host = globalThis as unknown as Record<symbol, StyloGlobal | undefined>;

function createGlobal(): StyloGlobal {
  return {
    nextIndex: 0,
    freeIndices: [],
    definitions: [],
    pushesSinceSweep: 0,
    store: undefined,
    context: undefined,
    ThemedDef: ThemedSheet as unknown as StyloGlobal['ThemedDef'],
    ThemeHandle: ThemeHandle as unknown as StyloGlobal['ThemeHandle'],
    version: VERSION,
    dev: __DEV__ ? newDevState() : null,
  };
}

let existing = host[KEY];
if (existing === undefined) {
  existing = host[KEY] = createGlobal();
} else if (__DEV__ && existing.dev !== null && existing.version !== VERSION) {
  // W18
  const tag = 'W18:' + existing.version + ':' + VERSION;
  if (!existing.dev.warned.has(tag)) {
    existing.dev.warned.add(tag);
    console.warn(
      `[stylo] Two copies of stylo-native are loaded (${existing.version}, ${VERSION}). They share one registry; align the versions.`,
    );
  }
}

/** Captured once at load. The hot path does not read symbol keys. @internal */
export const G: StyloGlobal = existing;

/** @internal */
export const allocIndex = (): number =>
  G.freeIndices.length !== 0 ? G.freeIndices.pop()! : G.nextIndex++;

/** Removes dead refs in place while iterating (cold path only). @internal */
export function forEachLiveDef(fn: (def: ThemedSheet<unknown>) => void): void {
  const defs = G.definitions;
  let w = 0;
  for (let r = 0; r < defs.length; r++) {
    const ref = defs[r];
    const def = ref.deref();
    if (def === undefined) continue;
    defs[w++] = ref;
    fn(def);
  }
  defs.length = w;
  G.pushesSinceSweep = 0;
}

const SWEEP_EVERY = 64; // policy value

/** Inside createStyleSheet(factory). Wraps and pushes the raw instance (not a Proxy). @internal */
export function registerDef(def: ThemedSheet<unknown>): void {
  G.definitions.push(new WeakRef(def));
  if (++G.pushesSinceSweep >= SWEEP_EVERY) forEachLiveDef(noop);
}
function noop(): void {}

/** Jest only. Resets G's counters, free list, definitions, and store (classes, Context, and version are kept). */
export function __resetForTests(): void {
  G.nextIndex = 0;
  G.freeIndices = [];
  G.definitions = [];
  G.pushesSinceSweep = 0;
  G.store = undefined;
  G.dev = __DEV__ ? newDevState() : null;
}
