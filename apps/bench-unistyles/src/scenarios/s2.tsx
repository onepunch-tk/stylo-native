// S2 mount: 2000 View+Text, 3-element style array. a = baseline/s2 (StyleSheet.create), unistyles = the same 3 keys as an array from themed StyleSheet.create((theme) => …) (View/Text are the Unistyles wrappers transformed by the plugin)
import { Text, View } from 'react-native';
import type { BenchRoot, BenchScenario, Impl } from 'bench-harness';
import { S2_N, implA } from '../../baseline/s2';
import { su } from './sheets';

type ItemProps = { i: number; onLayout: (() => void) | undefined };

function ItemU({ i, onLayout }: ItemProps) {
  return (
    <View style={[su.row, su.card, su.pad]} onLayout={onLayout}>
      <Text style={[su.text, su.bold, su.title]}>{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S2_N; i++) indices.push(i);

const RootU: BenchRoot = ({ onLayout }) => (
  <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
    {indices.map((i) => (
      <ItemU key={i} i={i} onLayout={i === S2_N - 1 ? onLayout : undefined} />
    ))}
  </View>
);

const implU: Impl = {
  key: 'unistyles',
  label: 'Unistyles themed StyleSheet.create',
  run: async (ctx) => {
    const r = await ctx.mount(RootU, 2);
    return { metrics: { render: r.commit - r.t0, mount: r.layout - r.t0, layouts: r.layouts }, check: r.layouts === 2 };
  },
};

export const S2: BenchScenario = {
  id: 'S2',
  title: 'S2 mount (2000 View+Text, 3-element style arrays)',
  unit: 'ms',
  primary: 'render',
  compare: [
    { target: 'unistyles', baseline: 'a', metric: 'render', tag: 'competitor' },
    { target: 'unistyles', baseline: 'a', metric: 'mount', tag: 'competitor(mount)' },
  ],
  impls: [implA, implU],
};
