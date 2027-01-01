// S5 theme switch ×20: 1000 items, light↔dark. a = baseline/s5 (selects between two StyleSheet.create light/dark sheets via Context, harness step commit), unistyles = themed sheet + UnistylesRuntime.setTheme.
// Unistyles switches happen outside the harness step because the C++ core directly updates props on registered shadow nodes (items do not re-render) and notifies JS listeners.
// window = setTheme call (t0) → layout effect of SchemeProbe re-rendered by the listener after style recalculation and shadow tree commit finish in the same JS task.
// first = 1st switch (→dark), second = 3rd switch (→dark), perSwitch = median of switches 2–20 (same indices as apps/benchmark S5)
import { useLayoutEffect } from 'react';
import { Text, View } from 'react-native';
import { UnistylesRuntime, useUnistyles } from 'react-native-unistyles';
import type { BenchRoot, BenchScenario, Impl } from 'bench-harness';
import { S5_N, S5_SWITCHES, implA, metricsS5, verifyS5 } from '../../baseline/s5';
import { resetSentinel, sentinelLog } from '../../baseline/sheets';
import { su } from './sheets';

type ItemProps = { i: number };

function ItemU({ i }: ItemProps) {
  return (
    <View style={[su.card, su.row]}>
      <Text style={[su.text, su.bold]}>{i}</Text>
    </View>
  );
}
/** item 0: re-renders on the commit where the theme changed via the useUnistyles subscription, and its layout effect records su.card.backgroundColor (the recomputed value = the value C++ puts on the shadow node) */
function ItemUProbe() {
  const { rt } = useUnistyles();
  const step = rt.themeName === 'light' ? 0 : 1;
  useLayoutEffect(() => {
    sentinelLog.push({ step, value: su.card.backgroundColor });
  }, [step]);
  return (
    <View style={[su.card, su.row]}>
      <Text style={[su.text, su.bold]}>0</Text>
    </View>
  );
}

/** Reports the layout effect timestamp of the commit where the theme changed (last child of Root) */
let themeCb: ((t: number) => void) | null = null;
function SchemeProbe() {
  const { rt } = useUnistyles();
  const name = rt.themeName;
  useLayoutEffect(() => {
    if (themeCb !== null) themeCb(performance.now());
  }, [name]);
  return null;
}
/** UnistylesRuntime.setTheme call → SchemeProbe commit time. NaN if no commit within 2 seconds (makes check false) */
function switchTheme(to: 'light' | 'dark'): Promise<number> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      themeCb = null;
      resolve(NaN);
    }, 2000);
    themeCb = (t) => {
      themeCb = null;
      clearTimeout(timer);
      resolve(t);
    };
    UnistylesRuntime.setTheme(to);
  });
}

const indices: number[] = [];
for (let i = 0; i < S5_N; i++) indices.push(i);

const RootU: BenchRoot = ({ onLayout }) => (
  <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
    {indices.map((i) => (i === 0 ? <ItemUProbe key={i} /> : <ItemU key={i} i={i} />))}
    <SchemeProbe />
  </View>
);

const implU: Impl = {
  key: 'unistyles',
  label: 'Unistyles themed StyleSheet + UnistylesRuntime.setTheme',
  run: async (ctx) => {
    resetSentinel();
    await ctx.mount(RootU, 1);
    const steps: number[] = [];
    for (let k = 1; k <= S5_SWITCHES; k++) {
      const t0 = performance.now();
      const commit = await switchTheme(k % 2 === 1 ? 'dark' : 'light');
      steps.push(commit - t0);
    }
    return {
      metrics: metricsS5(steps),
      steps,
      check: verifyS5() && steps.every(Number.isFinite),
      note: 'window: UnistylesRuntime.setTheme → SchemeProbe layout effect (C++ shadow tree update included; items not re-rendered)',
    };
  },
  after: () => {
    UnistylesRuntime.setTheme('light');
  },
};

export const S5: BenchScenario = {
  id: 'S5',
  title: 'S5 theme switch ×20 (1000 items)',
  unit: 'ms',
  primary: 'second',
  compare: [
    { target: 'unistyles', baseline: 'a', metric: 'second', tag: 'competitor' },
    { target: 'unistyles', baseline: 'a', metric: 'first', tag: 'competitor first switch' },
    { target: 'unistyles', baseline: 'a', metric: 'perSwitch', tag: 'competitor perSwitch' },
  ],
  impls: [implA, implU],
};
