// S3 baseline a: 1000 themed Views, unrelated state (tick) ×50, stable references (StyleSheet.create)
import { Text, View } from 'react-native';
import { median, sum, type BenchRoot, type Impl } from 'bench-harness';
import { sheetA } from './sheets';

export const S3_N = 1000;
export const S3_TICKS = 50;
type ItemProps = { i: number; tick: number };

function ItemA({ i }: ItemProps) {
  return (
    <View style={sheetA.row}>
      <Text style={sheetA.text}>{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S3_N; i++) indices.push(i);

const RootA: BenchRoot = ({ step, onLayout }) => (
  <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
    {indices.map((i) => (
      <ItemA key={i} i={i} tick={step} />
    ))}
  </View>
);

export const implA: Impl = {
  key: 'a',
  label: 'StyleSheet.create',
  run: async (ctx) => {
    const m = await ctx.mount(RootA, 1);
    const steps: number[] = [];
    for (let k = 1; k <= S3_TICKS; k++) {
      const r = await ctx.step(k, 0);
      steps.push(r.commit - r.t0);
    }
    return { metrics: { total: sum(steps), perTick: median(steps), mountRender: m.commit - m.t0 }, steps, check: steps.length === S3_TICKS };
  },
};
