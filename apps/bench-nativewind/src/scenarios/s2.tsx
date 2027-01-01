// S2 mount: 2000 View+Text. a = 3-element style array (StyleSheet.create), nativewind = the same styles as a single className. render = t0→commit (layout effect), mount = t0→last onLayout (container + last item)
import { type ComponentType } from 'react';
import { Text, View } from 'react-native';
import type { BenchRoot, BenchScenario, Impl } from 'bench-harness';
import { sheetA } from './sheets';

const N = 2000;
type ItemProps = { i: number; onLayout: (() => void) | undefined };

function ItemA({ i, onLayout }: ItemProps) {
  return (
    <View style={[sheetA.row, sheetA.card, sheetA.pad]} onLayout={onLayout}>
      <Text style={[sheetA.text, sheetA.bold, sheetA.title]}>{i}</Text>
    </View>
  );
}
function ItemNW({ i, onLayout }: ItemProps) {
  return (
    <View className="flex-row items-center h-[20px] bg-card dark:bg-card-dark rounded-sm px-md py-[2px]" onLayout={onLayout}>
      <Text className="text-[12px] font-bold text-accent dark:text-accent-dark ml-sm">{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

function makeRoot(Item: ComponentType<ItemProps>): BenchRoot {
  return function Root({ onLayout }) {
    return (
      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
        {indices.map((i) => (
          <Item key={i} i={i} onLayout={i === N - 1 ? onLayout : undefined} />
        ))}
      </View>
    );
  };
}

const impl = (key: string, label: string, Item: ComponentType<ItemProps>): Impl => {
  const Root = makeRoot(Item);
  return {
    key,
    label,
    run: async (ctx) => {
      const r = await ctx.mount(Root, 2);
      return { metrics: { render: r.commit - r.t0, mount: r.layout - r.t0, layouts: r.layouts }, check: r.layouts === 2 };
    },
  };
};

export const S2: BenchScenario = {
  id: 'S2',
  title: 'S2 mount (2000 View+Text, 3-element style arrays)',
  unit: 'ms',
  primary: 'render',
  compare: [
    { target: 'nativewind', baseline: 'a', metric: 'render', tag: 'competitor' },
    { target: 'nativewind', baseline: 'a', metric: 'mount', tag: 'competitor(mount)' },
  ],
  impls: [impl('a', 'StyleSheet.create', ItemA), impl('nativewind', 'NativeWind className', ItemNW)],
};
