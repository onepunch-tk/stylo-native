// S5 baseline a: 1000 items, light↔dark ×20. Selects between two StyleSheet.create light/dark sheets via Context (harness step commit, synchronous).
// first = 1st switch (→dark), second = 3rd switch (→dark), perSwitch = median of switches 2–20 (same indices as apps/benchmark S5)
import { useContext } from 'react';
import { Text, View } from 'react-native';
import { median, sum, type BenchRoot, type Impl } from 'bench-harness';
import { dark, light } from '../src/theme';
import { Sentinel, ThemeObjCtx, bg, resetSentinel, sameColor, sentinelLog, sheetA, sheetADark } from './sheets';

export const S5_N = 1000;
export const S5_SWITCHES = 20;
type ItemProps = { i: number };

function ItemA({ i }: ItemProps) {
  const t = useContext(ThemeObjCtx);
  const s = t === light ? sheetA : sheetADark;
  return (
    <View style={[s.card, s.row]}>
      <Text style={[s.text, s.bold]}>{i}</Text>
      {i === 0 ? <Sentinel value={s.card.backgroundColor} step={t === light ? 0 : 1} /> : null}
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S5_N; i++) indices.push(i);

const RootA: BenchRoot = ({ step, onLayout }) => (
  <ThemeObjCtx.Provider value={step % 2 === 1 ? dark : light}>
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
      {indices.map((i) => (
        <ItemA key={i} i={i} />
      ))}
    </View>
  </ThemeObjCtx.Provider>
);

/** Whether item 0's rendered backgroundColor alternates between dark/light after mount (light) */
export function verifyS5(): boolean {
  if (sentinelLog.length < S5_SWITCHES + 1) return false;
  return sentinelLog.every((e, idx) => sameColor(bg(e.value), idx % 2 === 1 ? dark.colors.card : light.colors.card));
}
export function metricsS5(steps: number[]) {
  return { first: steps[0], second: steps[2], total: sum(steps), perSwitch: median(steps.slice(1)) };
}

export const implA: Impl = {
  key: 'a',
  label: 'StyleSheet.create ×2 (light/dark) + useContext',
  run: async (ctx) => {
    resetSentinel();
    await ctx.mount(RootA, 1);
    const steps: number[] = [];
    for (let k = 1; k <= S5_SWITCHES; k++) {
      const r = await ctx.step(k, 0);
      steps.push(r.commit - r.t0);
    }
    return { metrics: metricsS5(steps), steps, check: verifyS5() };
  },
};
