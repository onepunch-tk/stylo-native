// S9 static-90: same scale (1000 items, 50 defs) and same switch measurement as S5, but 18 of 20 sheet keys (90%) are static values that do not read the theme (including nested object shadowOffset and array transform/fontVariant), and only 2 are themed.
// d = stylo. Each run calls __resetForTests(), then creates a run-specific defineThemes and K defs so the first switch includes a build with an empty cache.
// The switch calls the run-specific store's set() in the same synchronous tick as ctx.step(), batching it with setHost into one commit (so the theme switch render is included in t0→commit).
// first = step1 (→dark cold: K builds), second = step3 (→dark warm)
import { Text, View } from 'react-native';
import { ThemeProvider, createStyleSheet, defineThemes, useStyles, type ThemeHandle, type ThemeStore } from 'stylo-native';
import { __resetForTests } from 'stylo-native/core';
import type { BenchRoot, BenchScenario, Impl } from 'bench-harness';
import { dark, light, type AppTheme } from '../../theme';
import { Sentinel, resetSentinel, sentinelLog } from './sheets';

const N = 1000;
const K = 50;
const SWITCHES = 20;
type ItemProps = { i: number };

function makeStyles90(t: AppTheme) {
  return {
    card: { backgroundColor: t.colors.card, borderRadius: 4 },
    text: { color: t.colors.fg, fontSize: 12 },
    row: { flexDirection: 'row' as const, alignItems: 'center' as const, height: 20 },
    pad: { paddingHorizontal: 8, paddingVertical: 2 },
    bold: { fontWeight: '700' as const },
    shadow: { shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.2, shadowRadius: 1 },
    shift: { transform: [{ translateX: 1 }] },
    nums: { fontVariant: ['tabular-nums' as const] },
    border: { borderWidth: 1, borderColor: '#dddddd' },
    col: { flexDirection: 'column' as const, justifyContent: 'center' as const },
    gap: { gap: 4 },
    m1: { margin: 1 },
    abs: { position: 'absolute' as const, top: 0, left: 0 },
    hidden: { overflow: 'hidden' as const },
    center: { alignSelf: 'center' as const },
    wrap: { flexWrap: 'wrap' as const },
    grow: { flexGrow: 1, flexShrink: 0 },
    italic: { fontStyle: 'italic' as const },
    small: { fontSize: 10, lineHeight: 12 },
    caps: { textTransform: 'uppercase' as const, letterSpacing: 0.5 },
  };
}
type Def = ReturnType<typeof createStyleSheet<ReturnType<typeof makeStyles90>>>;

let runStore: ThemeStore | null = null; // defineThemes per run
let runHandles: { light: ThemeHandle; dark: ThemeHandle } | null = null;
let runDefs: Def[] = []; // createStyleSheet ×K per run

function Item({ i }: ItemProps) {
  const s = useStyles(runDefs[i % K]);
  return (
    <View style={[s.row, s.card, s.pad, s.shadow, s.border]}>
      <Text style={[s.text, s.bold, s.nums]}>{i}</Text>
      {i === 0 ? <Sentinel value={s.card.backgroundColor} step={s.card.backgroundColor === light.colors.card ? 0 : 1} /> : null}
    </View>
  );
}
const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

const Root: BenchRoot = ({ onLayout }) => (
  <ThemeProvider store={runStore!}>
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
      {indices.map((i) => (
        <Item key={i} i={i} />
      ))}
    </View>
  </ThemeProvider>
);

function verify(): boolean {
  if (sentinelLog.length < SWITCHES + 1) return false;
  return sentinelLog.every((e, idx) => e.value === (idx % 2 === 1 ? dark.colors.card : light.colors.card));
}

function impl(key: string, label: string): Impl {
  return {
    key,
    label,
    run: async (ctx) => {
      resetSentinel();
      __resetForTests();
      const t = defineThemes({ light, dark }, 'light');
      runStore = t.store;
      runHandles = t.handles;
      runDefs = [];
      for (let k = 0; k < K; k++) runDefs.push(createStyleSheet((th) => makeStyles90(th)));
      await ctx.mount(Root, 1);
      const steps: number[] = [];
      for (let k = 1; k <= SWITCHES; k++) {
        runStore.set(k % 2 === 1 ? runHandles.dark : runHandles.light);
        const r = await ctx.step(k, 0);
        steps.push(r.commit - r.t0);
      }
      return { metrics: { first: steps[0], second: steps[2] }, steps, check: verify() };
    },
    after: () => {
      runDefs = [];
    },
  };
}

export const S9: BenchScenario = {
  id: 'S9',
  title: 'S9 static-90',
  unit: 'ms',
  primary: 'second',
  compare: [],
  impls: [impl('d', 'stylo')],
};
