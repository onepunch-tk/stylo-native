// microbench (H7 hidden class sharing, H10 handle comparison, H11 holey array, H12 instanceof). ns/op, 1e6 iterations. Hermes has no JIT/DCE, so the loop runs as-is.
import { createStyleSheet } from 'stylo-native';
import { resolveStyles } from 'stylo-native/core';
import type { BenchScenario, Impl } from 'bench-harness';
import { handles } from '../../theme';
import { makeStyles } from './sheets';

const ITER = 1_000_000;
const def = createStyleSheet((t) => makeStyles(t));
type Sheet = Record<string, { height?: number; fontSize?: number }>;

function micro(key: string, label: string, body: () => number): Impl {
  return {
    key,
    label,
    run: async () => {
      const t0 = performance.now();
      const sum = body();
      const ns = ((performance.now() - t0) * 1e6) / ITER;
      return { metrics: { ns }, check: Number.isFinite(sum), note: 'sum=' + sum };
    },
  };
}

// H7: alternating reads of light/dark sheets from the same factory vs a single sheet vs alternating with an object with a different key order (hidden class mismatch control)
const sl = resolveStyles(def, handles.light) as unknown as Sheet;
const sd = resolveStyles(def, handles.dark) as unknown as Sheet;
const reversed: Sheet = {};
for (const k of Object.keys(sl).reverse()) reversed[k] = sl[k];
function readAlt(a: Sheet, b: Sheet): number {
  let s = 0;
  for (let i = 0; i < ITER; i++) {
    const o = (i & 1) === 0 ? a : b;
    s += o.row.height! + o.text.fontSize!;
  }
  return s;
}
export const H7: BenchScenario = {
  id: 'H7',
  title: 'H7 hidden class sharing (alternating reads, ns/op)',
  unit: 'ns',
  primary: 'ns',
  compare: [
    { target: 'alt', baseline: 'same', metric: 'ns', tag: 'H7 light/dark alternating vs same' },
    { target: 'diff', baseline: 'same', metric: 'ns', tag: 'H7 control: different key order' },
  ],
  impls: [micro('same', 'same sheet', () => readAlt(sl, sl)), micro('alt', 'light/dark alternating', () => readAlt(sl, sd)), micro('diff', 'different key order (control)', () => readAlt(sl, reversed))],
};

// H10: selector with slot.handle === h comparison vs selector without it (direct access to the internal slots array)
type Slot = { handle: unknown; sheet: object };
const slots = (def as unknown as { slots: Array<Slot | undefined> }).slots;
const hl = handles.light as unknown as { i: number };
const hd = handles.dark as unknown as { i: number };
function selCmp(h: { i: number }): object {
  const s = slots[h.i];
  return s !== undefined && s.handle === h ? s.sheet : slots[0]!.sheet;
}
function selNoCmp(h: { i: number }): object {
  const s = slots[h.i];
  return s !== undefined ? s.sheet : slots[0]!.sheet;
}
function runSel(f: (h: { i: number }) => object): number {
  let s = 0;
  for (let i = 0; i < ITER; i++) s += (f((i & 1) === 0 ? hl : hd) as Sheet).row.height!;
  return s;
}
export const H10: BenchScenario = {
  id: 'H10',
  title: 'H10 selector with/without handle compare (ns/op)',
  unit: 'ns',
  primary: 'ns',
  compare: [{ target: 'cmp', baseline: 'nocmp', metric: 'ns', tag: 'H10' }],
  impls: [micro('nocmp', 'no compare', () => runSel(selNoCmp)), micro('cmp', 'slot.handle === h', () => runSel(selCmp))],
};

// H11: holey (new Array(64), only 2 slots filled) vs dense array reads
const holey: Array<{ v: number } | undefined> = new Array(64);
holey[0] = { v: 1 };
holey[37] = { v: 2 };
const dense: Array<{ v: number } | undefined> = [];
for (let i = 0; i < 64; i++) dense.push({ v: i === 37 ? 2 : 1 });
function readArr(a: Array<{ v: number } | undefined>): number {
  let s = 0;
  for (let i = 0; i < ITER; i++) {
    const e = a[(i & 1) === 0 ? 37 : 0];
    s += e !== undefined ? e.v : 0;
  }
  return s;
}
export const H11: BenchScenario = {
  id: 'H11',
  title: 'H11 holey vs dense array read (ns/op)',
  unit: 'ns',
  primary: 'ns',
  compare: [{ target: 'holey', baseline: 'dense', metric: 'ns', tag: 'H11' }],
  impls: [micro('dense', 'dense', () => readArr(dense)), micro('holey', 'holey', () => readArr(holey))],
};

// H12: instanceof ThemedSheet vs data-property tag comparison
const Cls = Object.getPrototypeOf(def).constructor as new (...a: never[]) => object;
const tagged = { tag: 1, slots, factory: null, meta: undefined };
const plainA = { tag: 0 };
function runInstanceof(): number {
  let s = 0;
  for (let i = 0; i < ITER; i++) {
    const x: object = (i & 1) === 0 ? def : plainA;
    if (x instanceof Cls) s++;
  }
  return s;
}
function runTag(): number {
  let s = 0;
  for (let i = 0; i < ITER; i++) {
    const x: { tag: number } = (i & 1) === 0 ? tagged : plainA;
    if (x.tag === 1) s++;
  }
  return s;
}
export const H12: BenchScenario = {
  id: 'H12',
  title: 'H12 instanceof vs tag compare (ns/op)',
  unit: 'ns',
  primary: 'ns',
  compare: [{ target: 'instanceof', baseline: 'tag', metric: 'ns', tag: 'H12' }],
  impls: [micro('tag', 'x.tag === 1', runTag), micro('instanceof', 'x instanceof ThemedSheet', runInstanceof)],
};
