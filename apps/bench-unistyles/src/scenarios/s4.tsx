// S4 variant flip: 1000 items, on/off toggle ×20. a = baseline/s4 (hand-written array [s.base, on && s.on]), unistyles = variants { on: { true } } + styles.useVariants({ on }). Correctness is judged by item 0's rendered backgroundColor
import { Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { median, sum, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { S4_FLIPS, S4_N, implA, verifyS4 } from '../../baseline/s4';
import { Sentinel, resetSentinel } from '../../baseline/sheets';

type ItemProps = { i: number; on: boolean };

const sv = StyleSheet.create((theme) => ({
  button: {
    height: 20,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.card,
    variants: { on: { true: { backgroundColor: theme.colors.accent } } },
  },
  text: { color: theme.colors.fg, fontSize: 12 },
}));

function ItemU({ i, on }: ItemProps) {
  sv.useVariants({ on });
  return (
    <View style={sv.button}>
      <Text style={sv.text}>{i}</Text>
      {i === 0 ? <Sentinel value={sv.button} step={on ? 1 : 0} /> : null}
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S4_N; i++) indices.push(i);

const RootU: BenchRoot = ({ step, onLayout }) => {
  const on = step % 2 === 1;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
      {indices.map((i) => (
        <ItemU key={i} i={i} on={on} />
      ))}
    </View>
  );
};

const implU: Impl = {
  key: 'unistyles',
  label: 'Unistyles variants + useVariants({ on })',
  run: async (ctx) => {
    resetSentinel();
    await ctx.mount(RootU, 1);
    const steps: number[] = [];
    for (let k = 1; k <= S4_FLIPS; k++) {
      const r = await ctx.step(k, 0);
      steps.push(r.commit - r.t0);
    }
    return { metrics: { total: sum(steps), perFlip: median(steps) }, steps, check: verifyS4() };
  },
};

export const S4: BenchScenario = {
  id: 'S4',
  title: 'S4 variant flip (1000 items ×20)',
  unit: 'ms',
  primary: 'total',
  compare: [
    { target: 'unistyles', baseline: 'a', metric: 'total', tag: 'competitor' },
    { target: 'unistyles', baseline: 'a', metric: 'perFlip', tag: 'competitor perFlip' },
  ],
  impls: [implA, implU],
};
