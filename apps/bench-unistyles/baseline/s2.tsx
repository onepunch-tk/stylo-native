// S2 baseline a: 2000 View+Text, 3-element style array (StyleSheet.create). render = t0→commit (layout effect), mount = t0→last onLayout (container + last item)
import { Text, View } from 'react-native';
import type { BenchRoot, Impl } from 'bench-harness';
import { sheetA } from './sheets';

export const S2_N = 2000;
type ItemProps = { i: number; onLayout: (() => void) | undefined };

function ItemA({ i, onLayout }: ItemProps) {
  return (
    <View style={[sheetA.row, sheetA.card, sheetA.pad]} onLayout={onLayout}>
      <Text style={[sheetA.text, sheetA.bold, sheetA.title]}>{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S2_N; i++) indices.push(i);

const RootA: BenchRoot = ({ onLayout }) => (
  <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
    {indices.map((i) => (
      <ItemA key={i} i={i} onLayout={i === S2_N - 1 ? onLayout : undefined} />
    ))}
  </View>
);

export const implA: Impl = {
  key: 'a',
  label: 'StyleSheet.create',
  run: async (ctx) => {
    const r = await ctx.mount(RootA, 2);
    return { metrics: { render: r.commit - r.t0, mount: r.layout - r.t0, layouts: r.layouts }, check: r.layouts === 2 };
  },
};
