// S1 creation: time to create 500 sheets × 10 keys. a = StyleSheet.create, d = createStyleSheet(obj), dt = createStyleSheet(factory) (def only), dtr = dt + first resolve (initial theme build)
import { StyleSheet } from 'react-native';
import { createStyleSheet } from 'stylo-native';
import { resolveStyles } from 'stylo-native/core';
import type { BenchScenario, Impl } from 'bench-harness';
import { handles, type AppTheme } from '../../theme';

const SHEETS = 500;
const KEYS = 10;
type Obj = Record<string, Record<string, unknown>>;

function input(i: number): Obj {
  const o: Obj = {};
  for (let k = 0; k < KEYS; k++) {
    o['k' + k] = { padding: (i + k) % 7, marginTop: k, backgroundColor: k % 2 === 0 ? '#f2f2f2' : '#0066ff', flexDirection: 'row' };
  }
  return o;
}
function themedInput(t: AppTheme, i: number): Obj {
  const o: Obj = {};
  for (let k = 0; k < KEYS; k++) {
    o['k' + k] = { padding: (i + k) % 7, marginTop: k, backgroundColor: k % 2 === 0 ? t.colors.card : t.colors.accent, flexDirection: 'row' };
  }
  return o;
}
function inputs(): Obj[] {
  const arr: Obj[] = new Array(SHEETS);
  for (let i = 0; i < SHEETS; i++) arr[i] = input(i);
  return arr;
}

function timed(key: string, label: string, body: (ins: Obj[]) => number): Impl {
  return {
    key,
    label,
    run: async () => {
      const ins = inputs(); // input generation is outside the measurement
      const t0 = performance.now();
      const n = body(ins);
      const ms = performance.now() - t0;
      return { metrics: { ms }, check: n === SHEETS };
    },
  };
}
function count<T>(ins: Obj[], f: (o: Obj, i: number) => T): number {
  let n = 0;
  for (let i = 0; i < ins.length; i++) if (f(ins[i], i) !== undefined) n++;
  return n;
}

export const S1: BenchScenario = {
  id: 'S1',
  title: 'S1 creation (500 sheets × 10 keys)',
  unit: 'ms',
  primary: 'ms',
  compare: [
    { target: 'd', baseline: 'a', metric: 'ms', tag: 'creation static' },
    { target: 'dt', baseline: 'a', metric: 'ms', tag: 'creation themed def' },
    { target: 'dtr', baseline: 'a', metric: 'ms', tag: 'creation themed def + first resolve' },
  ],
  impls: [
    timed('a', 'StyleSheet.create', (ins) => count(ins, (o) => StyleSheet.create(o as never))),
    timed('d', 'createStyleSheet(obj)', (ins) => count(ins, (o) => createStyleSheet(o as never))),
    timed('dt', 'createStyleSheet(factory)', (ins) => count(ins, (_o, i) => createStyleSheet((t) => themedInput(t, i) as never))),
    timed('dtr', 'createStyleSheet(factory) + resolveStyles', (ins) =>
      count(ins, (_o, i) => resolveStyles(createStyleSheet((t) => themedInput(t, i) as never), handles.light)),
    ),
  ],
};
