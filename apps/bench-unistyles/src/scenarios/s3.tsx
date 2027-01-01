// S3 re-render: 1000 themed Views, unrelated state (tick) ×50, stable references. a = baseline/s3 (StyleSheet.create), unistyles = themed StyleSheet.create((theme) => …)
import { Text, View } from 'react-native';
import { median, sum, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { S3_N, S3_TICKS, implA } from '../../baseline/s3';
import { su } from './sheets';

type ItemProps = { i: number; tick: number };

function ItemU({ i }: ItemProps) {
  return (
    <View style={su.row}>
      <Text style={su.text}>{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S3_N; i++) indices.push(i);

const RootU: BenchRoot = ({ step, onLayout }) => (
  <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
    {indices.map((i) => (
      <ItemU key={i} i={i} tick={step} />
    ))}
  </View>
);

const implU: Impl = {
  key: 'unistyles',
  label: 'Unistyles themed StyleSheet.create',
  run: async (ctx) => {
    const m = await ctx.mount(RootU, 1);
    const steps: number[] = [];
    for (let k = 1; k <= S3_TICKS; k++) {
      const r = await ctx.step(k, 0);
      steps.push(r.commit - r.t0);
    }
    return { metrics: { total: sum(steps), perTick: median(steps), mountRender: m.commit - m.t0 }, steps, check: steps.length === S3_TICKS };
  },
};

export const S3: BenchScenario = {
  id: 'S3',
  title: 'S3 re-render (1000 items, unrelated state ×50)',
  unit: 'ms',
  primary: 'total',
  compare: [
    { target: 'unistyles', baseline: 'a', metric: 'total', tag: 'competitor' },
    { target: 'unistyles', baseline: 'a', metric: 'perTick', tag: 'competitor perTick' },
  ],
  impls: [implA, implU],
};
