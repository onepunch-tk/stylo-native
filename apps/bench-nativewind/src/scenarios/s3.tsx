// S3 re-render: 1000 themed Views, unrelated state (tick) ×50, stable references. a = StyleSheet.create, nativewind = className (including dark: variant)
import { type ComponentType } from 'react';
import { Text, View } from 'react-native';
import { median, sum, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { sheetA } from './sheets';

const N = 1000;
const TICKS = 50;
type ItemProps = { i: number; tick: number };

function ItemA({ i }: ItemProps) {
  return (
    <View style={sheetA.row}>
      <Text style={sheetA.text}>{i}</Text>
    </View>
  );
}
function ItemNW({ i }: ItemProps) {
  return (
    <View className="flex-row items-center h-[20px]">
      <Text className="text-fg dark:text-fg-dark text-[12px]">{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

function makeRoot(Item: ComponentType<ItemProps>): BenchRoot {
  return function Root({ step, onLayout }) {
    return (
      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
        {indices.map((i) => (
          <Item key={i} i={i} tick={step} />
        ))}
      </View>
    );
  };
}

function impl(key: string, label: string, Item: ComponentType<ItemProps>): Impl {
  const Root = makeRoot(Item);
  return {
    key,
    label,
    run: async (ctx) => {
      const m = await ctx.mount(Root, 1);
      const steps: number[] = [];
      for (let k = 1; k <= TICKS; k++) {
        const r = await ctx.step(k, 0);
        steps.push(r.commit - r.t0);
      }
      return { metrics: { total: sum(steps), perTick: median(steps), mountRender: m.commit - m.t0 }, steps, check: steps.length === TICKS };
    },
  };
}

export const S3: BenchScenario = {
  id: 'S3',
  title: 'S3 re-render (1000 items, unrelated state ×50)',
  unit: 'ms',
  primary: 'total',
  compare: [
    { target: 'nativewind', baseline: 'a', metric: 'total', tag: 'competitor' },
    { target: 'nativewind', baseline: 'a', metric: 'perTick', tag: 'competitor perTick' },
  ],
  impls: [impl('a', 'StyleSheet.create', ItemA), impl('nativewind', 'NativeWind className', ItemNW)],
};
